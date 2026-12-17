import {
  VERIFY_RESEND_SECONDS,
  VERIFY_RESENDS_PER_HOUR,
  normalizeEmail,
  type LostWorkspace,
  type Me,
} from '@replypilot/shared';
import type { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { env } from '../../config';
import { recordAudit } from '../../lib/audit';
import { AttemptLimiter } from '../../lib/attempt-limiter';
import { HttpError, OUTSIDE_SERVICE_FAILED } from '../../lib/errors';
import { withLock } from '../../lib/lock';
import { prisma } from '../../lib/prisma';
import { emailEnabled, sendEmailSafely } from '../../providers/email';
import { createWorkspaceWithOwner } from '../workspaces/create';
import { findUsableInvitation, joinFromInvitation } from '../workspaces/invitations-core';
import { closeWorkspace } from '../workspaces/lifecycle';
import { resetPasswordMessage, verifyEmailMessage } from './emails';
import { consumeToken, issueToken, tokenOwner } from './one-time-tokens';
import { revokeAllSessions } from './sessions';

// A low cost in tests only, because the suite creates hundreds of accounts.
const BCRYPT_COST = env.NODE_ENV === 'test' ? 4 : 12;
const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_COST);

// Compared when the email is unknown, so timing doesn't reveal which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync('no-account-has-this-password', BCRYPT_COST);

// Counted per address too, so a stranger failing on purpose can't lock the real owner out.
// The higher limit per account still stops guessing spread across many addresses.
const failuresByAddress = new AttemptLimiter(10, 15 * 60_000);
const failuresByAccount = new AttemptLimiter(100, 15 * 60_000);

export interface Logger {
  error: (obj: object, msg: string) => void;
}

const defaultWorkspaceName = (name?: string | null, email?: string) =>
  name ? `${name}'s business` : `${email}'s business`;

export async function isSignupAllowed(email: string): Promise<boolean> {
  if (env.SIGNUP_MODE === 'open') return true;
  return (await prisma.signupAllowlist.count({ where: { email: normalizeEmail(email) } })) > 0;
}

export async function me(userId: string): Promise<Me> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: {
      identities: { select: { provider: true } },
      memberships: {
        where: { removedAt: null, workspace: { deletedAt: null } },
        include: { workspace: true },
        orderBy: { createdAt: 'asc' },
      },
    },
  });
  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.emailVerifiedAt !== null,
      hasPassword: user.identities.some((identity) => identity.provider === 'password'),
      hasGoogle: user.identities.some((identity) => identity.provider === 'google'),
      ...(user.isSuperAdmin ? { superAdmin: true as const } : {}),
    },
    workspaces: user.memberships.map((membership) => ({
      id: membership.workspace.id,
      name: membership.workspace.name,
      role: membership.role,
      scopeAllLocations: membership.scopeAllLocations,
    })),
  };
}

export interface SignupInput {
  email: string;
  password: string;
  name?: string;
  businessName?: string;
  inviteToken?: string;
}

export async function signup(input: SignupInput, log: Logger, ip?: string): Promise<string> {
  const email = normalizeEmail(input.email);
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new HttpError(
      409,
      'An account with this email already exists. Try logging in.',
      'email_taken',
    );
  }

  const invitation = input.inviteToken ? await findUsableInvitation(input.inviteToken) : null;
  if (input.inviteToken && !invitation) {
    throw new HttpError(
      400,
      'This invitation has expired or was already used',
      'invalid_invitation',
    );
  }
  if (invitation && invitation.email !== email) {
    throw new HttpError(
      400,
      'This invitation was sent to a different email address',
      'invitation_email_mismatch',
    );
  }
  if (!invitation && !(await isSignupAllowed(email))) {
    throw new HttpError(
      403,
      'Signup is by invitation only for now. Please contact us to get access.',
      'signup_not_allowed',
    );
  }

  const passwordHash = await hashPassword(input.password);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email,
        name: input.name ?? null,
        // An invitation link reached this inbox, which already proves the email is theirs.
        emailVerifiedAt: invitation ? new Date() : null,
      },
    });
    await tx.authIdentity.create({
      data: { userId: created.id, provider: 'password', providerUserId: created.id, passwordHash },
    });
    if (invitation) await joinFromInvitation(tx, invitation, created.id);
    else
      await createWorkspaceWithOwner(
        tx,
        input.businessName ?? defaultWorkspaceName(input.name, email),
        created.id,
      );
    return created;
  });

  await recordAudit({ action: 'auth.signup', actorUserId: user.id, ip });
  if (!invitation && emailEnabled())
    await sendEmailSafely(
      verifyEmailMessage(email, await issueToken(user.id, 'verify_email')),
      log,
    );
  return user.id;
}

