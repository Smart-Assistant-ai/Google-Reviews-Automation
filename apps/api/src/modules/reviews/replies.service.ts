import { APP_NAME, GOOGLE_REPLY_MAX_BYTES, byteLength } from '@replypilot/shared';
import type { Reply, ReplyState } from '@prisma/client';
import { env } from '../../config';
import { recordAudit } from '../../lib/audit';
import { HttpError, OUTSIDE_SERVICE_FAILED } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import { replyEdits } from '../../providers/gbp/limits';
import {
  getContext,
  markNeedsReconnect,
  needsReconnect,
  usesFakeData,
} from '../google/connection.service';
import { keepGoogleReply, notedFrom, replyShown, unseenReply } from '../google/reply-sync';
import { reviewResourceName } from '../google/sync.service';
import type { MemberContext } from '../workspaces/access';
import { draftForReview } from './draft.service';
import { loadReview } from './reviews.service';

function validateText(text: string): void {
  if (!text.trim()) throw new HttpError(400, 'Reply cannot be empty', 'empty_reply');
  if (byteLength(text) > GOOGLE_REPLY_MAX_BYTES) {
    throw new HttpError(
      400,
      `Reply is over Google's ${GOOGLE_REPLY_MAX_BYTES}-byte limit`,
      'reply_too_long',
    );
  }
}

const inProgress = () =>
  new HttpError(409, 'This reply is being posted right now', 'reply_in_progress');

// Said in place of Google's own wording, such as "Request had invalid authentication credentials",
// which tells the owner nothing about what to do.
const reconnectFirst = () =>
  new HttpError(
    409,
    `Google no longer lets ${APP_NAME} use the Google account connected to this location, so nothing was sent. Reconnect it in Settings → Google & locations, then try again.`,
    'google_reconnect_needed',
  );

const isAuthFailure = (err: unknown) => (err as { statusCode?: number }).statusCode === 401;

// Said in place of Google's "Requested entity was not found", which tells the owner nothing.
const reviewGone = () =>
  new HttpError(
    409,
    "This review is no longer on Google, so it can't be answered. The reviewer may have deleted or changed it.",
    'review_removed',
  );

const isNotFound = (err: unknown) => (err as { statusCode?: number }).statusCode === 404;

const ANSWERED_ON_GOOGLE = 'answered_on_google';
const answeredOnGoogle = () =>
  new HttpError(
    409,
    'This review already has a reply on Google that was not made here. Have a look at it before you replace it. Your text is saved.',
    ANSWERED_ON_GOOGLE,
  );

const NOT_ANSWERING = 'google_not_answering';
const notAnswering = () =>
  new HttpError(
    OUTSIDE_SERVICE_FAILED,
    "Google isn't answering right now, so nothing was posted. Your reply is saved here. Please try again in a moment.",
    NOT_ANSWERING,
  );

// Google didn't get to answer: no connection, too slow, too busy, or a fault of its own. Trying again
// can work, which a refusal never does.
function gaveNoAnswer(err: unknown): boolean {
  const status = (err as { statusCode?: number }).statusCode;
  return status === undefined || status === 408 || status === 429 || status >= 500;
}

// The settled states a post can start from. Posting and drafting belong to work still running.
const POSTABLE: ReplyState[] = ['draft', 'failed', 'rejected', 'live', 'pending_google'];

// Where a reply goes when a post stopped before anything reached Google.
// Sent unchanged, it goes back to the state it had, such as live. A new or edited one stays a draft,
// so the edit is kept. So does one whose earlier state was another request's unfinished post, which
// would otherwise be left posting with nobody to finish it.
export function stateAfterRefusal(
  before: Pick<Reply, 'state' | 'text'> | null,
  sentText: string,
): ReplyState {
  return before && before.text === sentText && POSTABLE.includes(before.state)
    ? before.state
    : 'draft';
}

// A reply that ever reached Google may still be there even when our copy is now a draft, for
// example an edit Google refused, so deleting it has to go through Google too.
const mayBeOnGoogle = (reply: Pick<Reply, 'state' | 'postedAt' | 'googleText'>) =>
  ['pending_google', 'live', 'rejected'].includes(reply.state) ||
  reply.postedAt !== null ||
  reply.googleText !== null;

// Only production talks to the real Google by default, so nobody posts publicly while testing.
// An account Google already refused isn't tried again until it's reconnected.
function assertRealActionAllowed(connection: {
  provider: 'mock' | 'live';
  dataSource: 'google' | 'sample';
  status: 'healthy' | 'needs_reconnect';
}): void {
  if (!usesFakeData(connection) && !env.GOOGLE_POSTING_ENABLED) {
    throw new HttpError(
      403,
      'Posting to real Google is switched off in this environment',
      'real_posting_disabled',
    );
  }
  if (needsReconnect(connection)) throw reconnectFirst();
}

