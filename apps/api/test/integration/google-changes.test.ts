import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../src/app';
import { env } from '../../src/config';
import { prisma } from '../../src/lib/prisma';
import { getContext } from '../../src/modules/google/connection.service';
import { keepGoogleReply } from '../../src/modules/google/reply-sync';
import { syncLocation, syncReview } from '../../src/modules/google/sync.service';
import { GoogleApiError } from '../../src/providers/gbp';
import { googleCalls } from '../../src/providers/gbp/limits';
import { mockGbp, mockGbpProvider } from '../../src/providers/gbp/mock';
import { signup, testApp, type TestUser } from '../helpers/app';
import { resetDb } from '../helpers/db';
import { connectGoogle, googleStatus, verifyEmail } from '../helpers/google';

// What happens here when reviews and replies change on Google itself, not through the app.
let app: FastifyInstance;
const moderationSeconds = env.MOCK_MODERATION_SECONDS;

beforeAll(async () => {
  app = await testApp();
});
afterAll(() => app.close());
beforeEach(async () => {
  await resetDb();
  mockGbp.reset();
  env.MOCK_MODERATION_SECONDS = moderationSeconds;
});

const req = (
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  user: TestUser,
  path: string,
  payload?: object,
) =>
  app.inject({
    method,
    url: `/api/v1/workspaces/${user.workspaceId}${path}`,
    headers: user.headers,
    payload,
  });

// A connected business and one of its recent reviews with no answer yet, holding an AI draft.
async function setup() {
  const user = await signup(app);
  await verifyEmail(app, user);
  const email = `${user.id}@sample.test`;
  await connectGoogle(app, user, { email });
  const { locations } = await googleStatus(app, user);
  const location = await prisma.location.findUniqueOrThrow({ where: { id: locations[0]!.id } });
  const review = await prisma.review.findFirstOrThrow({
    where: { workspaceId: user.workspaceId, reply: { is: { state: 'drafting' } } },
    orderBy: { createTime: 'desc' },
  });
  await prisma.reply.update({
    where: { reviewId: review.id },
    data: { state: 'draft', text: 'An AI draft', source: 'ai' },
  });
  const name = `${location.googleAccountName}/${location.googleLocationName}/reviews/${review.googleReviewId}`;
  const sync = () => syncLocation(location.id);
  const reply = () => prisma.reply.findUnique({ where: { reviewId: review.id } });
  // `seen` is the reply on screen as they press Post. Left out, their screen is up to date.
  const post = async (text: string, seen?: string) => {
    const now = await reply();
    return req('POST', user, `/reviews/${review.id}/reply/post`, {
      text,
      seen: seen ?? now?.text,
    });
  };
  const freeze = () => mockGbp.freezeList(location.googleAccountName, location.googleLocationName);
  return { user, email, location, review, name, sync, reply, post, freeze };
}

describe('a reply deleted on Google', () => {
  it('goes away here and puts the review back on the to-do list', async () => {
    const { user, review, name, sync, reply, post } = await setup();
    await post('Thanks');
    await sync();
    expect((await reply())?.state).toBe('live');
    mockGbp.clearReply(name);
    await sync();
    expect(await reply()).toMatchObject({ text: '', state: 'drafting' });
    const todo = (await req('GET', user, '/reviews?tab=todo')).json();
    expect(todo.reviews.map((r: { id: string }) => r.id)).toContain(review.id);
  });

  it('goes away here even if Google was still reviewing it', async () => {
    env.MOCK_MODERATION_SECONDS = 600;
    const { name, sync, reply, post } = await setup();
    await post('Thanks');
    await sync();
    expect((await reply())?.state).toBe('pending_google');
    mockGbp.clearReply(name);
    await sync();
    expect((await reply())?.state).toBe('drafting');
  });

  it('stays here while Google has never listed it, as it may still be on its way', async () => {
    const { name, sync, reply, post } = await setup();
    await post('Thanks');
    mockGbp.clearReply(name);
    await sync();
    expect(await reply()).toMatchObject({ text: 'Thanks', state: 'pending_google' });
  });

  it('is not believed to be gone when only the list leaves it out', async () => {
    const { sync, reply, post, freeze } = await setup();
    freeze();
    await post('Thanks');
    mockGbp.unfreezeLists();
    await sync();
    expect((await reply())?.state).toBe('live');
    mockGbp.hideRepliesInList(true);
    await sync();
    expect(await reply()).toMatchObject({ text: 'Thanks', state: 'live' });
  });
});