export async function login(emailInput: string, password: string, ip?: string): Promise<string> {
  const email = normalizeEmail(emailInput);
  const addressKey = `${email}|${ip ?? ''}`;
  if (failuresByAddress.isBlocked(addressKey) || failuresByAccount.isBlocked(email)) {
    throw new HttpError(
      429,
      'Too many failed attempts. Try again in 15 minutes or reset your password.',
      'too_many_attempts',
    );
  }

  const user = await prisma.user.findUnique({ where: { email }, include: { identities: true } });
  const hash = user?.identities.find((identity) => identity.provider === 'password')?.passwordHash;
  const matches = await bcrypt.compare(password, hash ?? DUMMY_HASH);

  if (!user || !hash || !matches || user.deletedAt || user.status !== 'active') {
    failuresByAddress.fail(addressKey);
    failuresByAccount.fail(email);
    if (user) await recordAudit({ action: 'auth.login_failed', actorUserId: user.id, ip });
    throw new HttpError(401, 'Invalid email or password', 'invalid_credentials');
  }

  failuresByAddress.reset(addressKey);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await recordAudit({ action: 'auth.login', actorUserId: user.id, ip });
  return user.id;
}

export async function verifyEmail(token: string): Promise<void> {
  const userId = await consumeToken(token, 'verify_email');
  await prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  await recordAudit({ action: 'auth.email_verified', actorUserId: userId });
}

const HOUR_MS = 3_600_000;

// Seconds until another confirmation email may go out: a minute after the last one, and no more
// than five in an hour. Read from the links already sent, the one from signing up included, so it
// holds across tabs, devices and restarts.
async function verificationWait(db: Prisma.TransactionClient, userId: string): Promise<number> {
  const now = Date.now();
  const recent = await db.oneTimeToken.findMany({
    where: { userId, purpose: 'verify_email', createdAt: { gt: new Date(now - HOUR_MS) } },
    orderBy: { createdAt: 'desc' },
    select: { createdAt: true },
  });
  const last = recent[0]?.createdAt.getTime();
  const nextByMinute = last ? last + VERIFY_RESEND_SECONDS * 1000 : 0;
  // With five sent in the hour, the next waits until the oldest of them is an hour old.
  const fifth = recent[VERIFY_RESENDS_PER_HOUR - 1]?.createdAt.getTime();
  const nextByHour = fifth ? fifth + HOUR_MS : 0;
  return Math.max(0, Math.ceil((Math.max(nextByMinute, nextByHour) - now) / 1000));
}