export async function saveDraft(
  member: MemberContext,
  reviewId: string,
  text: string,
  ip?: string,
): Promise<void> {
  const review = await loadReview(member, reviewId);
  const values = { text, source: 'human' as const, state: 'draft' as const, error: null };
  if (review.reply) {
    const saved = await prisma.reply.updateMany({
      where: { id: review.reply.id, state: { not: 'posting' } },
      data: values,
    });
    if (saved.count === 0) throw inProgress();
  } else {
    await prisma.reply.create({ data: { workspaceId: member.workspaceId, reviewId, ...values } });
  }
  await recordAudit({
    action: 'reply.edited',
    workspaceId: member.workspaceId,
    locationId: review.locationId,
    actorUserId: member.userId,
    targetType: 'review',
    targetId: reviewId,
    ip,
  });
}

// Drops the draft here in favour of the reply that is already on Google.
export async function discardDraft(
  member: MemberContext,
  reviewId: string,
  ip?: string,
): Promise<void> {
  const review = await loadReview(member, reviewId);
  if (review.reply?.state === 'posting') throw inProgress();
  // Nothing on Google to go back to, say because it was deleted there a moment ago.
  if (!review.reply || !(await keepGoogleReply(review.reply)))
    throw new HttpError(409, 'There is no reply on Google to keep any more', 'nothing_on_google');
  await recordAudit({
    action: 'reply.edited',
    workspaceId: member.workspaceId,
    locationId: review.locationId,
    actorUserId: member.userId,
    targetType: 'review',
    targetId: reviewId,
    ip,
  });
}

export async function regenerate(
  member: MemberContext,
  reviewId: string,
  instructions: string | undefined,
  ip?: string,
): Promise<void> {
  const review = await loadReview(member, reviewId);
  if (review.removedOnGoogleAt) throw reviewGone();
  if (review.reply?.state === 'posting') throw inProgress();
  if (review.reply)
    await prisma.reply.update({ where: { id: review.reply.id }, data: { state: 'drafting' } });
  else
    await prisma.reply.create({
      data: { workspaceId: member.workspaceId, reviewId, source: 'ai', state: 'drafting' },
    });
  await recordAudit({
    action: 'reply.regenerated',
    workspaceId: member.workspaceId,
    locationId: review.locationId,
    actorUserId: member.userId,
    targetType: 'review',
    targetId: reviewId,
    meta: { instructions },
    ip,
  });
  await draftForReview(reviewId, { instructions });
}