describe('Google showing an older copy for a while', () => {
  it('does not undo an edit just made here', async () => {
    const { sync, reply, post, freeze } = await setup();
    await post('First');
    await sync();
    freeze();
    await post('Second');
    await sync();
    expect((await reply())?.text).toBe('Second');
    mockGbp.unfreezeLists();
    await sync();
    expect(await reply()).toMatchObject({ text: 'Second', state: 'live' });
  });

  it('does not bring back a reply just deleted here', async () => {
    const { user, review, sync, reply, post, freeze } = await setup();
    await post('First');
    await sync();
    freeze();
    expect((await req('DELETE', user, `/reviews/${review.id}/reply`)).statusCode).toBe(200);
    await sync();
    expect((await reply())?.state).toBe('drafting');
    expect((await reply())?.text).toBe('');
  });

  it('still takes a new reply made on Google after the one here was deleted', async () => {
    const { user, review, name, sync, reply, post } = await setup();
    await post('First');
    await sync();
    await req('DELETE', user, `/reviews/${review.id}/reply`);
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    await sync();
    expect(await reply()).toMatchObject({ text: 'Answered on Google', state: 'live' });
  });

  it('is taken as the truth after a day, so the two can never stay apart', async () => {
    const { review, sync, reply, post, freeze } = await setup();
    await post('First');
    await sync();
    freeze();
    await post('Second');
    const dayAgo = new Date(Date.now() - 25 * 3_600_000);
    await prisma.reply.update({
      where: { reviewId: review.id },
      data: { googleUpdatedAt: dayAgo, updatedAt: dayAgo },
    });
    await sync();
    expect(await reply()).toMatchObject({ text: 'First', state: 'live' });
  });
});

describe('a post that reached Google although we never heard back', () => {
  it('counts as live once Google lists it, and stays the owner’s own', async () => {
    const { review, name, sync, reply } = await setup();
    mockGbp.replyOnGoogle(name, 'Thank you!');
    await prisma.reply.update({
      where: { reviewId: review.id },
      data: { text: 'Thank you!', source: 'human', state: 'failed', error: 'fetch failed' },
    });
    await sync();
    expect(await reply()).toMatchObject({ state: 'live', error: null, source: 'human' });
  });
});

describe('a draft the owner is writing over a reply that is on Google', () => {
  const draft = (reviewId: string, text: string) =>
    prisma.reply.update({
      where: { reviewId },
      data: { text, source: 'human', state: 'draft' },
    });

  it('stays, and notes what is on Google', async () => {
    const { review, name, sync, reply } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    const before = await draft(review.id, 'My own words');
    await sync();
    expect(await reply()).toMatchObject({
      text: 'My own words',
      state: 'draft',
      googleText: 'Answered on Google',
      googleReplyState: 'APPROVED',
      // The owner didn't change it now, so it doesn't look as if they had.
      updatedAt: before.updatedAt,
    });
  });

  it('gives way when the reply on Google is then edited there', async () => {
    const { review, name, sync, reply } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    await draft(review.id, 'My own words');
    await sync();
    mockGbp.editReplyOnGoogle(name, 'Answered better on Google');
    await sync();
    expect(await reply()).toMatchObject({ text: 'Answered better on Google', state: 'live' });
  });

  it('stays when that reply is deleted on Google, and forgets it', async () => {
    const { review, name, sync, reply } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    await draft(review.id, 'My own words');
    await sync();
    mockGbp.clearReply(name);
    await sync();
    expect(await reply()).toMatchObject({
      text: 'My own words',
      state: 'draft',
      googleText: null,
      googleReplyState: null,
    });
  });
});