// Sends the confirmation email again, and says how long until the next may be asked for. Asking
// too soon is refused with the seconds left, so a button held down or a script can't flood the
// inbox, or the email provider's sending limits.
export async function resendVerification(userId: string, log: Logger): Promise<number> {
  // One at a time for each person, so two quick clicks can't both find the minute has passed. It
  // all happens in the lock's transaction, so an email that fails to go out undoes its new link:
  // the link sent before keeps working, and the failed try doesn't count towards the limits.
  return withLock(`verify-resend:${userId}`, async (tx) => {
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.emailVerifiedAt) return 0;
    const wait = await verificationWait(tx, userId);
    if (wait > 0) {
      throw new HttpError(
        429,
        wait > VERIFY_RESEND_SECONDS
          ? `That's a lot of emails. You can ask for another in ${Math.ceil(wait / 60)} minutes.`
          : `We just sent one. You can ask for another in ${wait} seconds.`,
        'resend_too_soon',
        { retryAfter: wait },
      );
    }
    const sent = await sendEmailSafely(
      verifyEmailMessage(user.email, await issueToken(userId, 'verify_email', tx)),
      log,
    );
    // It can be tried again straight away. The route's limit of five a minute still holds.
    if (!sent) {
      throw new HttpError(
        OUTSIDE_SERVICE_FAILED,
        "We couldn't send the email just now. Please try again in a minute.",
        'email_not_sent',
      );
    }
    return verificationWait(tx, userId);
  });
}

// Answers the same either way, so this can't be used to find out who has an account.
export async function forgotPassword(emailInput: string, log: Logger): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email: normalizeEmail(emailInput) } });
  if (!user || user.deletedAt || user.status !== 'active') return;
  await sendEmailSafely(
    resetPasswordMessage(user.email, await issueToken(user.id, 'reset_password')),
    log,
  );
}

async function setPassword(userId: string, password: string): Promise<void> {
  const passwordHash = await hashPassword(password);
  await prisma.authIdentity.upsert({
    where: { userId_provider: { userId, provider: 'password' } },
    create: { userId, provider: 'password', providerUserId: userId, passwordHash },
    update: { passwordHash },
  });
}

// The link proves the person owns the inbox, so this also verifies the email and removes any
// access left by someone who signed up with this address first.
// Whether a reset link can still be used. It stays usable: only choosing a password uses it up.
export async function checkResetLink(token: string): Promise<void> {
  if (!(await tokenOwner(token, 'reset_password'))) {
    throw new HttpError(400, 'This link has expired or was already used', 'invalid_token');
  }
}

export async function resetPassword(token: string, password: string, ip?: string): Promise<void> {
  // Checked before the link is used up, so they can choose another password with the same link.
  const owner = await tokenOwner(token, 'reset_password');
  const identity = owner
    ? await prisma.authIdentity.findUnique({
        where: { userId_provider: { userId: owner, provider: 'password' } },
      })
    : null;
  if (identity?.passwordHash && (await bcrypt.compare(password, identity.passwordHash))) {
    throw new HttpError(
      400,
      'Your new password must be different from your previous password.',
      'same_password',
    );
  }
  const userId = await consumeToken(token, 'reset_password');
  await setPassword(userId, password);
  await prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  await revokeAllSessions(userId);
  await recordAudit({ action: 'auth.password_reset', actorUserId: userId, ip });
}

export async function changePassword(
  userId: string,
  sessionId: string,
  currentPassword: string | undefined,
  newPassword: string,
  ip?: string,
): Promise<void> {
  const identity = await prisma.authIdentity.findUnique({
    where: { userId_provider: { userId, provider: 'password' } },
  });
  // A Google-only account has no password yet, so there is nothing to confirm.
  if (
    identity?.passwordHash &&
    !(await bcrypt.compare(currentPassword ?? '', identity.passwordHash))
  ) {
    throw new HttpError(401, 'Your current password is not right', 'invalid_credentials');
  }
  if (identity?.passwordHash && (await bcrypt.compare(newPassword, identity.passwordHash))) {
    throw new HttpError(
      400,
      'Your new password must be different from your current password.',
      'same_password',
    );
  }
  await setPassword(userId, newPassword);
  await revokeAllSessions(userId, sessionId);
  await recordAudit({ action: 'auth.password_changed', actorUserId: userId, ip });
}

// Only recent losses are told, so a removal from long ago doesn't greet someone for good.
const LOST_SHOWN_MS = 30 * 24 * 3_600_000;