// `replace` is the person saying they have seen the reply already on Google and want this one instead.
export async function postReply(
  member: MemberContext,
  reviewId: string,
  { text, replace = false }: { text?: string; replace?: boolean },
  ip?: string,
): Promise<void> {
  const review = await loadReview(member, reviewId);
  if (review.removedOnGoogleAt) throw reviewGone();
  const { location } = review;
  // The reply as it was before this attempt, to put back if Google refuses the account.
  const before = review.reply;
  assertRealActionAllowed(location.connection);

  if (text !== undefined) {
    validateText(text);
    if (review.reply) {
      const edited = review.reply.text !== text;
      const saved = await prisma.reply.updateMany({
        where: { id: review.reply.id, state: { not: 'posting' } },
        data: { text, ...(edited ? { source: 'human' as const } : {}), state: 'draft' },
      });
      if (saved.count === 0) throw inProgress();
    } else {
      await prisma.reply.create({
        data: { workspaceId: member.workspaceId, reviewId, text, source: 'human', state: 'draft' },
      });
    }
  }

  const reply = await prisma.reply.findUnique({ where: { reviewId } });
  if (!reply) throw new HttpError(400, 'There is nothing to post yet', 'empty_reply');
  validateText(reply.text);

  if (!replyEdits.tryTake(location.id)) {
    throw new HttpError(
      429,
      'Google allows 10 reply changes a minute for each location. Please try again shortly.',
      'reply_rate_limited',
    );
  }

  // One atomic update decides who posts, so a double click can't post twice.
  const claimed = await prisma.reply.updateMany({
    where: { id: reply.id, state: { in: POSTABLE } },
    data: { state: 'posting' },
  });
  if (claimed.count === 0) throw inProgress();

  const sentAt = new Date();
  try {
    const { provider, ctx } = await getContext(location.connectionId);
    const reviewName = reviewResourceName(location, review.googleReviewId);
    // Someone may have answered on Google since we last looked, and a post would silently replace
    // that. So nothing is sent until Google has said what is there.
    const askedAt = new Date();
    const single = replace
      ? null
      : await provider.getReview(ctx, reviewName).catch((err: unknown) => {
          throw gaveNoAnswer(err) ? notAnswering() : err;
        });
    const unseen = unseenReply(replyShown(single?.reviewReply, review, askedAt), reply);
    if (unseen) {
      await prisma.reply.update({
        where: { id: reply.id },
        data: { ...notedFrom(unseen), state: 'draft', error: null },
      });
      throw answeredOnGoogle();
    }
    const result = await provider.updateReply(ctx, reviewName, reply.text);
    await prisma.reply.update({
      where: { id: reply.id },
      data: {
        state: 'pending_google',
        googleReplyState: result?.reviewReplyState ?? 'PENDING',
        postedAt: new Date(),
        postedById: member.userId,
        error: null,
        policyViolation: null,
        lastCheckedAt: null,
        googleText: result?.comment ?? reply.text,
        googleUpdatedAt: result?.updateTime ? new Date(result.updateTime) : sentAt,
        googleListedAt: null,
      },
    });
    await recordAudit({
      action: 'reply.posted',
      workspaceId: member.workspaceId,
      locationId: location.id,
      actorUserId: member.userId,
      targetType: 'review',
      targetId: reviewId,
      // The location, not the reviewer: review content is purged after 30 days, the log is not.
      meta: { title: location.title },
      ip,
    });
  } catch (err) {
    // Nothing was sent, and the reply is already back with the owner.
    if ((err as HttpError).code === ANSWERED_ON_GOOGLE) throw err;
    const unanswered = (err as HttpError).code === NOT_ANSWERING;
    if (unanswered || isAuthFailure(err)) {
      await prisma.reply.update({
        where: { id: reply.id },
        data: { state: stateAfterRefusal(before, reply.text) },
      });
      if (unanswered) throw err;
      await markNeedsReconnect(location.connectionId);
      throw reconnectFirst();
    }
    // Google has no such review any more. It leaves the inbox now, rather than at the next sync.
    // The reply is kept as a draft, even one that was live, since a reply goes with its review. If
    // Google lists the review again with a reply, the next sync brings that back.
    if (isNotFound(err)) {
      await prisma.$transaction([
        prisma.review.update({ where: { id: reviewId }, data: { removedOnGoogleAt: new Date() } }),
        prisma.reply.update({ where: { id: reply.id }, data: { state: 'draft', error: null } }),
      ]);
      throw reviewGone();
    }
    const message = (err as Error).message;
    await prisma.reply.update({
      where: { id: reply.id },
      data: { state: 'failed', error: message },
    });
    throw new HttpError(
      OUTSIDE_SERVICE_FAILED,
      `Google refused the reply: ${message}`,
      'google_refused',
    );
  }
}

export async function deleteReply(
  member: MemberContext,
  reviewId: string,
  ip?: string,
): Promise<void> {
  const review = await loadReview(member, reviewId);
  const { reply, location } = review;
  // Already gone, say by a second click on Delete, is what was asked for.
  if (!reply) return;
  if (reply.state === 'posting') throw inProgress();
  const goesToGoogle = mayBeOnGoogle(reply);
  const askedAt = new Date();
  if (goesToGoogle) {
    assertRealActionAllowed(location.connection);
    if (!replyEdits.tryTake(location.id)) {
      throw new HttpError(
        429,
        'Google allows 10 reply changes a minute for each location. Please try again shortly.',
        'reply_rate_limited',
      );
    }
    try {
      const { provider, ctx } = await getContext(location.connectionId);
      await provider.deleteReply(ctx, reviewResourceName(location, review.googleReviewId));
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      if (isAuthFailure(err)) {
        await markNeedsReconnect(location.connectionId);
        throw reconnectFirst();
      }
      // Already gone from Google is what we wanted. Anything else keeps our copy and says so.
      if (status !== 404) {
        throw new HttpError(
          OUTSIDE_SERVICE_FAILED,
          `Google refused the request: ${(err as Error).message}`,
          'google_refused',
        );
      }
    }
  }
  // A request that got here at the same time may have deleted it first. Only one of them logs it.
  // The delete and its log entry land together, so if the log fails the reply stays for a retry.
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.reply.deleteMany({ where: { id: reply.id } });
    if (count === 0) return;
    if (goesToGoogle)
      await tx.review.update({ where: { id: reviewId }, data: { replyDeletedAt: askedAt } });
    await recordAudit(
      {
        action: 'reply.deleted',
        workspaceId: member.workspaceId,
        locationId: location.id,
        actorUserId: member.userId,
        targetType: 'review',
        targetId: reviewId,
        meta: { title: location.title },
        ip,
      },
      tx,
    );
  });
}
