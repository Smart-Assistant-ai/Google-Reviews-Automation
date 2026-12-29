import { isDeepStrictEqual } from 'node:util';
import type { Prisma, Reply, ReplyState, Review } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import type { GbpReply } from '../../providers/gbp';

// How a reply on Google and our copy of it are kept in step. Every read of Google goes through here,
// so each case is settled in one place.

const GOOGLE_STATE_TO_LOCAL = {
  PENDING: 'pending_google',
  APPROVED: 'live',
  REJECTED: 'rejected',
} as const;

// The states where our copy follows Google. Anything else is the owner's work in progress.
export const FOLLOWS_GOOGLE: ReplyState[] = ['pending_google', 'live', 'rejected'];
// A reply still waiting for the owner here: being drafted, drafted, or given up on.
export const WAITING_HERE: ReplyState[] = ['drafting', 'draft', 'failed'];

// Google can go on showing the version before a change for a while, most of all while it reviews the
// new one. After this long, whatever it shows is taken as the truth.
export const OLDER_COPY_FOR = 24 * 3_600_000;

// Google may tidy the spacing of a reply, which doesn't make it another reply.
const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();
export const sameText = (a: string | null | undefined, b: string | null | undefined) =>
  tidy(a ?? '') === tidy(b ?? '');

const writtenAt = (reply: GbpReply) => (reply.updateTime ? new Date(reply.updateTime) : null);

// Whether Google is showing a version from before a change we know about.
function isOlderCopy(reply: GbpReply, changedAt: Date | null): boolean {
  const written = writtenAt(reply);
  if (!written || !changedAt) return false;
  return written < changedAt && Date.now() - changedAt.getTime() < OLDER_COPY_FOR;
}

// The reply Google shows on a review. One deleted here can linger there for a while, or be in an
// answer that was already on its way, and counts as gone.
export function replyShown(
  shown: GbpReply | undefined,
  { replyDeletedAt }: Pick<Review, 'replyDeletedAt'>,
  askedAt: Date,
): GbpReply | null {
  if (!shown || (replyDeletedAt && replyDeletedAt > askedAt)) return null;
  return isOlderCopy(shown, replyDeletedAt) ? null : shown;
}

// One reading of Google: a page of its list, or a single review.
export interface Reading {
  // When we asked. Whatever changed here after that is newer than the answer.
  askedAt: Date;
  // Only the list says whether Google approved a reply. A single review's lookup leaves that out.
  hasVerdict: boolean;
}

// What Google decided about a reply, as far as we know.
type Verdict = Pick<Reply, 'googleReplyState' | 'policyViolation'>;

function verdictOn(reply: GbpReply, local: Reply | null, { hasVerdict }: Reading): Verdict {
  if (hasVerdict) {
    // A listed reply with no verdict, or one we don't know, counts as approved.
    const known = reply.reviewReplyState === 'PENDING' || reply.reviewReplyState === 'REJECTED';
    return {
      googleReplyState: known ? reply.reviewReplyState! : 'APPROVED',
      policyViolation: reply.policyViolation ?? null,
    };
  }
  // A reply we already knew keeps what the list last said. Any other is undecided until it says.
  if (local && local.googleText !== null && sameText(reply.comment, local.googleText))
    return { googleReplyState: local.googleReplyState, policyViolation: local.policyViolation };
  return { googleReplyState: null, policyViolation: null };
}

// Google checks every new or changed reply before showing it, so an undecided one is still waiting.
function stateFor({ googleReplyState }: Verdict): ReplyState {
  const state = googleReplyState ?? 'PENDING';
  return GOOGLE_STATE_TO_LOCAL[state as keyof typeof GOOGLE_STATE_TO_LOCAL] ?? 'live';
}

type KnownReview = Pick<Review, 'id' | 'workspaceId'>;

// Google shows a reply on this review. Returns whether that changed anything here.
export async function applyGoogleReply(
  review: KnownReview,
  local: Reply | null,
  reply: GbpReply,
  reading: Reading,
): Promise<boolean> {
  const verdict = verdictOn(reply, local, reading);
  const adopted = { text: reply.comment, state: stateFor(verdict), ...verdict };
  const known = {
    googleText: reply.comment,
    googleUpdatedAt: writtenAt(reply),
    googleListedAt: local?.googleListedAt ?? new Date(),
  };
  if (!local) {
    // Someone may add a reply here at this very moment. Theirs stays, and the next sync compares.
    const { count } = await prisma.reply.createMany({
      data: {
        workspaceId: review.workspaceId,
        reviewId: review.id,
        source: 'google',
        ...adopted,
        ...known,
        postedAt: writtenAt(reply),
      },
      skipDuplicates: true,
    });
    return count > 0;
  }
  if (local.updatedAt > reading.askedAt) return false;
  if (!sameText(reply.comment, local.googleText) && isOlderCopy(reply, local.googleUpdatedAt))
    return false;

  // A posted reply follows Google, so an edit made directly on Google shows here too.
  if (FOLLOWS_GOOGLE.includes(local.state)) {
    const data = { ...(reading.hasVerdict ? adopted : { text: adopted.text }), ...known };
    return write(local, FOLLOWS_GOOGLE, data);
  }
  if (!WAITING_HERE.includes(local.state)) return false;

  // The review was answered somewhere else: on Google itself, or from another copy of ReplyPilot.
  // A reply still waiting here gives way to that answer, so the review leaves the to-do list, when
  // nobody here touched it (an AI draft never edited or posted), or when the answer on Google is
  // newer than the last change here. So does the very same text: our post did reach Google, although
  // we never heard back.
  const untouched = local.source === 'ai' && local.postedAt === null;
  const answeredAfter = reply.updateTime ? new Date(reply.updateTime) > local.updatedAt : false;
  const isOurs = sameText(reply.comment, local.text);
  if (untouched || answeredAfter || isOurs) {
    return write(local, WAITING_HERE, {
      ...adopted,
      ...known,
      source: isOurs ? local.source : 'google',
      error: null,
      postedAt: writtenAt(reply) ?? local.postedAt,
    });
  }
  // A draft the owner changed after that answer is the owner working on a new version, so it stays
  // theirs. What is on Google is noted beside it, so the screen can say so.
  return write(local, WAITING_HERE, {
    ...known,
    ...verdict,
    updatedAt: local.updatedAt,
  });
}

