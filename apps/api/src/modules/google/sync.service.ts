import { isDeepStrictEqual } from 'node:util';
import type { Location, Prisma, Reply } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import {
  STAR_TO_NUMBER,
  type GbpContext,
  type GbpProvider,
  type GbpReview,
} from '../../providers/gbp';
import { googleCalls } from '../../providers/gbp/limits';
import { analyze } from '../reviews/analysis';
import { getContext, markNeedsReconnect } from './connection.service';
import { classifyGoogleFailure, projectProblem } from './google-errors';
import {
  applyGoogleReply,
  applyMissingReply,
  OLDER_COPY_FOR,
  replyShown,
  type Reading,
} from './reply-sync';
import { syncQueue } from './sync-queue';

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
  // Reviews already here whose words, reply or place in the inbox changed on Google.
  updated: number;
  // Google couldn't be read. The reason is saved on the location or its connection.
  failed: boolean;
}

// How many single reviews one sync asks Google about. Whatever is left waits for the next one.
const CONFIRMATIONS = 50;

// Whether a sync may ask Google one more thing. A quick look can wait, so it stops once half of the
// calls Google allows are used, which leaves the rest for posting and the full syncs.
type MayAsk = () => boolean;
const whileSpare: MayAsk = () => googleCalls.hasRoom();
const always: MayAsk = () => true;

// Asks Google about one review at a time, for whatever its list left out.
interface Checker {
  left: number;
  canRead(): boolean;
  read(googleReviewId: string): Promise<GbpReview>;
}

function checkerFor(
  location: Location,
  provider: GbpProvider,
  ctx: GbpContext,
  mayAsk: MayAsk,
): Checker {
  return {
    left: CONFIRMATIONS,
    canRead() {
      return this.left > 0 && mayAsk();
    },
    read(googleReviewId) {
      this.left -= 1;
      return provider.getReview(ctx, reviewResourceName(location, googleReviewId));
    },
  };
}

interface Pass {
  location: Location;
  checker: Checker;
  // Reviews written before this aren't drafted automatically.
  cutoff: number;
}

const passFor = (
  location: Location,
  provider: GbpProvider,
  ctx: GbpContext,
  mayAsk: MayAsk,
): Pass => ({
  location,
  checker: checkerFor(location, provider, ctx, mayAsk),
  cutoff: Date.now() - AUTO_DRAFT_WINDOW_DAYS * 86_400_000,
});

type KnownReview = Prisma.ReviewGetPayload<{ include: { reply: true } }>;

const contentOf = (review: GbpReview) => ({
  reviewerName: review.reviewer?.isAnonymous ? 'Anonymous' : (review.reviewer?.displayName ?? null),
  reviewerPhotoUrl: review.reviewer?.profilePhotoUrl ?? null,
  starRating: STAR_TO_NUMBER[review.starRating] ?? 0,
  comment: review.comment ?? null,
  media: (review.reviewMediaItems ?? []) as Prisma.InputJsonValue,
  createTime: new Date(review.createTime),
  updateTime: review.updateTime ? new Date(review.updateTime) : null,
});
type Content = ReturnType<typeof contentOf>;

// The customer changed what they wrote or how many stars they gave. Google can also reword a review
// itself, by adding or dropping a translation, but only a customer's change moves its update time.
function wasEdited(known: KnownReview, content: Content): boolean {
  if (known.purgedAt) return false;
  const differs = known.comment !== content.comment || known.starRating !== content.starRating;
  return differs && !isDeepStrictEqual(known.updateTime, content.updateTime);
}

// Google's list can lag behind its answer about a single review, so it may still show what the
// customer wrote before the change we already have.
function isOlderWording(known: KnownReview, content: Content): boolean {
  if (known.purgedAt || !known.updateTime || !content.updateTime) return false;
  return (
    content.updateTime < known.updateTime &&
    Date.now() - known.updateTime.getTime() < OLDER_COPY_FOR
  );
}

