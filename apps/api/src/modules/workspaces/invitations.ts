import type { WorkspaceInvitation } from '@prisma/client';
import { recordAudit } from '../../lib/audit';
import { hashToken, randomToken } from '../../lib/crypto';
import { HttpError, notFound } from '../../lib/errors';
import { withLock } from '../../lib/lock';
import { prisma } from '../../lib/prisma';
import { env } from '../../config';
import { sendEmailSafely } from '../../providers/email';
import { assertRoomToInvite, holdPlaces } from '../billing/limits';
import { planLimits } from '../billing/service';
import { renderEmail } from '../../providers/email/template';
import type { MemberContext } from './access';
import { findUsableInvitation, joinFromInvitation } from './invitations-core';
import { assertLocationsInWorkspace } from './service';

const INVITATION_DAYS = 7;

export interface InvitationInput {
  email: string;
  role: 'admin' | 'member';
  scopeAllLocations: boolean;
  locationIds: string[];
}

type Logger = { error: (obj: object, msg: string) => void };

const dto = (row: WorkspaceInvitation) => ({
  id: row.id,
  email: row.email,
  role: row.role,
  scopeAllLocations: row.scopeAllLocations,
  locationIds: row.locationIds,
  expiresAt: row.expiresAt.toISOString(),
  createdAt: row.createdAt.toISOString(),
  declinedAt: row.declinedAt?.toISOString() ?? null,
});

// Invitations still waiting, and ones turned down, so the owner can see who said no. A declined
// one stays until it is removed, the person is invited again, or it would have expired anyway.
export async function listInvitations(member: MemberContext) {
  const rows = await prisma.workspaceInvitation.findMany({
    where: {
      workspaceId: member.workspaceId,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(dto);
}

const expiresFromNow = () => new Date(Date.now() + INVITATION_DAYS * 86_400_000);

async function sendInvitationEmail(
  workspaceId: string,
  email: string,
  token: string,
  log: Logger,
): Promise<boolean> {
  const workspace = await prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId } });
  return sendEmailSafely(
    renderEmail({
      to: email,
      subject: `You're invited to ${workspace.name}`,
      intro: `You've been invited to help manage Google reviews for ${workspace.name}.`,
      actionLabel: 'Accept invitation',
      actionUrl: `${env.APP_URL}/invite?token=${token}`,
      outro: `This invitation works for ${INVITATION_DAYS} days.`,
    }),
    log,
  );
}