describe('a single review’s lookup, which leaves out whether Google approved the reply', () => {
  it('does not turn a noted reply that is still being checked into an approved one', async () => {
    env.MOCK_MODERATION_SECONDS = 600;
    const { user, review, sync, reply, post } = await setup();
    await post('Thanks');
    await sync();
    await req('PUT', user, `/reviews/${review.id}/reply`, { text: 'My own words' });
    await syncReview(review.id);
    expect(await reply()).toMatchObject({ googleText: 'Thanks', googleReplyState: 'PENDING' });
    const kept = await req('POST', user, `/reviews/${review.id}/reply/keep-google`);
    expect(kept.json()).toMatchObject({ status: 'pending', reply: { text: 'Thanks' } });
  });

  it('forgets the verdict on a noted reply once its words change', async () => {
    const { review, name, reply } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    await prisma.reply.update({
      where: { reviewId: review.id },
      data: {
        text: 'My own words',
        source: 'human',
        state: 'draft',
        googleText: 'Turned down before',
        googleReplyState: 'REJECTED',
        policyViolation: 'OFF_TOPIC',
      },
    });
    await syncReview(review.id);
    expect(await reply()).toMatchObject({
      text: 'My own words',
      googleText: 'Answered on Google',
      googleReplyState: null,
      policyViolation: null,
    });
  });

  it('takes in a reply made on Google as one waiting for approval, until the list says', async () => {
    const { review, name, sync, reply } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    await syncReview(review.id);
    expect(await reply()).toMatchObject({ text: 'Answered on Google', state: 'pending_google' });
    await sync();
    expect((await reply())?.state).toBe('live');
  });
});

describe('a review Google leaves out of its list', () => {
  it('is looked up on its own, and its reply still waits for the verdict', async () => {
    env.MOCK_MODERATION_SECONDS = 600;
    const { name, sync, reply, post } = await setup();
    await post('Thanks');
    mockGbp.leaveOutOfList(name);
    await sync();
    expect(await reply()).toMatchObject({ text: 'Thanks', state: 'pending_google' });
  });

  it('still brings in an edit of its reply', async () => {
    const { name, sync, reply, post } = await setup();
    await post('Thanks');
    await sync();
    mockGbp.leaveOutOfList(name);
    mockGbp.editReplyOnGoogle(name, 'Edited on Google');
    await sync();
    expect(await reply()).toMatchObject({ text: 'Edited on Google', state: 'live' });
  });
});

describe('how much one sync asks Google', () => {
  it('stays within its limit when reviews and their replies are both missing', async () => {
    const { user, location, sync } = await setup();
    const names = Array.from(
      { length: 40 },
      () =>
        mockGbp.simulateNewReview(location.googleAccountName, location.googleLocationName, {
          stars: 5,
          text: 'Good',
        }).name,
    );
    await sync();
    // Each needs two lookups: one for the review, and one to be sure its reply is gone.
    const listed = names.map((name) => name.split('/reviews/')[1]!);
    await prisma.reply.updateMany({
      where: { workspaceId: user.workspaceId, review: { googleReviewId: { in: listed } } },
      data: { state: 'live', text: 'Thanks', googleText: 'Thanks', googleListedAt: new Date() },
    });
    mockGbp.leaveOutOfList(...names);
    const lookups = vi.spyOn(mockGbpProvider, 'getReview');
    await sync();
    expect(lookups.mock.calls.length).toBeLessThanOrEqual(50);
    lookups.mockRestore();
  });
});

