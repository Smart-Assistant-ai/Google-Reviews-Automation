import type { Location, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import {
  STAR_TO_NUMBER,
  type GbpContext,
  type GbpProvider,
  type GbpReview,
} from '../../providers/gbp';
import { getContext, markNeedsReconnect } from './connection.service';
import { classifyGoogleFailure, projectProblem } from './google-errors';
import { applyGoogleReply, applyMissingReply, replyShown, type Reading } from './reply-sync';

// Older reviews go to the backlog and aren't drafted automatically.
export const AUTO_DRAFT_WINDOW_DAYS = 30;

export const reviewIdOf = (review: GbpReview) =>
  review.reviewId ?? review.name.split('/reviews/')[1] ?? review.name;

export const reviewResourceName = (
  location: { googleAccountName: string; googleLocationName: string },
  googleReviewId: string,
) => `${location.googleAccountName}/${location.googleLocationName}/reviews/${googleReviewId}`;

export interface SyncResult {
  fetched: number;
  created: number;
  // Google couldn't be read. The reason is saved on the location or its connection.
  failed: boolean;
}

// How many single reviews one sync asks Google about. Whatever is left waits for the next one.
const CONFIRMATIONS = 50;

// Asks Google about one review at a time, for whatever its list left out.
interface Checker {
  left: number;
  read(googleReviewId: string): Promise<GbpReview>;
}

function checkerFor(location: Location, provider: GbpProvider, ctx: GbpContext): Checker {
  return {
    left: CONFIRMATIONS,
    read(googleReviewId) {
      this.left -= 1;
      return provider.getReview(ctx, reviewResourceName(location, googleReviewId));
    },
  };
}

async function importReview(
  location: Location,
  review: GbpReview,
  cutoff: number,
  reading: Reading,
  checker: Checker,
): Promise<boolean> {
  const googleReviewId = reviewIdOf(review);
  const values = {
    reviewerName: review.reviewer?.isAnonymous
      ? 'Anonymous'
      : (review.reviewer?.displayName ?? null),
    reviewerPhotoUrl: review.reviewer?.profilePhotoUrl ?? null,
    starRating: STAR_TO_NUMBER[review.starRating] ?? 0,
    comment: review.comment ?? null,
    media: (review.reviewMediaItems ?? []) as Prisma.InputJsonValue,
    createTime: new Date(review.createTime),
    updateTime: review.updateTime ? new Date(review.updateTime) : null,
    lastFetchedAt: new Date(),
    purgedAt: null,
    // Listed again, so it wasn't really gone.
    removedOnGoogleAt: null,
  };
  // Looked up inside this location only, so one workspace's sync can't touch another's reviews.
  const existing = await prisma.review.findUnique({
    where: { locationId_googleReviewId: { locationId: location.id, googleReviewId } },
    select: { id: true },
  });
  const row = existing
    ? await prisma.review.update({ where: { id: existing.id }, data: values })
    : await prisma.review.create({
        data: {
          ...values,
          workspaceId: location.workspaceId,
          locationId: location.id,
          googleReviewId,
        },
      });

  const local = await prisma.reply.findUnique({ where: { reviewId: row.id } });
  const shown = replyShown(review.reviewReply, row);
  if (shown) {
    await applyGoogleReply(row, local, shown, reading);
  } else {
    const removed = await applyMissingReply(local, reading.askedAt, async () => {
      if (checker.left <= 0) return false;
      // Not being able to ask is not a yes. The next sync asks again.
      const single = await checker.read(googleReviewId).catch(() => null);
      return single !== null && !replyShown(single.reviewReply, row);
    });
    // The drafting row is the to-do item. The job runner picks it up, so a restart loses nothing.
    if ((!local || removed) && new Date(review.createTime).getTime() >= cutoff) {
      // Someone may start a reply here at this very moment. Theirs stays.
      await prisma.reply.createMany({
        data: {
          workspaceId: location.workspaceId,
          reviewId: row.id,
          source: 'ai',
          state: 'drafting',
        },
        skipDuplicates: true,
      });
    }
  }
  return !existing;
}

// Google should list every review the location still has, so one that a full pass didn't see was
// probably deleted by its reviewer. Probably, because Google says its list can miss some, so each is
// looked up on its own first, and only a review Google no longer knows is marked as gone.
async function checkUnlistedReviews(
  location: Location,
  started: Date,
  cutoff: number,
  checker: Checker,
): Promise<void> {
  const unlisted = await prisma.review.findMany({
    where: { locationId: location.id, lastFetchedAt: { lt: started }, removedOnGoogleAt: null },
    orderBy: { lastFetchedAt: 'asc' },
    take: Math.max(checker.left, 0),
    select: { id: true, googleReviewId: true },
  });
  for (const { id, googleReviewId } of unlisted) {
    const reading = { askedAt: new Date(), hasVerdict: false };
    try {
      const review = await checker.read(googleReviewId);
      await importReview(location, review, cutoff, reading, checker);
    } catch (err) {
      // Anything but "no such review" says nothing about it. The next sync asks again.
      if ((err as { statusCode?: number }).statusCode !== 404) return;
      await prisma.review.update({ where: { id }, data: { removedOnGoogleAt: new Date() } });
    }
  }
}

// One location's failure stays with that location or its connection, never the rest of the workspace.
export async function syncLocation(locationId: string): Promise<SyncResult> {
  const location = await prisma.location.findUnique({ where: { id: locationId } });
  if (!location || location.status !== 'active') return { fetched: 0, created: 0, failed: false };

  await prisma.location.update({
    where: { id: locationId },
    data: { lastSyncAttemptAt: new Date() },
  });
  let fetched = 0;
  let created = 0;
  let failed = false;
  const started = new Date();
  try {
    const { provider, ctx } = await getContext(location.connectionId);
    const cutoff = Date.now() - AUTO_DRAFT_WINDOW_DAYS * 86_400_000;
    const checker = checkerFor(location, provider, ctx);
    let pageToken: string | undefined;
    do {
      const reading = { askedAt: new Date(), hasVerdict: true };
      const page = await provider.listReviews(
        ctx,
        location.googleAccountName,
        location.googleLocationName,
        pageToken,
      );
      for (const review of page.reviews ?? []) {
        fetched += 1;
        if (await importReview(location, review, cutoff, reading, checker)) created += 1;
      }
      pageToken = page.nextPageToken;
    } while (pageToken);
    await checkUnlistedReviews(location, started, cutoff, checker);
    await prisma.location.update({
      where: { id: locationId },
      data: { lastSyncedAt: new Date(), lastSyncError: null },
    });
    await prisma.googleConnection.updateMany({
      where: { id: location.connectionId, apiError: { not: null } },
      data: { apiError: null },
    });
  } catch (err) {
    failed = true;
    const message = err instanceof Error ? err.message : 'Sync failed';
    const failure = classifyGoogleFailure(err);
    if (failure === 'reconnect') {
      await markNeedsReconnect(location.connectionId);
    } else if (failure === 'project') {
      await prisma.googleConnection.update({
        where: { id: location.connectionId },
        data: { apiError: projectProblem(err) },
      });
      await prisma.location.update({ where: { id: locationId }, data: { lastSyncError: message } });
    } else if (failure === 'location') {
      await prisma.location.update({
        where: { id: locationId },
        data: { status: 'access_lost', lastSyncError: message },
      });
    } else {
      await prisma.location.update({ where: { id: locationId }, data: { lastSyncError: message } });
    }
  }
  return { fetched, created, failed };
}