// Brings our copy of a review in line with Google's. Returns whether anything a person sees changed,
// and whether that is because the customer edited it.
async function updateContent(
  known: KnownReview,
  listed: Content,
): Promise<{ changed: boolean; edited: boolean }> {
  const older = isOlderWording(known, listed);
  const content: Partial<Content> = older ? {} : listed;
  const same = (Object.keys(content) as (keyof Content)[]).every((key) =>
    isDeepStrictEqual(known[key], content[key]),
  );
  if (same && !known.purgedAt && !known.removedOnGoogleAt) return { changed: false, edited: false };
  const edited = !older && wasEdited(known, listed);
  // Somebody opening this review saves what Google says about it at that moment, which can be while a
  // slower sync is still working through an older list. So this lands only on the copy it was
  // compared with. The next sync compares again.
  const { count } = await prisma.review.updateMany({
    where: {
      id: known.id,
      comment: known.comment,
      starRating: known.starRating,
      updateTime: known.updateTime,
      purgedAt: known.purgedAt,
      removedOnGoogleAt: known.removedOnGoogleAt,
    },
    data: {
      ...content,
      purgedAt: null,
      // Google has it, so it wasn't really gone.
      removedOnGoogleAt: null,
      // How it feels and what it is about came from the old words.
      ...(edited ? { ...analyze(listed), editedAt: listed.updateTime ?? new Date() } : {}),
    },
  });
  if (count === 0) return { changed: false, edited: false };
  const changed =
    edited ||
    (!older && known.comment !== listed.comment) ||
    known.purgedAt !== null ||
    known.removedOnGoogleAt !== null;
  return { changed, edited };
}

// An AI draft nobody touched answers what the review used to say, so it is written again.
async function redraft(reply: Reply | null): Promise<boolean> {
  if (!reply || reply.source !== 'ai' || reply.postedAt || reply.googleText) return false;
  const { count } = await prisma.reply.updateMany({
    where: { id: reply.id, updatedAt: reply.updatedAt, state: { in: ['draft', 'failed'] } },
    data: { state: 'drafting', draftAttempts: 0, error: null },
  });
  return count > 0;
}

async function importReview(
  { location, checker, cutoff }: Pass,
  review: GbpReview,
  known: KnownReview | undefined,
  reading: Reading,
): Promise<'created' | 'updated' | 'same'> {
  const googleReviewId = reviewIdOf(review);
  const content = contentOf(review);
  const row =
    known ??
    (await prisma.review.create({
      data: {
        ...content,
        workspaceId: location.workspaceId,
        locationId: location.id,
        googleReviewId,
      },
    }));
  const local = known?.reply ?? null;
  const update = known ? await updateContent(known, content) : null;
  let changed = update?.changed ?? false;

  const shown = replyShown(review.reviewReply, row, reading.askedAt);
  if (shown) {
    if (await applyGoogleReply(row, local, shown, reading)) changed = true;
  } else {
    const lost = await applyMissingReply(local, reading.askedAt, async () => {
      if (!checker.canRead()) return false;
      // Not being able to ask is not a yes. The next sync asks again.
      const askedAt = new Date();
      const single = await checker.read(googleReviewId).catch(() => null);
      return single !== null && !replyShown(single.reviewReply, row, askedAt);
    });
    if (lost) changed = true;
    if (update?.edited && (await redraft(local))) changed = true;
    // The drafting row is the to-do item. The job runner picks it up, so a restart loses nothing.
    if ((!local || lost === 'reply') && content.createTime.getTime() >= cutoff) {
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
  if (!known) return 'created';
  return changed ? 'updated' : 'same';
}

// Imports what one reading of Google showed. Most reviews are as they were, so they are looked up
// together, and only what changed is written.
async function importReviews(
  pass: Pass,
  listed: GbpReview[],
  reading: Reading,
): Promise<{ created: number; updated: number }> {
  const reviews = new Map(listed.map((review) => [reviewIdOf(review), review]));
  // Looked up inside this location only, so one workspace's sync can't touch another's reviews.
  const here = { locationId: pass.location.id, googleReviewId: { in: [...reviews.keys()] } };
  const rows = await prisma.review.findMany({ where: here, include: { reply: true } });
  const known = new Map(rows.map((row) => [row.googleReviewId, row]));
  const result = { created: 0, updated: 0 };
  for (const [id, review] of reviews) {
    const outcome = await importReview(pass, review, known.get(id), reading);
    if (outcome !== 'same') result[outcome] += 1;
  }
  // Seen on Google just now, which also restarts how long its content may be kept.
  await prisma.review.updateMany({ where: here, data: { lastFetchedAt: new Date() } });
  return result;
}

// Asks Google about a single review. One that Google no longer knows is marked as gone.
async function lookUp(
  pass: Pass,
  { id, googleReviewId }: { id: string; googleReviewId: string },
): Promise<'updated' | 'same' | 'unknown'> {
  const reading = { askedAt: new Date(), hasVerdict: false };
  let review: GbpReview;
  try {
    review = await pass.checker.read(googleReviewId);
  } catch (err) {
    // Anything but "no such review" says nothing about it.
    if ((err as { statusCode?: number }).statusCode !== 404) return 'unknown';
    const { count } = await prisma.review.updateMany({
      where: { id, removedOnGoogleAt: null },
      data: { removedOnGoogleAt: new Date() },
    });
    return count > 0 ? 'updated' : 'same';
  }
  const { updated } = await importReviews(pass, [review], reading);
  return updated > 0 ? 'updated' : 'same';
}

// Google should list every review the location still has, so one that a full pass didn't see was
// probably deleted by its reviewer. Probably, because Google says its list can miss some, so each is
// looked up on its own first, and only a review Google no longer knows is marked as gone.
async function checkUnlistedReviews(pass: Pass, started: Date): Promise<number> {
  const unlisted = await prisma.review.findMany({
    where: {
      locationId: pass.location.id,
      lastFetchedAt: { lt: started },
      removedOnGoogleAt: null,
    },
    orderBy: { lastFetchedAt: 'asc' },
    take: Math.max(pass.checker.left, 0),
    select: { id: true, googleReviewId: true },
  });
  let updated = 0;
  for (const review of unlisted) {
    // Making sure a reply is gone takes a second lookup, so the limit can be reached early.
    if (!pass.checker.canRead()) break;
    const outcome = await lookUp(pass, review);
    // Google isn't answering, so the rest wait for the next sync.
    if (outcome === 'unknown') break;
    if (outcome === 'updated') updated += 1;
  }
  return updated;
}

// Brings one review in line with Google, for the one somebody has open. It is a quick look too, so it
// waits for its next turn when Google's allowance runs low. Returns whether anything changed.
export async function syncReview(reviewId: string): Promise<boolean> {
  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    include: { location: true },
  });
  if (!review || review.location.status !== 'active') return false;
  const { provider, ctx } = await getContext(review.location.connectionId);
  const pass = passFor(review.location, provider, ctx, whileSpare);
  if (!pass.checker.canRead()) return false;
  const outcome = await lookUp(pass, review);
  return outcome === 'updated';
}