describe('a customer changing their review', () => {
  const saved = (id: string) => prisma.review.findUniqueOrThrow({ where: { id } });

  it('shows the new words, and an AI draft nobody touched is written again', async () => {
    const { review, name, sync, reply } = await setup();
    mockGbp.editReviewOnGoogle(name, { stars: 1, text: 'I changed my mind. Terrible service.' });
    await sync();
    expect(await saved(review.id)).toMatchObject({
      starRating: 1,
      comment: 'I changed my mind. Terrible service.',
      sentiment: 'negative',
    });
    expect((await saved(review.id)).editedAt).not.toBeNull();
    expect((await reply())?.state).toBe('drafting');
  });

  it('keeps a draft the owner wrote, and a reply that is live', async () => {
    const { user, review, name, sync, reply, post } = await setup();
    await prisma.reply.update({
      where: { reviewId: review.id },
      data: { text: 'My own words', source: 'human' },
    });
    mockGbp.editReviewOnGoogle(name, { stars: 2, text: 'Changed once.' });
    await sync();
    expect(await reply()).toMatchObject({ text: 'My own words', state: 'draft' });
    await post('My own words');
    await sync();
    const shown = async () => (await req('GET', user, `/reviews/${review.id}`)).json();
    expect((await shown()).changedAfterReply).toBe(false);
    mockGbp.editReviewOnGoogle(name, { stars: 1, text: 'Changed twice.' });
    await sync();
    expect(await reply()).toMatchObject({ text: 'My own words', state: 'live' });
    // Says so until the owner answers again.
    expect((await shown()).changedAfterReply).toBe(true);
    await post('Better words');
    expect((await shown()).changedAfterReply).toBe(false);
  });

  it('is not undone by a list that still shows the old words', async () => {
    const { review, name, sync, freeze } = await setup();
    freeze();
    mockGbp.editReviewOnGoogle(name, { stars: 1, text: 'I changed my mind.' });
    await syncReview(review.id);
    expect((await saved(review.id)).comment).toBe('I changed my mind.');
    const { editedAt } = await saved(review.id);
    await sync();
    expect(await saved(review.id)).toMatchObject({
      starRating: 1,
      comment: 'I changed my mind.',
      editedAt,
    });
  });

  it('is not undone by a sync that was already under way with the old words', async () => {
    const { location, review, name, sync, freeze } = await setup();
    // Google lists this one first, and its missing reply is looked up while the sync runs.
    const first = mockGbp.simulateNewReview(
      location.googleAccountName,
      location.googleLocationName,
      { stars: 5, text: 'Good' },
    );
    await sync();
    await prisma.reply.updateMany({
      where: { review: { googleReviewId: first.name.split('/reviews/')[1]! } },
      data: { state: 'live', text: 'Thanks', googleText: 'Thanks', googleListedAt: new Date() },
    });
    mockGbp.editReviewOnGoogle(name, { stars: 2, text: 'Second thoughts' });
    freeze();
    await new Promise((resolve) => setTimeout(resolve, 5));
    mockGbp.editReviewOnGoogle(name, { stars: 1, text: 'Third thoughts' });
    // Somebody opens the review at that very moment, which saves the newest words.
    const read = mockGbpProvider.getReview.bind(mockGbpProvider);
    const lookups = vi.spyOn(mockGbpProvider, 'getReview');
    lookups.mockImplementationOnce(async (ctx, wanted) => {
      await syncReview(review.id);
      return read(ctx, wanted);
    });
    await sync();
    lookups.mockRestore();
    const saved = await prisma.review.findUniqueOrThrow({ where: { id: review.id } });
    expect(saved).toMatchObject({ comment: 'Third thoughts', starRating: 1 });
  });

  it('is not what happened when Google only adds a translation', async () => {
    const { review, sync, reply } = await setup();
    // Our copy is from before Google added one. The time of the last change is the same.
    await prisma.review.update({ where: { id: review.id }, data: { comment: 'Sin traducir' } });
    await sync();
    expect((await saved(review.id)).comment).toBe(review.comment);
    expect((await saved(review.id)).editedAt).toBeNull();
    expect((await reply())?.state).toBe('draft');
  });
});

