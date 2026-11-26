import { emailSchema } from '@replypilot/shared';
import { recordAudit } from '../../lib/audit';
import { prisma } from '../../lib/prisma';

// Granting and removing super admin. Only the pnpm super-admin script calls these: the app itself
// has no way to change the flag.

export class SuperAdminError extends Error {}

async function setSuperAdmin(emailInput: string, on: boolean) {
  const email = emailSchema.parse(emailInput);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.deletedAt) {
    throw new SuperAdminError(`No account uses ${email}. They need to sign up first.`);
  }
  if (user.isSuperAdmin === on) return { user, changed: false };
  // The flag and its audit row land together, so the log can't miss a change.
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.user.update({ where: { id: user.id }, data: { isSuperAdmin: on } });
    // No workspace, so it never appears in a customer's Activity tab.
    await recordAudit(
      {
        action: on ? 'platform.super_admin_granted' : 'platform.super_admin_removed',
        targetType: 'user',
        targetId: user.id,
        meta: { email, via: 'cli' },
      },
      tx,
    );
    return row;
  });
  return { user: updated, changed: true };
}

export const grantSuperAdmin = (email: string) => setSuperAdmin(email, true);
export const removeSuperAdmin = (email: string) => setSuperAdmin(email, false);

export const listSuperAdmins = () =>
  prisma.user.findMany({
    where: { isSuperAdmin: true },
    select: { email: true, name: true, deletedAt: true, status: true },
    orderBy: { email: 'asc' },
  });