// Saves what Google says about a reply, if that differs from what we have. It lands only if the
// reply hasn't changed since it was read, so what a person does at the same moment is never undone.
// Returns whether anything a person sees changed.
async function write(
  local: Reply,
  states: ReplyState[],
  data: Prisma.ReplyUncheckedUpdateManyInput,
): Promise<boolean> {
  const differs = (Object.keys(data) as (keyof Reply)[]).filter(
    (key) => !isDeepStrictEqual(local[key], data[key as keyof typeof data]),
  );
  if (differs.length === 0) return false;
  const { count } = await prisma.reply.updateMany({
    where: { id: local.id, updatedAt: local.updatedAt, state: { in: states } },
    data,
  });
  const seen: (keyof Reply)[] = ['text', 'state', 'policyViolation'];
  // While a draft waits here, the screen also shows what is on Google.
  if (WAITING_HERE.includes(local.state)) seen.push('googleText');
  return count > 0 && differs.some((key) => seen.includes(key));
}

// What we note about Google's side of a reply when Google has none.
export const NOT_ON_GOOGLE = {
  googleText: null,
  googleUpdatedAt: null,
  googleListedAt: null,
  googleReplyState: null,
  policyViolation: null,
};

// The owner drops their draft and keeps the reply that is on Google. A sync can bring in a newer
// version of that reply at the same moment, and then the newer one is what is on Google to keep.
export async function keepGoogleReply(asLoaded: Reply): Promise<boolean> {
  let local: Reply | null = asLoaded;
  while (local && local.googleText !== null && WAITING_HERE.includes(local.state)) {
    const { id, googleText, googleUpdatedAt, googleReplyState, policyViolation }: Reply = local;
    const { count } = await prisma.reply.updateMany({
      where: {
        id,
        googleText,
        googleUpdatedAt,
        googleReplyState,
        policyViolation,
        state: { in: WAITING_HERE },
      },
      data: {
        text: googleText,
        state: stateFor(local),
        source: 'google',
        error: null,
        postedAt: googleUpdatedAt ?? local.postedAt,
      },
    });
    if (count > 0) return true;
    local = await prisma.reply.findUnique({ where: { id } });
  }
  return false;
}

// A reply on Google that isn't the one the person had on screen as they pressed Post. Posting would
// replace it, so they are asked first. Our own note of what is on Google says nothing here, because a
// sync can write that down while their screen still shows what was there before.
export function unseenReply(
  shown: GbpReply | null,
  posting: Pick<Reply, 'text' | 'googleUpdatedAt'>,
  seen: string | undefined,
): GbpReply | null {
  // Already on Google word for word, so nothing would be lost.
  if (!shown || sameText(shown.comment, posting.text)) return null;
  if (sameText(shown.comment, seen)) return null;
  return isOlderCopy(shown, posting.googleUpdatedAt) ? null : shown;
}

// What we note about a reply on Google beside the owner's own draft.
export const notedFrom = (reply: GbpReply) => ({
  googleText: reply.comment,
  googleUpdatedAt: writtenAt(reply),
  googleListedAt: new Date(),
  // What Google decided was about the reply before this one.
  googleReplyState: null,
  policyViolation: null,
});

// Google can take a while to list a reply we just posted, so one it has never shown us is given this
// long before its absence means anything.
const FIRST_LISTED_WITHIN = 24 * 3_600_000;

// Google shows no reply on this review. If ours was there before, it was deleted on Google, so it
// goes here too and the review needs an answer again. `confirmGone` asks Google about this one
// review, because its list is known to leave things out now and then. Returns what that changed here:
// our reply went, or only the note about the one on Google did, or nothing.
export async function applyMissingReply(
  local: Reply | null,
  askedAt: Date,
  confirmGone: () => Promise<boolean>,
): Promise<'reply' | 'note' | null> {
  if (!local || local.updatedAt > askedAt) return null;
  const wasThere =
    local.state === 'live' ||
    (local.state === 'pending_google' &&
      (local.googleListedAt !== null ||
        (local.postedAt !== null && Date.now() - local.postedAt.getTime() > FIRST_LISTED_WITHIN)));
  // The owner's own draft stays when the reply it was going to replace is gone.
  const replaces = WAITING_HERE.includes(local.state) && local.googleText !== null;
  if (!(wasThere || replaces) || !(await confirmGone())) return null;
  if (replaces) {
    const forgotten = await write(local, WAITING_HERE, {
      ...NOT_ON_GOOGLE,
      postedAt: null,
      updatedAt: local.updatedAt,
    });
    return forgotten ? 'note' : null;
  }
  const { count } = await prisma.reply.deleteMany({
    where: { id: local.id, updatedAt: local.updatedAt, state: { in: ['live', 'pending_google'] } },
  });
  return count > 0 ? 'reply' : null;
}