describe('what a sync reports', () => {
  it('nothing when nothing changed on Google', async () => {
    const { sync, post } = await setup();
    await post('Thanks');
    await sync();
    expect(await sync()).toMatchObject({ created: 0, updated: 0, failed: false });
  });

  it('counts replies added, edited and deleted on Google', async () => {
    const { name, sync } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    expect((await sync()).updated).toBe(1);
    mockGbp.editReplyOnGoogle(name, 'Answered better');
    expect((await sync()).updated).toBe(1);
    mockGbp.clearReply(name);
    expect((await sync()).updated).toBe(1);
  });

  it('counts a reply deleted on Google while a draft waits here, as the notice about it goes', async () => {
    const { user, review, name, sync, post } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    expect((await post('My own words')).statusCode).toBe(409);
    const shown = async () => (await req('GET', user, `/reviews/${review.id}`)).json().reply;
    expect((await shown()).onGoogle.text).toBe('Answered on Google');
    mockGbp.clearReply(name);
    expect(await sync()).toMatchObject({ updated: 1 });
    expect(await shown()).toMatchObject({ text: 'My own words', state: 'draft', onGoogle: null });
  });

  it('counts a review edited or deleted by its customer', async () => {
    const { name, sync } = await setup();
    mockGbp.editReviewOnGoogle(name, { text: 'New words' });
    expect((await sync()).updated).toBe(1);
    mockGbp.removeReview(name);
    expect((await sync()).updated).toBe(1);
  });

  it('leaves alone what did not change, so a big location stays quick', async () => {
    const { location, sync } = await setup();
    await sync();
    // Swapped by hand and put back, because a Vitest spy on a Prisma model breaks it for later tests.
    const update = prisma.review.update;
    let written = 0;
    prisma.review.update = ((args: Parameters<typeof update>[0]) => {
      written += 1;
      return update(args);
    }) as never;
    try {
      expect((await sync()).fetched).toBeGreaterThan(5);
    } finally {
      prisma.review.update = update;
    }
    expect(written).toBe(0);
    const oldest = await prisma.review.findFirstOrThrow({
      where: { locationId: location.id },
      orderBy: { lastFetchedAt: 'asc' },
    });
    // Still noted as seen, or its content would be cleared after 30 days.
    expect(Date.now() - oldest.lastFetchedAt.getTime()).toBeLessThan(5_000);
  });
});

describe('a quick look at the latest reviews', () => {
  // Enough reviews that Google needs three pages for them.
  async function bigLocation() {
    const made = await setup();
    const { googleAccountName, googleLocationName, id } = made.location;
    for (let i = 0; i < 110; i += 1)
      mockGbp.simulateNewReview(googleAccountName, googleLocationName, { stars: 5, text: 'Good' });
    await syncLocation(id);
    const hourAgo = new Date(Date.now() - 3_600_000);
    await prisma.location.update({ where: { id }, data: { lastSyncAttemptAt: hourAgo } });
    const newest = await prisma.review.findFirstOrThrow({
      where: { locationId: id },
      orderBy: { createTime: 'desc' },
    });
    const googleName = (googleReviewId: string) =>
      `${googleAccountName}/${googleLocationName}/reviews/${googleReviewId}`;
    return { ...made, hourAgo, newest: { ...newest, name: googleName(newest.googleReviewId) } };
  }
  const saved = (id: string) => prisma.location.findUniqueOrThrow({ where: { id } });

  it('reads only the pages asked for, and does not put off the next full sync', async () => {
    const { location, newest, hourAgo } = await bigLocation();
    mockGbp.replyOnGoogle(newest.name, 'Answered on Google');
    const result = await syncLocation(location.id, { pages: 1 });
    expect(result).toMatchObject({ fetched: 50, updated: 1 });
    expect((await saved(location.id)).lastSyncAttemptAt).toEqual(hourAgo);
    expect((await saved(location.id)).lastCheckedAt!.getTime()).toBeGreaterThan(hourAgo.getTime());
  });

  it('never takes a review it did not get to for one that is gone', async () => {
    const { location } = await bigLocation();
    await syncLocation(location.id, { pages: 1 });
    expect(
      await prisma.review.count({
        where: { locationId: location.id, removedOnGoogleAt: { not: null } },
      }),
    ).toBe(0);
  });

  it('counts as a full sync when it reached the end', async () => {
    const { location } = await setup();
    await prisma.location.update({
      where: { id: location.id },
      data: { lastSyncAttemptAt: new Date(0) },
    });
    await syncLocation(location.id, { pages: 2 });
    expect((await saved(location.id)).lastSyncAttemptAt!.getTime()).toBeGreaterThan(0);
  });
});

