import type { FastifyInstance } from 'fastify';
import Stripe from 'stripe';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../../src/config';
import { prisma } from '../../src/lib/prisma';
import { grantSuperAdmin } from '../../src/modules/admin/super-admins';
import { setStripeClient } from '../../src/modules/billing/stripe';
import { signup, testApp, tokenFromEmail, uniqueEmail, type TestUser } from '../helpers/app';
import { resetDb } from '../helpers/db';
import { addLocation } from '../helpers/seed-location';

// The four plans: what each one allows, and how a workspace moves between them. Stripe's network
// calls are stubbed, as in billing.test.ts.
const DAY = 24 * 60 * 60 * 1000;

let app: FastifyInstance;
let fake: Stripe;

beforeAll(async () => {
  app = await testApp();
});
afterAll(() => app.close());
beforeEach(async () => {
  await resetDb();
  env.SIGNUP_MODE = 'open';
  env.BILLING_PROVIDER = 'stripe';
  fake = new Stripe('sk_test_not_a_real_key');
  setStripeClient(fake);
  // Each price's id is its lookup key, so a test can see which one was used.
  vi.spyOn(fake.prices, 'list').mockImplementation(((params: { lookup_keys: string[] }) =>
    Promise.resolve({ data: [{ id: `price_${params.lookup_keys[0]}` }] })) as never);
  vi.spyOn(fake.checkout.sessions, 'expire').mockResolvedValue({} as never);
  vi.spyOn(fake.accounts, 'retrieveCurrent').mockResolvedValue({
    settings: { dashboard: { timezone: 'America/Los_Angeles' } },
  } as never);
});
afterEach(() => {
  env.BILLING_PROVIDER = 'off';
  setStripeClient(null);
  vi.restoreAllMocks();
});

const call = (
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  url: string,
  user?: TestUser,
  payload?: object,
) => app.inject({ method, url: `/api/v1${url}`, headers: user?.headers, payload });

const status = async (user: TestUser) =>
  (await call('GET', `/workspaces/${user.workspaceId}/billing`, user)).json();

const invite = (owner: TestUser, email = uniqueEmail('member')) =>
  call('POST', `/workspaces/${owner.workspaceId}/invitations`, owner, { email, role: 'member' });

// A workspace paying for a plan, as our copy has it once Stripe has confirmed it.
const onPlan = (workspaceId: string, plan: string, interval = 'month') =>
  prisma.subscription.create({
    data: {
      workspaceId,
      stripeCustomerId: `cus_${workspaceId.slice(0, 8)}`,
      stripeSubscriptionId: 'sub_1',
      status: 'active',
      plan,
      interval,
      quantity: 1,
      currentPeriodEnd: new Date(Date.now() + 30 * DAY),
    },
  });

// A subscription as Stripe returns it, on one plan's price.
function subscription(workspaceId: string, plan: string, interval: 'month' | 'year' = 'month') {
  return {
    id: 'sub_1',
    object: 'subscription',
    customer: `cus_${workspaceId.slice(0, 8)}`,
    status: 'active',
    metadata: { workspaceId },
    cancel_at_period_end: false,
    cancel_at: null,
    items: {
      data: [
        {
          id: 'si_1',
          quantity: 1,
          current_period_end: Math.floor((Date.now() + 30 * DAY) / 1000),
          price: {
            id: `price_replypilot_${plan}_${interval}_v2`,
            lookup_key: `replypilot_${plan}_${interval}_v2`,
            metadata: { app: 'replypilot', plan },
            recurring: { interval },
          },
        },
      ],
    },
  };
}