// One waiting invitation per person. A second would put two links in their inbox and leave the
// owner unsure which counts, so it's refused, and the Team tab's Send again covers a lost email.
export async function createInvitation(
  member: MemberContext,
  input: InvitationInput,
  log: Logger,
  ip?: string,
) {
  const { workspaceId } = member;
  const alreadyIn = await prisma.workspaceMember.findFirst({
    where: { workspaceId, removedAt: null, user: { email: input.email } },
  });
  if (alreadyIn)
    throw new HttpError(409, 'That person is already in this workspace', 'already_member');

  // Admins reach every location, so scoping only applies to members.
  const scopeAllLocations = input.role === 'admin' ? true : input.scopeAllLocations;
  const locationIds = scopeAllLocations ? [] : input.locationIds;
  await assertLocationsInWorkspace(workspaceId, locationIds);

  const token = randomToken();
  // Under a lock for the workspace, so two quick clicks can't both find nothing waiting, and two
  // invitations sent together can't both take the plan's last place.
  const invitation = await withLock(`invitations:${workspaceId}`, async (tx) => {
    const waiting = await tx.workspaceInvitation.findFirst({
      where: {
        workspaceId,
        email: input.email,
        acceptedAt: null,
        revokedAt: null,
        declinedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    if (waiting) {
      throw new HttpError(
        409,
        `${input.email} already has an invitation waiting. Use Send again or Revoke under Pending invitations.`,
        'invitation_pending',
      );
    }
    // Each person in the workspace, and each invitation waiting, takes one of the plan's places.
    await holdPlaces(workspaceId, tx);
    assertRoomToInvite(await planLimits(workspaceId, tx));
    // Someone who turned down an earlier invitation can be asked again. The new one replaces the
    // declined one in the list.
    await tx.workspaceInvitation.updateMany({
      where: { workspaceId, email: input.email, declinedAt: { not: null }, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return tx.workspaceInvitation.create({
      data: {
        workspaceId,
        email: input.email,
        role: input.role,
        scopeAllLocations,
        locationIds,
        tokenHash: hashToken(token),
        invitedById: member.userId,
        expiresAt: expiresFromNow(),
      },
    });
  });

  const emailSent = await sendInvitationEmail(workspaceId, input.email, token, log);
  await recordAudit({
    action: 'invitation.created',
    workspaceId,
    actorUserId: member.userId,
    targetType: 'invitation',
    targetId: invitation.id,
    meta: { email: input.email, role: input.role },
    ip,
  });
  return { ...dto(invitation), emailSent };
}

// Emails a waiting invitation again, with a new link good for another 7 days. Only a hash of the
// old link is kept, so it can't be sent again; it stops working, which the Team tab says.
export async function resendInvitation(
  member: MemberContext,
  invitationId: string,
  log: Logger,
  ip?: string,
) {
  const { workspaceId } = member;
  const token = randomToken();
  const invitation = await prisma.$transaction(async (tx) => {
    const renewed = await tx.workspaceInvitation.updateMany({
      where: {
        id: invitationId,
        workspaceId,
        acceptedAt: null,
        revokedAt: null,
        declinedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { tokenHash: hashToken(token), expiresAt: expiresFromNow() },
    });
    if (renewed.count === 0) {
      throw notFound('This invitation was already accepted, declined, revoked or has expired');
    }
    return tx.workspaceInvitation.findUniqueOrThrow({ where: { id: invitationId } });
  });

  const emailSent = await sendInvitationEmail(workspaceId, invitation.email, token, log);
  await recordAudit({
    action: 'invitation.resent',
    workspaceId,
    actorUserId: member.userId,
    targetType: 'invitation',
    targetId: invitation.id,
    meta: { email: invitation.email },
    ip,
  });
  return { ...dto(invitation), emailSent };
}

// Withdraws a waiting invitation, or clears a declined one from the list.
export async function revokeInvitation(
  member: MemberContext,
  invitationId: string,
  ip?: string,
): Promise<void> {
  const revoked = await prisma.workspaceInvitation.updateMany({
    where: { id: invitationId, workspaceId: member.workspaceId, acceptedAt: null, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (revoked.count === 0) throw notFound('Invitation not found');
  await recordAudit({
    action: 'invitation.revoked',
    workspaceId: member.workspaceId,
    actorUserId: member.userId,
    targetType: 'invitation',
    targetId: invitationId,
    ip,
  });
}

// The invited person turns the invitation down from its link, logged in or not: the link reached
// their inbox, as for accepting. The owner sees it as declined in the Team tab and in Activity.
export async function declineInvitation(token: string, ip?: string): Promise<void> {
  const invitation = await findUsableInvitation(token);
  if (!invitation) throw notFound('This invitation has expired or was already used');
  const declined = await prisma.workspaceInvitation.updateMany({
    where: { id: invitation.id, acceptedAt: null, revokedAt: null, declinedAt: null },
    data: { declinedAt: new Date() },
  });
  if (declined.count === 0) {
    throw new HttpError(410, 'This invitation has already been used', 'invitation_used');
  }
  await recordAudit({
    action: 'invitation.declined',
    workspaceId: invitation.workspaceId,
    targetType: 'invitation',
    targetId: invitation.id,
    meta: { email: invitation.email },
    ip,
  });
}

export async function previewInvitation(token: string) {
  const invitation = await findUsableInvitation(token);
  if (!invitation) throw notFound('This invitation has expired or was already used');
  const accountExists = (await prisma.user.count({ where: { email: invitation.email } })) > 0;
  return {
    workspaceName: invitation.workspace.name,
    email: invitation.email,
    role: invitation.role,
    accountExists,
  };
}

export async function acceptInvitation(
  userId: string,
  userEmail: string,
  token: string,
  ip?: string,
): Promise<void> {
  const invitation = await findUsableInvitation(token);
  if (!invitation) throw notFound('This invitation has expired or was already used');
  if (invitation.email !== userEmail) {
    throw new HttpError(
      403,
      `This invitation was sent to ${invitation.email}. Log in with that email to accept it.`,
      'invitation_email_mismatch',
    );
  }
  await prisma.$transaction(async (tx) => {
    await joinFromInvitation(tx, invitation, userId);
    // The link reached this inbox, which proves the address is theirs.
    await tx.user.updateMany({
      where: { id: userId, emailVerifiedAt: null },
      data: { emailVerifiedAt: new Date() },
    });
  });
  await recordAudit({
    action: 'invitation.accepted',
    workspaceId: invitation.workspaceId,
    actorUserId: userId,
    ip,
  });
}
