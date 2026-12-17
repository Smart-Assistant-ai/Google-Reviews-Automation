import type { Prisma, ReplyState } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { STAR_TO_NUMBER, type GbpReply, type GbpReview } from '../../providers/gbp';
import { getContext, markNeedsReconnect } from './connection.service';
import { classifyGoogleFailure, projectProblem } from './google-errors';

// Older reviews go to the backlog and aren't drafted automatically.
export const AUTO_DRAFT_WINDOW_DAYS = 30;

const GOOGLE_STATE_TO_LOCAL = {
  PENDING: 'pending_google',
  APPROVED: 'live',
  REJECTED: 'rejected',
} as const;

export const reviewIdOf = (review: GbpReview) =>
  review.reviewId ?? review.name.split('/reviews/')[1] ?? review.name;

export const reviewResourceName = (
  location: { googleAccountName: string; googleLocationName: string },
  googleReviewId: string,
) => `${location.googleAccountName}/${location.googleLocationName}/reviews/${googleReviewId}`;

// The states where our copy follows Google. Anything else is the owner's work in progress.
const FOLLOWS_GOOGLE: ReplyState[] = ['pending_google', 'live', 'rejected'];
// A reply still waiting for the owner here: being drafted, drafted, or given up on.
const WAITING_HERE: ReplyState[] = ['drafting', 'draft', 'failed'];

// What the reply Google lists means for our copy.
function fromGoogle(reply: GbpReply) {
  // A reply with no verdict, or one we don't know, counts as approved.
  const googleReplyState =
    reply.reviewReplyState === 'PENDING' || reply.reviewReplyState === 'REJECTED'
      ? reply.reviewReplyState
      : 'APPROVED';
  return {
    text: reply.comment,
    state: GOOGLE_STATE_TO_LOCAL[googleReplyState],
    googleReplyState,
    policyViolation: reply.policyViolation ?? null,
  };
}

async function applyGoogleReply(
  workspaceId: string,
  reviewId: string,
  reply: GbpReply,
): Promise<void> {
  const values = fromGoogle(reply);
  const local = await prisma.reply.findUnique({ where: { reviewId } });
  if (!local) {
    await prisma.reply.create({
      data: {
        workspaceId,
        reviewId,
        source: 'google',
        ...values,
        postedAt: reply.updateTime ? new Date(reply.updateTime) : null,
      },
    });
    return;
  }
  // A posted reply follows Google, so an edit made directly on Google shows here too. A draft in
  // progress is the owner's work, so sync never overwrites it, even one saved after the read above:
  // the write lands only if the reply hasn't changed since.
  await prisma.reply.updateMany({
    where: { id: local.id, updatedAt: local.updatedAt, state: { in: FOLLOWS_GOOGLE } },
    data: values,
  });
  // The review was answered somewhere else: on Google itself, or from another copy of ReplyPilot.
  // A reply still waiting here gives way to that answer, so the review leaves the to-do list, when
  // nobody here touched it (an AI draft never edited or posted), or when the answer on Google is
  // newer than the last change here. A draft the owner changed after that answer is the owner
  // working on a new version, so it stays theirs.
  const untouched = local.source === 'ai' && local.postedAt === null;
  const answeredAfter = reply.updateTime ? new Date(reply.updateTime) > local.updatedAt : false;
  if (!WAITING_HERE.includes(local.state) || !(untouched || answeredAfter)) return;
  await prisma.reply.updateMany({
    where: { id: local.id, updatedAt: local.updatedAt, state: { in: WAITING_HERE } },
    data: {
      ...values,
      source: 'google',
      error: null,
      postedAt: reply.updateTime ? new Date(reply.updateTime) : null,
    },
  });
}

// Google's verdict on a reply we posted, read a moment ago. It lands only if that reply is still
// waiting and hasn't changed since it was picked for checking. One deleted, edited or posted again
// meanwhile keeps what the owner did, and a deleted reply never comes back from the older list.
export async function applyModerationResult(
  posted: { id: string; updatedAt: Date },
  reply: GbpReply,
): Promise<void> {
  await prisma.reply.updateMany({
    where: { id: posted.id, updatedAt: posted.updatedAt, state: 'pending_google' },
    data: fromGoogle(reply),
  });
}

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

  if (review.reviewReply) {
    await applyGoogleReply(location.workspaceId, row.id, review.reviewReply);
  } else {
    const local = await prisma.reply.findUnique({ where: { reviewId: row.id } });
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
      const page = await provider.listReviews(
        ctx,
        location.googleAccountName,
        location.googleLocationName,
        pageToken,
      );
      for (const review of page.reviews ?? []) {
        fetched += 1;
        if (await importReview(location, review, cutoff)) created += 1;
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