describe('posting to a review that was answered on Google meanwhile', () => {
  const onGoogle = async (name: string, location: { connectionId: string }) => {
    const { provider, ctx } = await getContext(location.connectionId);
    return (await provider.getReview(ctx, name)).reviewReply?.comment;
  };

  it('stops, keeps what the owner typed, and shows the reply that is there', async () => {
    const { location, name, reply, post } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    const res = await post('My own words');
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('answered_on_google');
    expect(await reply()).toMatchObject({
      text: 'My own words',
      state: 'draft',
      googleText: 'Answered on Google',
    });
    expect(await onGoogle(name, location)).toBe('Answered on Google');
  });

  it('replaces it once the owner has it in front of them', async () => {
    const { location, name, reply, post } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    await post('My own words');
    const res = await post('My own words', 'Answered on Google');
    expect(res.statusCode).toBe(200);
    expect(await reply()).toMatchObject({ text: 'My own words', state: 'pending_google' });
    expect(await onGoogle(name, location)).toBe('My own words');
  });

  it('goes back to the reply on Google when the owner keeps that one', async () => {
    const { user, review, name, post } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    await post('My own words');
    const waiting = (await req('GET', user, `/reviews/${review.id}`)).json();
    expect(waiting).toMatchObject({
      status: 'draft',
      reply: { text: 'My own words', onGoogle: { text: 'Answered on Google' } },
    });
    const kept = await req('POST', user, `/reviews/${review.id}/reply/keep-google`);
    expect(kept.statusCode).toBe(200);
    // Whether Google approved it comes with the next list.
    expect(kept.json()).toMatchObject({
      status: 'pending',
      reply: { text: 'Answered on Google', onGoogle: null },
    });
    // Nothing left to go back to.
    const again = await req('POST', user, `/reviews/${review.id}/reply/keep-google`);
    expect(again.json().error.code).toBe('nothing_on_google');
  });

  it('stops as well when a reply made here was then changed on Google', async () => {
    const { name, sync, post } = await setup();
    await post('First');
    await sync();
    mockGbp.editReplyOnGoogle(name, 'Changed on Google');
    expect((await post('Second', 'First')).json().error.code).toBe('answered_on_google');
  });

  it('stops when a sync knows of that change but the person’s screen does not', async () => {
    const { location, name, sync, post } = await setup();
    await post('First');
    await sync();
    mockGbp.editReplyOnGoogle(name, 'Changed on Google');
    await sync();
    expect((await post('Second', 'First')).json().error.code).toBe('answered_on_google');
    expect(await onGoogle(name, location)).toBe('Changed on Google');
  });

  it('stops when a sync noted that reply beside a draft the person still has open', async () => {
    const { review, location, name, sync, post } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    await prisma.reply.update({
      where: { reviewId: review.id },
      data: { text: 'My draft', source: 'human', state: 'draft' },
    });
    await sync();
    expect((await post('My own words', 'My draft')).json().error.code).toBe('answered_on_google');
    expect(await onGoogle(name, location)).toBe('Answered on Google');
  });

  it('asks again when the reply they agreed to replace has changed since', async () => {
    const { location, name, post } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    await post('My own words');
    mockGbp.editReplyOnGoogle(name, 'Answered better on Google');
    const res = await post('My own words', 'Answered on Google');
    expect(res.json().error.code).toBe('answered_on_google');
    expect(await onGoogle(name, location)).toBe('Answered better on Google');
  });

  it('forgets what Google decided about the reply that was there before', async () => {
    const { user, review, name, sync, reply, post } = await setup();
    await post('First');
    await prisma.reply.update({
      where: { reviewId: review.id },
      data: { state: 'rejected', googleReplyState: 'REJECTED', policyViolation: 'OFF_TOPIC' },
    });
    mockGbp.editReplyOnGoogle(name, 'Changed on Google');
    await post('Second', 'First');
    expect(await reply()).toMatchObject({ googleReplyState: null, policyViolation: null });
    const kept = await req('POST', user, `/reviews/${review.id}/reply/keep-google`);
    expect(kept.json()).toMatchObject({ status: 'pending', reply: { policyViolation: null } });
    await sync();
    expect((await reply())?.state).toBe('live');
  });

  it('keeps the newest reply on Google when a sync brings it in at that very moment', async () => {
    const { review, name, reply, post } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    await post('My own words');
    const asLoaded = (await reply())!;
    await prisma.reply.update({
      where: { reviewId: review.id },
      data: { googleText: 'Answered better on Google', updatedAt: asLoaded.updatedAt },
    });
    expect(await keepGoogleReply(asLoaded)).toBe(true);
    expect(await reply()).toMatchObject({
      text: 'Answered better on Google',
      googleText: 'Answered better on Google',
    });
  });

  it('does not ask about replies the owner posted from here', async () => {
    const { location, name, sync, post } = await setup();
    expect((await post('First', 'An AI draft')).statusCode).toBe(200);
    expect((await post('Second', 'First')).statusCode).toBe(200);
    await sync();
    expect((await post('Third', 'Second')).statusCode).toBe(200);
    expect(await onGoogle(name, location)).toBe('Third');
  });

  it('sends nothing while Google can’t say whether there is a reply, and keeps the text', async () => {
    const { location, name, reply, post } = await setup();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    const getReview = vi.spyOn(mockGbpProvider, 'getReview');
    for (const failure of [
      new Error('fetch failed'),
      new GoogleApiError('Google took too long to answer', 408),
      new GoogleApiError('Backend error', 500),
    ]) {
      getReview.mockRejectedValueOnce(failure);
      const res = await post('My own words', 'An AI draft');
      expect(res.statusCode).toBe(503);
      expect(res.json().error.code).toBe('google_not_answering');
      expect(await reply()).toMatchObject({ text: 'My own words', state: 'draft', error: null });
    }
    getReview.mockRestore();
    expect(await onGoogle(name, location)).toBe('Answered on Google');
  });

  it('leaves a live reply live when Google did not answer and nothing in it had changed', async () => {
    const { sync, reply, post } = await setup();
    await post('First');
    await sync();
    const getReview = vi
      .spyOn(mockGbpProvider, 'getReview')
      .mockRejectedValueOnce(new Error('fetch failed'));
    expect((await post('First', 'First')).statusCode).toBe(503);
    getReview.mockRestore();
    expect((await reply())?.state).toBe('live');
  });

  it('passes on the reason when Google refuses to show the review', async () => {
    const { reply, post } = await setup();
    const getReview = vi
      .spyOn(mockGbpProvider, 'getReview')
      .mockRejectedValueOnce(new GoogleApiError('This profile is suspended', 403));
    expect((await post('My own words')).json().error.code).toBe('google_refused');
    getReview.mockRestore();
    expect(await reply()).toMatchObject({ state: 'failed', error: 'This profile is suspended' });
  });
});