describe('what a plan allows', () => {
  it('gives the free trial every Premium feature', async () => {
    const owner = await signup(app);
    expect((await status(owner)).limits).toEqual({
      plan: 'premium',
      trial: true,
      users: 25,
      usersInWorkspace: 1,
      voicePerLocation: true,
      sentiment: true,
      activityLog: true,
      reportDownloads: true,
    });
  });

  it('limits nothing while billing is switched off, as before plans', async () => {
    env.BILLING_PROVIDER = 'off';
    const owner = await signup(app);
    expect((await status(owner)).limits).toMatchObject({
      plan: null,
      users: null,
      voicePerLocation: true,
      sentiment: true,
      activityLog: true,
      reportDownloads: true,
    });
  });

  it('follows the plan paid for, and names it', async () => {
    const owner = await signup(app);
    await onPlan(owner.workspaceId, 'basic');
    const billing = await status(owner);
    expect(billing.plan.tier).toBe('basic');
    expect(billing.limits).toMatchObject({
      plan: 'basic',
      trial: false,
      users: 1,
      voicePerLocation: false,
      sentiment: false,
      activityLog: false,
      reportDownloads: false,
    });
  });

  it('keeps everything a plan bought on the early price had', async () => {
    const owner = await signup(app);
    await onPlan(owner.workspaceId, 'early');
    expect((await status(owner)).limits).toMatchObject({ plan: 'early', users: null });
  });

  it('limits nothing in a workspace ReplyPilot staff own', async () => {
    const owner = await signup(app);
    await grantSuperAdmin(owner.email);
    expect((await status(owner)).limits).toMatchObject({ plan: null, users: null });
  });
});

describe('the user limit', () => {
  it('stops invitations once every place is taken, counting ones still waiting', async () => {
    const owner = await signup(app);
    await onPlan(owner.workspaceId, 'basic');
    const res = await invite(owner);
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ error: { code: 'plan_limit' } });
    expect(res.json().error.message).toContain('Move to Standard');
  });

  it('counts invitations still waiting as places taken', async () => {
    const owner = await signup(app);
    await onPlan(owner.workspaceId, 'standard');
    for (let i = 0; i < 9; i += 1) expect((await invite(owner)).statusCode).toBe(200);
    expect((await status(owner)).limits.usersInWorkspace).toBe(10);
    const full = await invite(owner);
    expect(full.statusCode).toBe(403);
    expect(full.json().error.message).toContain('Move to Premium');
  });

  it('lets the free trial invite a team', async () => {
    const owner = await signup(app);
    expect((await invite(owner)).statusCode).toBe(200);
  });

  it('refuses checkout for a plan smaller than the team', async () => {
    const owner = await signup(app);
    await invite(owner);
    const res = await call('POST', `/workspaces/${owner.workspaceId}/billing/checkout`, owner, {
      plan: 'basic',
      interval: 'month',
    });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'plan_too_small' } });
    expect(res.json().error.message).toContain('Remove one');
  });
});

describe('choosing a plan', () => {
  it("opens checkout on the chosen plan's price", async () => {
    const owner = await signup(app);
    await addLocation(owner.workspaceId);
    vi.spyOn(fake.customers, 'create').mockResolvedValue({ id: 'cus_1' } as never);
    const createSession = vi
      .spyOn(fake.checkout.sessions, 'create')
      .mockResolvedValue({ id: 'cs_1', url: 'https://checkout.stripe.com/c/pay/cs_1' } as never);
    const res = await call('POST', `/workspaces/${owner.workspaceId}/billing/checkout`, owner, {
      plan: 'premium',
      interval: 'year',
    });
    expect(res.statusCode).toBe(200);
    expect(createSession.mock.calls[0]![0]).toMatchObject({
      line_items: [{ price: 'price_replypilot_premium_year_v2', quantity: 1 }],
    });
  });

  it('opens Basic for a page sent before there were plans', async () => {
    const owner = await signup(app);
    vi.spyOn(fake.customers, 'create').mockResolvedValue({ id: 'cus_1' } as never);
    const createSession = vi
      .spyOn(fake.checkout.sessions, 'create')
      .mockResolvedValue({ id: 'cs_1', url: 'https://checkout.stripe.com/c/pay/cs_1' } as never);
    await call('POST', `/workspaces/${owner.workspaceId}/billing/checkout`, owner, {
      interval: 'month',
    });
    expect(createSession.mock.calls[0]![0]).toMatchObject({
      line_items: [{ price: 'price_replypilot_basic_month_v2' }],
    });
  });

  it("refuses a plan that can't be chosen in the app", async () => {
    const owner = await signup(app);
    const res = await call('POST', `/workspaces/${owner.workspaceId}/billing/checkout`, owner, {
      plan: 'enterprise',
      interval: 'month',
    });
    expect(res.statusCode).toBe(400);
  });
});