export async function lostWorkspace(userId: string): Promise<LostWorkspace | null> {
  const since = new Date(Date.now() - LOST_SHOWN_MS);
  const rows = await prisma.workspaceMember.findMany({
    where: {
      userId,
      OR: [{ removedAt: { gt: since } }, { workspace: { deletedAt: { gt: since } } }],
    },
    include: { workspace: { select: { id: true, name: true, deletedAt: true } } },
  });
  // Someone removed long ago from a workspace deleted lately lost it when they were removed.
  const losses = rows
    .map((row) => ({ row, at: row.removedAt ?? row.workspace.deletedAt! }))
    .filter(({ at }) => at > since)
    .sort((a, b) => b.at.getTime() - a.at.getTime());
  for (const { row, at } of losses) {
    if (row.removedAt) {
      // Removed and left are both marked as removed. The audit log says which this was.
      const last = await prisma.auditLog.findFirst({
        where: {
          workspaceId: row.workspaceId,
          OR: [
            { action: 'member.removed', targetId: row.id },
            { action: 'member.left', actorUserId: userId },
          ],
        },
        orderBy: { createdAt: 'desc' },
      });
      if (last?.action === 'member.removed') {
        return { name: row.workspace.name, at: at.toISOString(), reason: 'removed' };
      }
    } else {
      const deleted = await prisma.auditLog.findFirst({
        where: { workspaceId: row.workspaceId, action: 'workspace.deleted' },
        orderBy: { createdAt: 'desc' },
      });
      if (deleted && deleted.actorUserId !== userId) {
        return { name: row.workspace.name, at: at.toISOString(), reason: 'deleted' };
      }
    }
  }
  return null;
}

export async function updateProfile(userId: string, name: string): Promise<void> {
  await prisma.user.update({ where: { id: userId }, data: { name } });
}

export async function deleteAccount(
  userId: string,
  password: string | undefined,
  ip?: string,
): Promise<void> {
  const identity = await prisma.authIdentity.findUnique({
    where: { userId_provider: { userId, provider: 'password' } },
  });
  if (identity?.passwordHash && !(await bcrypt.compare(password ?? '', identity.passwordHash))) {
    throw new HttpError(401, 'Your password is not right', 'invalid_credentials');
  }

  const memberships = await prisma.workspaceMember.findMany({
    where: { userId, removedAt: null, workspace: { deletedAt: null } },
  });
  const soloWorkspaces: string[] = [];
  for (const membership of memberships.filter((m) => m.role === 'owner')) {
    const others = await prisma.workspaceMember.count({
      where: { workspaceId: membership.workspaceId, removedAt: null, userId: { not: userId } },
    });
    if (others > 0) {
      throw new HttpError(
        409,
        'Transfer ownership of your workspace to someone else first',
        'transfer_ownership_first',
      );
    }
    soloWorkspaces.push(membership.workspaceId);
  }

  // Each workspace is cleaned up and marked deleted on its own, so one whose cleanup worked, such
  // as having its plan cancelled, never stays open if a later step fails.
  const now = new Date();
  for (const workspaceId of soloWorkspaces) await closeWorkspace(workspaceId, userId, now);

  await prisma.$transaction([
    prisma.workspaceMember.updateMany({
      where: { userId, removedAt: null },
      data: { removedAt: now },
    }),
    prisma.authIdentity.deleteMany({ where: { userId } }),
    prisma.oneTimeToken.deleteMany({ where: { userId } }),
    prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } }),
    // Personal details go, and the email is free to sign up again. The row stays for audit history.
    prisma.user.update({
      where: { id: userId },
      data: {
        email: `deleted-${userId}@deleted.invalid`,
        name: null,
        deletedAt: now,
        status: 'suspended',
      },
    }),
  ]);
  await recordAudit({ action: 'auth.account_deleted', actorUserId: userId, ip });
}