const queue = syncQueue(readLocation);

// Brings one location's reviews and replies in line with Google. `pages` keeps it to the reviews
// changed most recently, for a quick look that can wait. Left out, it reads everything.
export const syncLocation = (
  locationId: string,
  { pages = Infinity }: { pages?: number } = {},
): Promise<SyncResult> => queue(locationId, pages);

// One location's failure stays with that location or its connection, never the rest of the workspace.
async function readLocation(locationId: string, pages: number): Promise<SyncResult> {
  const location = await prisma.location.findUnique({ where: { id: locationId } });
  if (!location || location.status !== 'active')
    return { fetched: 0, created: 0, updated: 0, failed: false };

  const started = new Date();
  // A quick look doesn't put off the next full sync, which is the one that reads everything.
  await prisma.location.update({
    where: { id: locationId },
    data: { lastCheckedAt: started, ...(pages === Infinity ? { lastSyncAttemptAt: started } : {}) },
  });
  let fetched = 0;
  let created = 0;
  let updated = 0;
  let failed = false;
  try {
    const { provider, ctx } = await getContext(location.connectionId);
    const mayAsk = pages === Infinity ? always : whileSpare;
    const pass = passFor(location, provider, ctx, mayAsk);
    let pageToken: string | undefined;
    let read = 0;
    let complete = false;
    while (!complete && read < pages && mayAsk()) {
      const reading = { askedAt: new Date(), hasVerdict: true };
      const page = await provider.listReviews(
        ctx,
        location.googleAccountName,
        location.googleLocationName,
        pageToken,
      );
      const reviews = page.reviews ?? [];
      const result = await importReviews(pass, reviews, reading);
      fetched += reviews.length;
      created += result.created;
      updated += result.updated;
      pageToken = page.nextPageToken;
      complete = !pageToken;
      read += 1;
    }
    // Nothing could be asked, so nothing is known about this location that wasn't before.
    if (read === 0) return { fetched, created, updated, failed };
    if (complete) updated += await checkUnlistedReviews(pass, started);
    await prisma.location.update({
      where: { id: locationId },
      data: {
        lastSyncedAt: new Date(),
        lastSyncError: null,
        // Reaching the end makes it a full sync, however it was asked for. Not when it ran out of
        // calls, as it may have left something to be looked up.
        ...(complete && mayAsk() ? { lastSyncAttemptAt: started } : {}),
      },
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
  return { fetched, created, updated, failed };
}
