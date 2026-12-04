import { uuidSchema } from '@replypilot/shared';
import type { User } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { HttpError, notFound } from '../../lib/errors';

// Said to someone who was a member and was removed, rather than the "Not found" a stranger gets.
// They know the workspace exists, so telling them why it no longer opens gives nothing away. The web
// app reacts to the code by taking them to a workspace they can still use.
export const accessRemoved = () =>
  new HttpError(403, "You're no longer a member of this workspace.", 'access_removed');

// Said to a member about a location in their own workspace that is no longer on their list.
export const locationAccessRemoved = () =>
  new HttpError(403, 'You no longer have access to this location.', 'location_access_removed');

// Whether this person was a member of the workspace and has been removed from it.
export async function wasRemoved(workspaceId: string, userId: string): Promise<boolean> {
  const row = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    select: { removedAt: true },
  });
  return !!row?.removedAt;
}

export interface MemberContext {
  // The membership row. Null for support access, where there isn't one.
  id: string | null;
  workspaceId: string;
  userId: string;
  role: 'owner' | 'admin' | 'member';
  scopeAllLocations: boolean;
  locationIds: string[];
  // ReplyPilot staff working in a workspace they aren't a member of. See resolveMember.
  support: boolean;
  // The person is a super admin, member or not. Billing never stops them, as in AI Apps.
  superAdmin: boolean;
}

// Who someone is in a workspace, or null if they can't be there. Read fresh on every request, so
// removing someone, changing their role or taking away super admin applies straight away.
//
// A super admin who isn't a member gets an owner's access: "support access", as in AI Apps, where
// the platform admin can work in any account. No membership row is made, so they never show in the
// workspace's team. A super admin who is a member keeps their real role.
export async function resolveMember(
  workspaceId: string,
  user: Pick<User, 'id' | 'isSuperAdmin'>,
): Promise<MemberContext | null> {
  const member = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: user.id } },
    include: { workspace: true, locations: { select: { locationId: true } } },
  });
  if (member && !member.removedAt) {
    if (member.workspace.deletedAt || member.workspace.status !== 'active') return null;
    return {
      id: member.id,
      workspaceId,
      userId: member.userId,
      role: member.role,
      scopeAllLocations: member.scopeAllLocations,
      locationIds: member.locations.map((location) => location.locationId),
      support: false,
      superAdmin: user.isSuperAdmin,
    };
  }
  if (!user.isSuperAdmin) return null;
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { deletedAt: true, status: true },
  });
  if (!workspace || workspace.deletedAt || workspace.status !== 'active') return null;
  return {
    id: null,
    workspaceId,
    userId: user.id,
    role: 'owner',
    scopeAllLocations: true,
    locationIds: [],
    support: true,
    superAdmin: true,
  };
}

// Owners and admins always reach every location, whatever is stored for them.
const reachesEveryLocation = (member: MemberContext) =>
  member.role !== 'member' || member.scopeAllLocations;

// THE rule for which locations a person can reach. Reviews, replies, stats and voice all go
// through here, so it can't drift between features. `available` locations hold no data yet.
export async function accessibleLocationIds(member: MemberContext): Promise<string[]> {
  const rows = await prisma.location.findMany({
    where: {
      workspaceId: member.workspaceId,
      status: { not: 'available' },
      ...(reachesEveryLocation(member) ? {} : { id: { in: member.locationIds } }),
    },
    select: { id: true },
  });
  return rows.map((row) => row.id);
}

// The answer for a location this member can't reach. One in their own workspace that is no longer
// on their list, such as one the owner took away while they had it open, gets a 403 saying so. Any
// other gets `missing`, a 404, so nobody learns that a location exists elsewhere.
export async function refuseLocation(
  member: MemberContext,
  locationId: string,
  missing: string,
): Promise<HttpError> {
  if (reachesEveryLocation(member) || !uuidSchema.safeParse(locationId).success) {
    return notFound(missing);
  }
  const inWorkspace = await prisma.location.findFirst({
    where: { id: locationId, workspaceId: member.workspaceId, status: { not: 'available' } },
    select: { id: true },
  });
  return inWorkspace ? locationAccessRemoved() : notFound(missing);
}

export async function assertLocationAccess(
  member: MemberContext,
  locationId: string,
): Promise<void> {
  const allowed = await accessibleLocationIds(member);
  if (!allowed.includes(locationId)) {
    throw await refuseLocation(member, locationId, 'Location not found');
  }
}