describe('looking at Google when somebody opens the inbox', () => {
  // As if the last look was a while ago.
  async function opened() {
    const made = await setup();
    const { user, location } = made;
    const later = async () => {
      const ago = new Date(Date.now() - 60_000);
      await prisma.location.update({ where: { id: location.id }, data: { lastCheckedAt: ago } });
      await prisma.review.updateMany({ data: { lastFetchedAt: ago } });
    };
    await later();
    const check = (body: object = {}) => req('POST', user, '/google/check', body);
    return { ...made, later, check };
  }
  const inbox = async (user: TestUser, tab: string) =>
    (await req('GET', user, `/reviews?tab=${tab}`)).json() as {
      reviews: { id: string; reply: { text: string } | null }[];
    };

  it('a reply made on Google takes the review off the to-do list', async () => {
    const { user, review, name, check } = await opened();
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    expect((await check()).json()).toEqual({ created: 0, updated: 1 });
    const ids = async (tab: string) => (await inbox(user, tab)).reviews.map((r) => r.id);
    expect(await ids('todo')).not.toContain(review.id);
    expect(await ids('posted')).toContain(review.id);
  });

  it('a reply posted here and edited on Google shows the new words', async () => {
    const { user, review, name, sync, post, later, check } = await opened();
    await post('Posted from here');
    await sync();
    await later();
    mockGbp.editReplyOnGoogle(name, 'Edited on Google');
    await check({ locationId: review.locationId });
    const shown = (await inbox(user, 'posted')).reviews.find((r) => r.id === review.id);
    expect(shown?.reply?.text).toBe('Edited on Google');
  });

  it('a reply posted here and deleted on Google puts the review back on the to-do list', async () => {
    const { user, review, name, sync, post, later, check } = await opened();
    await post('Posted from here');
    await sync();
    await later();
    mockGbp.clearReply(name);
    await check();
    expect((await inbox(user, 'todo')).reviews.map((r) => r.id)).toContain(review.id);
    expect((await inbox(user, 'posted')).reviews.map((r) => r.id)).not.toContain(review.id);
  });

  it('asks Google once when the screen asks again straight away', async () => {
    const { check } = await opened();
    const list = vi.spyOn(mockGbpProvider, 'listReviews');
    await Promise.all([check(), check(), check()]);
    expect(list).toHaveBeenCalledTimes(1);
    list.mockRestore();
  });

  it('looks up the open review itself when it is too far back for the quick look', async () => {
    const { location, review, name, check } = await opened();
    for (let i = 0; i < 110; i += 1)
      mockGbp.simulateNewReview(location.googleAccountName, location.googleLocationName, {
        stars: 5,
        text: 'Good',
      });
    mockGbp.replyOnGoogle(name, 'Answered on Google');
    await check();
    const reply = () => prisma.reply.findUniqueOrThrow({ where: { reviewId: review.id } });
    expect((await reply()).state).toBe('draft');
    await check({ reviewId: review.id });
    expect((await reply()).text).toBe('Answered on Google');
  });

  it('stops part way once half of Google’s allowance is used', async () => {
    const { location, check, later } = await opened();
    for (let i = 0; i < 60; i += 1)
      mockGbp.simulateNewReview(location.googleAccountName, location.googleLocationName, {
        stars: 5,
        text: 'Good',
      });
    await later();
    let room = true;
    const hasRoom = vi.spyOn(googleCalls, 'hasRoom').mockImplementation(() => room);
    const read = mockGbpProvider.listReviews.bind(mockGbpProvider);
    const list = vi.spyOn(mockGbpProvider, 'listReviews');
    list.mockImplementation(async (...asked) => {
      room = false;
      return read(...asked);
    });
    const lookups = vi.spyOn(mockGbpProvider, 'getReview');
    const oldest = await prisma.review.findFirstOrThrow({
      where: { locationId: location.id },
      orderBy: { createTime: 'asc' },
    });
    await check({ reviewId: oldest.id });
    expect(list).toHaveBeenCalledTimes(1);
    expect(lookups).not.toHaveBeenCalled();
    // The regular sync isn't held back by it.
    await syncLocation(location.id);
    expect(list).toHaveBeenCalledTimes(3);
    [hasRoom, list, lookups].forEach((spy) => spy.mockRestore());
  });

  it('leaves Google alone when its allowance is running low', async () => {
    const { check } = await opened();
    const room = vi.spyOn(googleCalls, 'hasRoom').mockReturnValue(false);
    const list = vi.spyOn(mockGbpProvider, 'listReviews');
    expect((await check()).json()).toEqual({ created: 0, updated: 0 });
    expect(list).not.toHaveBeenCalled();
    room.mockRestore();
    list.mockRestore();
  });

  it('counts how often each person asks, not everyone in the same office together', async () => {
    const limited = await buildApp({ rateLimit: { max: 1000 } });
    const [one, other] = [await signup(app), await signup(app)];
    const status = async (user: TestUser) =>
      (
        await limited.inject({
          method: 'POST',
          url: `/api/v1/workspaces/${user.workspaceId}/google/check`,
          headers: user.headers,
          payload: {},
        })
      ).statusCode;
    const first = [];
    for (let i = 0; i < 31; i += 1) first.push(await status(one));
    expect(first.slice(0, 30).every((code) => code === 200)).toBe(true);
    expect(first[30]).toBe(429);
    expect(await status(other)).toBe(200);
    await limited.close();
  });

  it('does not reach another workspace’s location or review', async () => {
    const mine = await opened();
    const theirs = await opened();
    mockGbp.replyOnGoogle(theirs.name, 'Answered on Google');
    expect((await mine.check({ locationId: theirs.location.id })).statusCode).toBe(404);
    await mine.check({ reviewId: theirs.review.id });
    expect((await theirs.reply())?.state).toBe('draft');
  });
});