describe('changing plan', () => {
  it('moves the subscription to the new price, prorated, and logs who did it', async () => {
    const owner = await signup(app);
    await onPlan(owner.workspaceId, 'basic');
    await addLocation(owner.workspaceId, 'North');
    await addLocation(owner.workspaceId, 'South');
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(
      subscription(owner.workspaceId, 'basic') as never,
    );
    const update = vi
      .spyOn(fake.subscriptions, 'update')
      .mockResolvedValue(subscription(owner.workspaceId, 'standard', 'year') as never);

    const res = await call('POST', `/workspaces/${owner.workspaceId}/billing/plan`, owner, {
      plan: 'standard',
      interval: 'year',
      locations: 2,
    });
    expect(res.statusCode).toBe(200);
    expect(update.mock.calls[0]).toEqual([
      'sub_1',
      {
        // Stripe would otherwise charge the new price for one location.
        items: [{ id: 'si_1', price: 'price_replypilot_standard_year_v2', quantity: 2 }],
        proration_behavior: 'create_prorations',
      },
    ]);
    expect(res.json().plan).toMatchObject({ tier: 'standard', interval: 'year' });
    expect(res.json().limits).toMatchObject({ plan: 'standard', users: 10 });

    const logged = await prisma.auditLog.findFirst({ where: { action: 'billing.plan_changed' } });
    expect(logged).toMatchObject({
      actorUserId: owner.id,
      meta: { from: 'basic', plan: 'standard', interval: 'year', to: 'Standard, yearly' },
    });
  });

  it('changes nothing when the plan chosen is the one it has', async () => {
    const owner = await signup(app);
    await onPlan(owner.workspaceId, 'standard');
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(
      subscription(owner.workspaceId, 'standard') as never,
    );
    const update = vi.spyOn(fake.subscriptions, 'update');
    const res = await call('POST', `/workspaces/${owner.workspaceId}/billing/plan`, owner, {
      plan: 'standard',
      interval: 'month',
      locations: 1,
    });
    expect(res.statusCode).toBe(200);
    expect(update).not.toHaveBeenCalled();
  });

  it('refuses when the locations changed since the price was shown', async () => {
    const owner = await signup(app);
    await onPlan(owner.workspaceId, 'basic');
    await addLocation(owner.workspaceId, 'North');
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(
      subscription(owner.workspaceId, 'basic') as never,
    );
    const update = vi.spyOn(fake.subscriptions, 'update');
    // Connected in another tab, after this one showed the price for one.
    await addLocation(owner.workspaceId, 'South');
    const res = await call('POST', `/workspaces/${owner.workspaceId}/billing/plan`, owner, {
      plan: 'standard',
      interval: 'month',
      locations: 1,
    });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'locations_changed' } });
    expect(res.json().error.message).toContain('2 locations');
    expect(update).not.toHaveBeenCalled();
  });

  it('holds back an invitation sent during the change, which then goes by the new plan', async () => {
    const owner = await signup(app);
    await onPlan(owner.workspaceId, 'premium');
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(
      subscription(owner.workspaceId, 'premium') as never,
    );
    let invited: ReturnType<typeof invite> | undefined;
    vi.spyOn(fake.subscriptions, 'update').mockImplementation((async () => {
      // Stripe is still answering when the invitation arrives.
      invited = invite(owner);
      await new Promise((resolve) => setTimeout(resolve, 500));
      return subscription(owner.workspaceId, 'basic');
    }) as never);
    const res = await call('POST', `/workspaces/${owner.workspaceId}/billing/plan`, owner, {
      plan: 'basic',
      interval: 'month',
      locations: 1,
    });
    expect(res.statusCode).toBe(200);
    const late = await invited!;
    expect(late.statusCode).toBe(403);
    expect(late.json()).toMatchObject({ error: { code: 'plan_limit' } });
    expect((await status(owner)).limits).toMatchObject({ users: 1, usersInWorkspace: 1 });
  });

  it('refuses a plan smaller than the team, before asking Stripe', async () => {
    const owner = await signup(app);
    await onPlan(owner.workspaceId, 'standard');
    await invite(owner);
    const retrieve = vi.spyOn(fake.subscriptions, 'retrieve');
    const res = await call('POST', `/workspaces/${owner.workspaceId}/billing/plan`, owner, {
      plan: 'basic',
      interval: 'month',
      locations: 1,
    });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'plan_too_small' } });
    expect(retrieve).not.toHaveBeenCalled();
  });

  it('waits for a failed payment to be settled first', async () => {
    const owner = await signup(app);
    await onPlan(owner.workspaceId, 'standard');
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue({
      ...subscription(owner.workspaceId, 'standard'),
      status: 'past_due',
    } as never);
    const update = vi.spyOn(fake.subscriptions, 'update');
    const res = await call('POST', `/workspaces/${owner.workspaceId}/billing/plan`, owner, {
      plan: 'premium',
      interval: 'month',
      locations: 1,
    });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'past_due' } });
    expect(update).not.toHaveBeenCalled();
  });

  it("refuses to switch a plan whose price it doesn't recognise, rather than saying it did", async () => {
    const owner = await signup(app);
    await onPlan(owner.workspaceId, 'enterprise');
    const sub = subscription(owner.workspaceId, 'enterprise');
    // An enterprise price made by hand without ReplyPilot's metadata or lookup key.
    sub.items.data[0]!.price = {
      id: 'price_by_hand',
      lookup_key: null as unknown as string,
      metadata: {} as never,
      recurring: { interval: 'month' },
    };
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(sub as never);
    const update = vi.spyOn(fake.subscriptions, 'update');
    const res = await call('POST', `/workspaces/${owner.workspaceId}/billing/plan`, owner, {
      plan: 'standard',
      interval: 'month',
      locations: 1,
    });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'plan_not_changeable' } });
    expect(update).not.toHaveBeenCalled();
  });

  it('needs a plan to change', async () => {
    const owner = await signup(app);
    const res = await call('POST', `/workspaces/${owner.workspaceId}/billing/plan`, owner, {
      plan: 'standard',
      interval: 'month',
      locations: 1,
    });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'no_plan' } });
  });

  it('is for the owner only', async () => {
    const owner = await signup(app);
    await onPlan(owner.workspaceId, 'standard');
    const email = uniqueEmail('admin');
    await call('POST', `/workspaces/${owner.workspaceId}/invitations`, owner, {
      email,
      role: 'admin',
    });
    const admin = await signup(app, { email, inviteToken: tokenFromEmail(email, '/invite') });
    const res = await call('POST', `/workspaces/${owner.workspaceId}/billing/plan`, admin, {
      plan: 'premium',
      interval: 'month',
      locations: 1,
    });
    expect(res.statusCode).toBe(403);
  });
});

