import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { STAR_TO_NUMBER, type GbpReview } from '../../providers/gbp';
import { getContext, markNeedsReconnect } from './connection.service';
import { classifyGoogleFailure, projectProblem } from './google-errors';
import { applyGoogleReply, replyShown } from './reply-sync';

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

async function importReview(
  location: { id: string; workspaceId: string },
  review: GbpReview,
  cutoff: number,
  askedAt: Date,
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
    await applyGoogleReply(row, local, shown, { askedAt });
  } else {
    // A reply that was live and Google no longer lists was removed on Google. One still pending
    // stays, because Google may not be listing it yet.
    if (local?.state === 'live') await prisma.reply.delete({ where: { id: local.id } });
    const hasReply = local !== null && local.state !== 'live';
    // The drafting row is the to-do item. The job runner picks it up, so a restart loses nothing.
    if (!hasReply && new Date(review.createTime).getTime() >= cutoff) {
      await prisma.reply.create({
        data: {
          workspaceId: location.workspaceId,
          reviewId: row.id,
          source: 'ai',
          state: 'drafting',
        },
      });
    }
  }
  return !existing;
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
    let pageToken: string | undefined;
    do {
      const askedAt = new Date();
      const page = await provider.listReviews(
        ctx,
        location.googleAccountName,
        location.googleLocationName,
        pageToken,
      );
      for (const review of page.reviews ?? []) {
        fetched += 1;
        if (await importReview(location, review, cutoff, askedAt)) created += 1;
      }
      pageToken = page.nextPageToken;
    } while (pageToken);
    // Google lists every review the location still has, so one this full pass didn't see was
    // deleted by its reviewer, or replaced by an edit. An empty list is more likely a hiccup than
    // every review gone, so it changes nothing. A review wrongly marked comes back next sync.
    if (fetched > 0) {
      await prisma.review.updateMany({
        where: { locationId, lastFetchedAt: { lt: started }, removedOnGoogleAt: null },
        data: { removedOnGoogleAt: new Date() },
      });
    }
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
