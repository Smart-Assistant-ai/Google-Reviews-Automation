import type { Prisma } from '@prisma/client';
import { eachAtOnce } from '../../lib/each-at-once';
import { prisma } from '../../lib/prisma';
import { googleCalls } from '../../providers/gbp/limits';
import {
  accessibleLocationIds,
  assertLocationAccess,
  type MemberContext,
} from '../workspaces/access';
import { syncLocation, syncReview } from './sync.service';

// Google tells nobody when an owner answers, edits or deletes a reply on Google itself. So besides
// the full sync every 15 minutes, a screen that shows reviews asks for a quick look when somebody
// opens it or comes back to it, which is when a stale answer would be noticed.

// Coming back to the tab again within this long shows what was just read. Everyone looking at the
// same location shares it, so a busy team doesn't use up Google's allowance.
const LOOK_AGAIN_AFTER = 20_000;
// The reviews changed most recently. The full sync reads the rest.
const LOOK_PAGES = 2;
// The ones waiting longest first. Coming back reaches the next ones.
const LOOK_LOCATIONS = 10;
const LOOK_CONCURRENCY = 3;

export async function checkGoogle(
  member: MemberContext,
  { locationId, reviewId }: { locationId?: string; reviewId?: string },
): Promise<{ created: number; updated: number }> {
  if (locationId) await assertLocationAccess(member, locationId);
  const allowed = await accessibleLocationIds(member);
  const result = { created: 0, updated: 0 };
  // Posting replies and the full syncs come first when Google's allowance runs low.
  if (!googleCalls.hasRoom()) return result;

  const lookedAt = new Date();
  const stale = new Date(lookedAt.getTime() - LOOK_AGAIN_AFTER);
  const due: Prisma.LocationWhereInput = {
    status: 'active',
    connection: { status: 'healthy' },
    OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lte: stale } }],
  };
  const locations = await prisma.location.findMany({
    where: { id: { in: locationId ? [locationId] : allowed }, ...due },
    orderBy: { lastCheckedAt: { sort: 'asc', nulls: 'first' } },
    take: LOOK_LOCATIONS,
    select: { id: true },
  });
  await eachAtOnce(locations, LOOK_CONCURRENCY, async ({ id }) => {
    // The ones before it may have used up what was spare. It isn't marked as looked at, so it goes
    // first next time.
    if (!googleCalls.hasRoom()) return;
    // Two people can ask at the same moment. Only one of them gets to look.
    const claimed = await prisma.location.updateMany({
      where: { id, ...due },
      data: { lastCheckedAt: lookedAt },
    });
    if (claimed.count === 0) return;
    const { created, updated } = await syncLocation(id, { pages: LOOK_PAGES });
    result.created += created;
    result.updated += updated;
  });

  if (reviewId) {
    const missed = await prisma.review.findFirst({
      where: {
        id: reviewId,
        workspaceId: member.workspaceId,
        locationId: { in: allowed },
        location: { connection: { status: 'healthy' } },
        lastFetchedAt: { lte: stale },
      },
      select: { id: true },
    });
    if (missed && (await syncReview(missed.id))) result.updated += 1;
  }
  return result;
}