describe('a voice for each location', () => {
  it('is refused on Basic, and one saved earlier is kept but not used', async () => {
    const owner = await signup(app);
    const location = await addLocation(owner.workspaceId);
    const path = `/workspaces/${owner.workspaceId}/voice/locations/${location.id}`;
    // Saved during the trial, which has every feature.
    expect((await call('PUT', path, owner, { tone: 'playful' })).statusCode).toBe(200);

    await onPlan(owner.workspaceId, 'basic');
    const refused = await call('PUT', path, owner, { tone: 'professional' });
    expect(refused.statusCode).toBe(403);
    expect(refused.json()).toMatchObject({ error: { code: 'plan_feature' } });
    const used = await call(
      'GET',
      `/workspaces/${owner.workspaceId}/voice?locationId=${location.id}`,
      owner,
    );
    expect(used.json()).toMatchObject({ isOverride: false, voice: { tone: 'warm' } });

    // It comes back on a bigger plan.
    await prisma.subscription.update({
      where: { workspaceId: owner.workspaceId },
      data: { plan: 'standard' },
    });
    const back = await call(
      'GET',
      `/workspaces/${owner.workspaceId}/voice?locationId=${location.id}`,
      owner,
    );
    expect(back.json()).toMatchObject({ isOverride: true, voice: { tone: 'playful' } });
  });
});

describe('the activity log', () => {
  it('comes with Premium and up, and support still sees it on any plan', async () => {
    const owner = await signup(app);
    await onPlan(owner.workspaceId, 'standard');
    const path = `/workspaces/${owner.workspaceId}/activity`;
    const refused = await call('GET', path, owner);
    expect(refused.statusCode).toBe(403);
    expect(refused.json()).toMatchObject({
      error: { code: 'plan_feature', message: 'The activity log comes with the Premium plan.' },
    });

    const support = await signup(app);
    await grantSuperAdmin(support.email);
    expect((await call('GET', path, support)).statusCode).toBe(200);

    await prisma.subscription.update({
      where: { workspaceId: owner.workspaceId },
      data: { plan: 'premium' },
    });
    expect((await call('GET', path, owner)).statusCode).toBe(200);
  });
});

describe('sentiment analysis', () => {
  it('is left out on Basic, and its history is there on a bigger plan', async () => {
    const owner = await signup(app);
    const location = await addLocation(owner.workspaceId);
    const review = await prisma.review.create({
      data: {
        workspaceId: owner.workspaceId,
        locationId: location.id,
        googleReviewId: 'seed-1',
        starRating: 5,
        comment: 'Friendly staff.',
        createTime: new Date(),
        updateTime: new Date(),
        sentiment: 'positive',
        topics: ['staff'],
      },
    });
    const base = `/workspaces/${owner.workspaceId}`;
    const seen = async () => ({
      stats: (await call('GET', `${base}/stats`, owner)).json(),
      listed: (await call('GET', `${base}/reviews?tab=all`, owner)).json().reviews[0],
      opened: (await call('GET', `${base}/reviews/${review.id}`, owner)).json(),
    });

    await onPlan(owner.workspaceId, 'basic');
    const basic = await seen();
    expect(basic.stats).toMatchObject({ sentiment: null, topics: null });
    // Ratings are on every plan.
    expect(basic.stats.kpis).toMatchObject({ avgRating: 5, totalReviews: 1 });
    expect(basic.listed).toMatchObject({ id: review.id, sentiment: null, topics: [] });
    expect(basic.opened).toMatchObject({ id: review.id, sentiment: null, topics: [] });

    await prisma.subscription.update({
      where: { workspaceId: owner.workspaceId },
      data: { plan: 'standard' },
    });
    const standard = await seen();
    expect(standard.stats.sentiment).toEqual({ positive: 1, neutral: 0, negative: 0 });
    expect(standard.stats.topics).toEqual([
      { topic: 'staff', positive: 1, negative: 0, neutral: 0 },
    ]);
    expect(standard.listed).toMatchObject({ sentiment: 'positive', topics: ['staff'] });
    expect(standard.opened).toMatchObject({ sentiment: 'positive', topics: ['staff'] });
  });
});
