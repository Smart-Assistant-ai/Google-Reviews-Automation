import type { FastifyInstance } from 'fastify';
import Stripe from 'stripe';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../../src/config';
import { prisma } from '../../src/lib/prisma';
import { MAX_INVOICES } from '../../src/modules/billing/details';
import { setStripeClient } from '../../src/modules/billing/stripe';
import { signup, testApp, tokenFromEmail, uniqueEmail, type TestUser } from '../helpers/app';
import { resetDb } from '../helpers/db';

// The Billing tab's plan, card and invoice history, and cancelling or keeping the plan from it.
// Stripe is a real client whose network calls are stubbed, as in billing.test.ts.
const DAY = 24 * 60 * 60 * 1000;
const sec = (ms: number) => Math.floor(ms / 1000);
const NOW = Date.now();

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
  vi.spyOn(fake.billingPortal.configurations, 'list').mockResolvedValue({ data: [] } as never);
  vi.spyOn(fake.charges, 'list').mockResolvedValue({ data: [], has_more: false } as never);
});
afterEach(() => {
  env.BILLING_PROVIDER = 'off';
  setStripeClient(null);
  vi.restoreAllMocks();
});

const call = (method: 'GET' | 'POST', url: string, user: TestUser, payload?: object) =>
  app.inject({ method, url: `/api/v1${url}`, headers: user.headers, payload });

const billing = (user: TestUser, path: string, payload?: object) =>
  call(payload ? 'POST' : 'GET', `/workspaces/${user.workspaceId}/billing${path}`, user, payload);

async function invite(owner: TestUser, role: 'admin' | 'member') {
  const email = uniqueEmail(role);
  await call('POST', `/workspaces/${owner.workspaceId}/invitations`, owner, { email, role });
  return signup(app, { email, inviteToken: tokenFromEmail(email, '/invite') });
}

async function paying(owner: TestUser, status = 'active') {
  await prisma.subscription.create({
    data: {
      workspaceId: owner.workspaceId,
      stripeCustomerId: 'cus_1',
      stripeSubscriptionId: 'sub_1',
      status,
      interval: 'month',
      quantity: 3,
    },
  });
}

function subscription(fields: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'sub_1',
    object: 'subscription',
    customer: 'cus_1',
    status: 'active',
    metadata: {},
    start_date: sec(NOW - 40 * DAY),
    trial_end: sec(NOW - 26 * DAY),
    cancel_at_period_end: false,
    cancel_at: null,
    canceled_at: null,
    ended_at: null,
    default_payment_method: null,
    discounts: [],
    latest_invoice: null,
    items: {
      data: [
        {
          id: 'si_1',
          quantity: 3,
          current_period_start: sec(NOW - 10 * DAY),
          current_period_end: sec(NOW + 20 * DAY),
          price: {
            id: 'price_month',
            lookup_key: 'replypilot_month_v1',
            metadata: { app: 'replypilot' },
            recurring: { interval: 'month' },
          },
        },
      ],
    },
    ...fields,
  };
}

const card = {
  id: 'pm_1',
  object: 'payment_method',
  type: 'card',
  card: { brand: 'visa', last4: '4242', exp_month: 8, exp_year: 2029, wallet: null },
};

function customer(fields: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'cus_1',
    object: 'customer',
    email: 'owner@example.com',
    invoice_settings: { default_payment_method: null },
    default_source: null,
    ...fields,
  };
}

// An invoice as Stripe lists it, for the workspace's plan unless told otherwise.
function invoice(workspaceId: string | null, fields: Partial<Record<string, unknown>> = {}) {
  return {
    id: `in_${Math.random().toString(36).slice(2)}`,
    object: 'invoice',
    number: 'RP-0001',
    created: sec(NOW - DAY),
    status: 'paid',
    status_transitions: { paid_at: sec(NOW - DAY) },
    billing_reason: 'subscription_cycle',
    total: 3700,
    amount_paid: 3700,
    amount_remaining: 0,
    attempted: true,
    next_payment_attempt: null,
    post_payment_credit_notes_amount: 0,
    currency: 'usd',
    hosted_invoice_url: 'https://invoice.stripe.com/i/test_1',
    invoice_pdf: 'https://pay.stripe.com/invoice/test_1/pdf',
    metadata: {},
    payments: {
      data: [{ status: 'paid', payment: { type: 'payment_intent', payment_intent: 'pi_1' } }],
    },
    parent: workspaceId
      ? { subscription_details: { subscription: 'sub_1', metadata: { workspaceId } } }
      : null,
    lines: {
      data: [
        {
          amount: 3700,
          quantity: 3,
          period: { start: sec(NOW - DAY), end: sec(NOW + 29 * DAY) },
          pricing: { price_details: { price: 'price_month' } },
          parent: { subscription_item_details: { proration: false } },
        },
      ],
    },
    ...fields,
  };
}

describe('who can see billing details', () => {
  it('keeps the card and invoices to the owner', async () => {
    const owner = await signup(app);
    const admin = await invite(owner, 'admin');
    const member = await invite(owner, 'member');
    for (const user of [admin, member]) {
      expect((await billing(user, '/details')).statusCode).toBe(403);
      expect((await billing(user, '/invoices')).statusCode).toBe(403);
      expect((await billing(user, '/cancel', {})).statusCode).toBe(403);
      expect((await billing(user, '/resume', {})).statusCode).toBe(403);
    }
  });

  it('has nothing to show before a plan is chosen, without asking Stripe', async () => {
    const owner = await signup(app);
    const retrieve = vi.spyOn(fake.customers, 'retrieve');
    const list = vi.spyOn(fake.invoices, 'list');
    expect((await billing(owner, '/details')).json()).toEqual({
      subscription: null,
      upcoming: null,
      paymentMethod: null,
      billingEmail: null,
      discount: null,
      payNowUrl: null,
    });
    expect((await billing(owner, '/invoices')).json()).toEqual({ invoices: [], more: false });
    expect(retrieve).not.toHaveBeenCalled();
    expect(list).not.toHaveBeenCalled();
  });
});

describe('the plan details', () => {
  it('shows the plan, the card Stripe charges, the discount and the next charge', async () => {
    const owner = await signup(app);
    await paying(owner);
    const getCustomer = vi.spyOn(fake.customers, 'retrieve').mockResolvedValue(
      customer({
        invoice_settings: {
          default_payment_method: { ...card, id: 'pm_old', card: { ...card.card, last4: '1111' } },
        },
      }) as never,
    );
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(
      subscription({
        default_payment_method: card,
        discounts: [
          {
            object: 'discount',
            end: sec(NOW + 60 * DAY),
            source: {
              type: 'coupon',
              coupon: { name: 'Launch', percent_off: 20, amount_off: null, currency: null },
            },
          },
        ],
      }) as never,
    );
    const preview = vi.spyOn(fake.invoices, 'createPreview').mockResolvedValue({
      amount_due: 2960,
      currency: 'usd',
      next_payment_attempt: null,
    } as never);

    const res = await billing(owner, '/details');
    expect(res.statusCode).toBe(200);
    // The customer comes from our database, never from the browser.
    expect(getCustomer.mock.calls[0]![0]).toBe('cus_1');
    expect(preview).toHaveBeenCalledWith({ customer: 'cus_1', subscription: 'sub_1' });
    const body = res.json();
    expect(body.subscription).toMatchObject({
      status: 'active',
      interval: 'month',
      quantity: 3,
      startedAt: new Date(sec(NOW - 40 * DAY) * 1000).toISOString(),
      periodEnd: new Date(sec(NOW + 20 * DAY) * 1000).toISOString(),
      cancelAt: null,
    });
    // The plan's own card wins over the customer's default, as when Stripe charges.
    expect(body.paymentMethod).toEqual({
      type: 'card',
      brand: 'visa',
      last4: '4242',
      expMonth: 8,
      expYear: 2029,
      wallet: null,
      email: null,
    });
    expect(body.upcoming).toEqual({
      amount: 2960,
      currency: 'usd',
      date: new Date(sec(NOW + 20 * DAY) * 1000).toISOString(),
    });
    expect(body.discount).toMatchObject({ name: 'Launch', percentOff: 20 });
    expect(body.billingEmail).toBe('owner@example.com');
    expect(body.payNowUrl).toBeNull();
  });

  it('says when a cancelled plan stops, and expects no more charges', async () => {
    const owner = await signup(app);
    await paying(owner);
    await prisma.subscription.update({
      where: { workspaceId: owner.workspaceId },
      data: { cancelAtPeriodEnd: true },
    });
    vi.spyOn(fake.customers, 'retrieve').mockResolvedValue(customer() as never);
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(
      subscription({ cancel_at_period_end: true, canceled_at: sec(NOW - DAY) }) as never,
    );
    const preview = vi.spyOn(fake.invoices, 'createPreview');
    const body = (await billing(owner, '/details')).json();
    expect(body.subscription.cancelAt).toBe(new Date(sec(NOW + 20 * DAY) * 1000).toISOString());
    expect(body.upcoming).toBeNull();
    expect(preview).not.toHaveBeenCalled();
  });

  it('expects no charge from a plan cancelled on Stripe that our copy has not heard of yet', async () => {
    const owner = await signup(app);
    await paying(owner);
    vi.spyOn(fake.customers, 'retrieve').mockResolvedValue(customer() as never);
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(
      subscription({ cancel_at: sec(NOW + 20 * DAY) }) as never,
    );
    vi.spyOn(fake.invoices, 'createPreview').mockResolvedValue({
      amount_due: 3700,
      currency: 'usd',
    } as never);
    expect((await billing(owner, '/details')).json().upcoming).toBeNull();
  });

  it('shows the next charge for a plan kept on Stripe that our copy still has as stopping', async () => {
    const owner = await signup(app);
    await paying(owner);
    await prisma.subscription.update({
      where: { workspaceId: owner.workspaceId },
      data: { cancelAtPeriodEnd: true },
    });
    vi.spyOn(fake.customers, 'retrieve').mockResolvedValue(customer() as never);
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(subscription() as never);
    const preview = vi.spyOn(fake.invoices, 'createPreview').mockResolvedValue({
      amount_due: 3700,
      currency: 'usd',
    } as never);
    const body = (await billing(owner, '/details')).json();
    expect(preview).toHaveBeenCalledTimes(1);
    expect(body.subscription.cancelAt).toBeNull();
    expect(body.upcoming).toMatchObject({ amount: 3700, currency: 'usd' });
  });

  it('still shows the plan when the next charge cannot be previewed', async () => {
    const owner = await signup(app);
    await paying(owner);
    vi.spyOn(fake.customers, 'retrieve').mockResolvedValue(customer() as never);
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(subscription() as never);
    vi.spyOn(fake.invoices, 'createPreview').mockRejectedValue(new Error('Stripe hiccup'));
    const res = await billing(owner, '/details');
    expect(res.statusCode).toBe(200);
    expect(res.json().upcoming).toBeNull();
    expect(res.json().subscription.status).toBe('active');
  });

  it('offers to pay a failed charge straight away', async () => {
    const owner = await signup(app);
    await paying(owner, 'past_due');
    vi.spyOn(fake.customers, 'retrieve').mockResolvedValue(customer() as never);
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(
      subscription({
        status: 'past_due',
        latest_invoice: {
          status: 'open',
          amount_remaining: 3700,
          hosted_invoice_url: 'https://invoice.stripe.com/i/due',
        },
      }) as never,
    );
    vi.spyOn(fake.invoices, 'createPreview').mockResolvedValue({
      amount_due: 3700,
      currency: 'usd',
    } as never);
    expect((await billing(owner, '/details')).json().payNowUrl).toBe(
      'https://invoice.stripe.com/i/due',
    );
  });

  it('describes a card kept in a wallet, a Link account and a bank account', async () => {
    const owner = await signup(app);
    await paying(owner);
    vi.spyOn(fake.invoices, 'createPreview').mockResolvedValue({
      amount_due: 0,
      currency: 'usd',
    } as never);
    const cases = [
      [
        { ...card, card: { ...card.card, wallet: { type: 'apple_pay' } } },
        { brand: 'visa', last4: '4242', wallet: 'apple_pay' },
      ],
      [
        { object: 'payment_method', type: 'link', link: { email: 'pay@example.com' } },
        { type: 'link', email: 'pay@example.com' },
      ],
      [
        {
          object: 'payment_method',
          type: 'us_bank_account',
          us_bank_account: { bank_name: 'STRIPE TEST BANK', last4: '6789' },
        },
        { type: 'us_bank_account', brand: 'STRIPE TEST BANK', last4: '6789' },
      ],
    ] as const;
    vi.spyOn(fake.customers, 'retrieve').mockResolvedValue(customer() as never);
    for (const [method, expected] of cases) {
      vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(
        subscription({ default_payment_method: method }) as never,
      );
      expect((await billing(owner, '/details')).json().paymentMethod).toMatchObject(expected);
    }
  });

  it('says Stripe could not be reached rather than failing blankly', async () => {
    const owner = await signup(app);
    await paying(owner);
    vi.spyOn(fake.customers, 'retrieve').mockRejectedValue(new Error('ECONNRESET'));
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(subscription() as never);
    vi.spyOn(fake.invoices, 'createPreview').mockResolvedValue({
      amount_due: 3700,
      currency: 'usd',
    } as never);
    const res = await billing(owner, '/details');
    expect(res.statusCode).toBe(502);
    expect(res.json().error.code).toBe('stripe_unavailable');
  });
});

describe('the invoice history', () => {
  it("lists only this workspace's finished invoices, saying what each was for", async () => {
    const owner = await signup(app);
    await paying(owner);
    const mine = owner.workspaceId;
    vi.spyOn(fake.invoices, 'list').mockResolvedValue({
      has_more: false,
      data: [
        invoice(mine, { id: 'in_renewal' }),
        invoice(mine, {
          id: 'in_failed',
          status: 'open',
          amount_paid: 0,
          amount_remaining: 3700,
          next_payment_attempt: sec(NOW + 3 * DAY),
        }),
        invoice(mine, { id: 'in_draft', status: 'draft' }),
        // Another workspace's plan on the same customer, and another product's invoice.
        invoice('00000000-0000-4000-8000-000000000000', { id: 'in_elsewhere' }),
        invoice(null, { id: 'in_other_product' }),
        // Made by hand in Stripe's dashboard for ReplyPilot.
        invoice(null, {
          id: 'in_manual',
          billing_reason: 'manual',
          metadata: { app: 'replypilot' },
          lines: { data: [] },
        }),
        invoice(mine, {
          id: 'in_trial',
          billing_reason: 'subscription_create',
          total: 0,
          amount_paid: 0,
          lines: {
            data: [
              {
                amount: 0,
                quantity: 2,
                period: { start: sec(NOW - 30 * DAY), end: sec(NOW - 16 * DAY) },
                pricing: { price_details: { price: 'price_year' } },
                parent: { subscription_item_details: { proration: false } },
              },
            ],
          },
        }),
        invoice(mine, { id: 'in_void', status: 'void', amount_remaining: 3700 }),
        invoice(mine, { id: 'in_unpaid', status: 'uncollectible', amount_remaining: 3700 }),
      ],
    } as never);
    const prices = vi.spyOn(fake.prices, 'retrieve').mockImplementation(((id: string) =>
      Promise.resolve({
        id,
        recurring: { interval: id === 'price_year' ? 'year' : 'month' },
      })) as never);

    const res = await billing(owner, '/invoices');
    expect(res.statusCode).toBe(200);
    const { invoices, more } = res.json();
    expect(more).toBe(false);
    const byId = Object.fromEntries(invoices.map((row: { id: string }) => [row.id, row]));
    expect(Object.keys(byId)).toEqual([
      'in_renewal',
      'in_failed',
      'in_manual',
      'in_trial',
      'in_void',
      'in_unpaid',
    ]);
    expect(byId.in_renewal).toMatchObject({
      kind: 'renewal',
      state: 'paid',
      interval: 'month',
      locations: 3,
      total: 3700,
      amountPaid: 3700,
      amountDue: 0,
      pdfUrl: 'https://pay.stripe.com/invoice/test_1/pdf',
    });
    expect(byId.in_failed).toMatchObject({
      state: 'failed',
      amountDue: 3700,
      nextAttemptAt: new Date(sec(NOW + 3 * DAY) * 1000).toISOString(),
    });
    expect(byId.in_manual).toMatchObject({ kind: 'other', interval: null, locations: null });
    expect(byId.in_trial).toMatchObject({ kind: 'new_plan', interval: 'year', locations: 2 });
    expect(byId.in_void).toMatchObject({ state: 'void', amountDue: 0 });
    expect(byId.in_unpaid).toMatchObject({ state: 'unpaid' });
    // Each price is looked up once, however many invoices name it.
    expect(prices).toHaveBeenCalledTimes(2);
  });

  it("counts locations across a tiered price's lines, and only the new side of a change", async () => {
    const owner = await signup(app);
    await paying(owner);
    const period = { start: sec(NOW - DAY), end: sec(NOW + 29 * DAY) };
    const tier = (quantity: number, amount: number, proration = false, at = period) => ({
      amount,
      quantity,
      period: at,
      pricing: { price_details: { price: 'price_month' } },
      parent: { subscription_item_details: { proration } },
    });
    const rest = { start: sec(NOW - 5 * DAY), end: sec(NOW + 25 * DAY) };
    vi.spyOn(fake.invoices, 'list').mockResolvedValue({
      has_more: false,
      data: [
        // As Stripe bills 3 locations: 1 at $19, then 2 at $9.
        invoice(owner.workspaceId, {
          id: 'in_tiers',
          lines: { data: [tier(1, 1900), tier(2, 1800)] },
        }),
        // Two locations became four: the old plan credited, the new one charged, tier by tier.
        invoice(owner.workspaceId, {
          id: 'in_change',
          billing_reason: 'subscription_update',
          lines: {
            data: [
              tier(1, -1500, true, rest),
              tier(1, -700, true, rest),
              tier(1, 1500, true, rest),
              tier(3, 2100, true, rest),
            ],
          },
        }),
      ],
    } as never);
    vi.spyOn(fake.prices, 'retrieve').mockResolvedValue({
      recurring: { interval: 'month' },
    } as never);
    const { invoices } = (await billing(owner, '/invoices')).json();
    expect(invoices.map((row: { locations: number }) => row.locations)).toEqual([3, 4]);
  });

  it("reads an invoice's lines past the first page before counting locations", async () => {
    const owner = await signup(app);
    await paying(owner);
    const period = { start: sec(NOW - DAY), end: sec(NOW + 29 * DAY) };
    const line = (id: string, quantity: number, amount: number, proration: boolean) => ({
      id,
      amount,
      quantity,
      period: proration ? { start: sec(NOW - 9 * DAY), end: period.start } : period,
      pricing: { price_details: { price: 'price_month' } },
      parent: { subscription_item_details: { proration } },
    });
    // Location changes during the month come first; the plan's own lines are past the first page.
    const changes = Array.from({ length: 10 }, (_, i) => line(`il_${i}`, 1, 100, true));
    vi.spyOn(fake.invoices, 'list').mockResolvedValue({
      has_more: false,
      data: [
        invoice(owner.workspaceId, { id: 'in_long', lines: { data: changes, has_more: true } }),
      ],
    } as never);
    const more = vi.spyOn(fake.invoices, 'listLineItems').mockResolvedValue({
      has_more: false,
      data: [line('il_a', 1, 1900, false), line('il_b', 4, 3600, false)],
    } as never);
    vi.spyOn(fake.prices, 'retrieve').mockResolvedValue({
      recurring: { interval: 'month' },
    } as never);

    const [row] = (await billing(owner, '/invoices')).json().invoices;
    expect(more).toHaveBeenCalledWith('in_long', { limit: 100, starting_after: 'il_9' });
    expect(row).toMatchObject({
      locations: 5,
      periodStart: new Date(period.start * 1000).toISOString(),
    });
  });

  it('counts a refund made on the payment itself, and a credit note refund once', async () => {
    const owner = await signup(app);
    await paying(owner);
    const paidWith = (payment_intent: string) => ({
      data: [{ status: 'paid', payment: { type: 'payment_intent', payment_intent } }],
    });
    vi.spyOn(fake.invoices, 'list').mockResolvedValue({
      has_more: false,
      data: [
        invoice(owner.workspaceId, { id: 'in_refunded', payments: paidWith('pi_refunded') }),
        invoice(owner.workspaceId, {
          id: 'in_noted',
          created: sec(NOW - 40 * DAY),
          payments: paidWith('pi_noted'),
          post_payment_credit_notes_amount: 1000,
        }),
        invoice(owner.workspaceId, { id: 'in_kept', payments: paidWith('pi_kept') }),
      ],
    } as never);
    const charges = vi.spyOn(fake.charges, 'list').mockResolvedValue({
      has_more: false,
      data: [
        { id: 'ch_1', payment_intent: 'pi_refunded', amount_refunded: 3700 },
        // The credit note's refund, which shows on the charge too.
        { id: 'ch_2', payment_intent: 'pi_noted', amount_refunded: 1000 },
        { id: 'ch_3', payment_intent: 'pi_kept', amount_refunded: 0 },
        // Another product's payment from the same customer.
        { id: 'ch_4', payment_intent: 'pi_other', amount_refunded: 500 },
      ],
    } as never);
    const list = vi.mocked(fake.invoices.list);
    vi.spyOn(fake.prices, 'retrieve').mockResolvedValue({
      recurring: { interval: 'month' },
    } as never);

    const { invoices } = (await billing(owner, '/invoices')).json();
    expect(list.mock.calls[0]![0]).toMatchObject({ expand: ['data.payments'] });
    expect(charges).toHaveBeenCalledWith(
      expect.objectContaining({ customer: 'cus_1', created: { gte: sec(NOW - 40 * DAY) } }),
    );
    expect(
      Object.fromEntries(
        invoices.map((row: { id: string; refunded: number }) => [row.id, row.refunded]),
      ),
    ).toEqual({ in_refunded: 3700, in_noted: 1000, in_kept: 0 });
  });

  it('pages through Stripe and stops at the most the tab lists', async () => {
    const owner = await signup(app);
    await paying(owner);
    let served = 0;
    const list = vi.spyOn(fake.invoices, 'list').mockImplementation((() => {
      const data = Array.from({ length: 100 }, () => {
        served += 1;
        return invoice(owner.workspaceId, { id: `in_${served}` });
      });
      return Promise.resolve({ has_more: true, data });
    }) as never);
    vi.spyOn(fake.prices, 'retrieve').mockResolvedValue({
      recurring: { interval: 'month' },
    } as never);

    const { invoices, more } = (await billing(owner, '/invoices')).json();
    expect(invoices).toHaveLength(MAX_INVOICES);
    expect(more).toBe(true);
    expect(list).toHaveBeenCalledTimes(3);
    expect(list.mock.calls[1]![0]).toMatchObject({ customer: 'cus_1', starting_after: 'in_100' });
  });
});

describe('cancelling and keeping the plan', () => {
  it('cancels at the end of the period, with the reason, once', async () => {
    const owner = await signup(app);
    await paying(owner);
    const retrieve = vi
      .spyOn(fake.subscriptions, 'retrieve')
      .mockResolvedValue(subscription() as never);
    const cancelled = subscription({
      cancel_at_period_end: true,
      cancellation_details: { feedback: 'too_expensive', comment: 'Only one location for now' },
    });
    const update = vi.spyOn(fake.subscriptions, 'update').mockResolvedValue(cancelled as never);

    const res = await billing(owner, '/cancel', {
      reason: 'too_expensive',
      comment: 'Only one location for now',
    });
    expect(res.statusCode).toBe(200);
    expect(update).toHaveBeenCalledWith('sub_1', {
      cancel_at_period_end: true,
      cancellation_details: { feedback: 'too_expensive', comment: 'Only one location for now' },
    });
    expect(res.json().plan).toMatchObject({ status: 'active', cancelAtPeriodEnd: true });
    // Replies can still be drafted until the plan ends.
    expect(res.json().canWrite).toBe(true);
    const audit = await prisma.auditLog.findFirst({ where: { action: 'billing.cancelled' } });
    expect(audit).toMatchObject({ actorUserId: owner.id, meta: { reason: 'too_expensive' } });

    // A second click finds it already cancelling and changes nothing.
    retrieve.mockResolvedValue(cancelled as never);
    expect((await billing(owner, '/cancel', {})).statusCode).toBe(200);
    expect(update).toHaveBeenCalledTimes(1);
    expect(await prisma.auditLog.count({ where: { action: 'billing.cancelled' } })).toBe(1);
  });

  it('logs a cancellation once, however our copy hears of it', async () => {
    const owner = await signup(app);
    await paying(owner);
    const update = vi.spyOn(fake.subscriptions, 'update');
    // Stripe took an earlier click, but our copy never saved it. The retry logs it, as the owner's.
    const retrieve = vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(
      subscription({
        cancel_at_period_end: true,
        cancellation_details: { feedback: 'unused' },
      }) as never,
    );
    expect((await billing(owner, '/cancel', { reason: 'unused' })).statusCode).toBe(200);
    expect(update).not.toHaveBeenCalled();
    // Stripe's webhook, or coming back from its page, finds nothing new.
    expect((await billing(owner, '/refresh', {})).statusCode).toBe(200);
    const cancels = await prisma.auditLog.findMany({ where: { action: 'billing.cancelled' } });
    expect(cancels).toHaveLength(1);
    expect(cancels[0]).toMatchObject({ actorUserId: owner.id, meta: { reason: 'unused' } });

    // Kept on Stripe's page: logged with nobody named, since it wasn't done here.
    retrieve.mockResolvedValue(subscription() as never);
    await billing(owner, '/refresh', {});
    await billing(owner, '/refresh', {});
    const resumes = await prisma.auditLog.findMany({ where: { action: 'billing.resumed' } });
    expect(resumes).toHaveLength(1);
    expect(resumes[0]!.actorUserId).toBeNull();
  });

  it('keeps a cancelled plan, whichever way it was set to stop', async () => {
    const owner = await signup(app);
    await paying(owner);
    const update = vi
      .spyOn(fake.subscriptions, 'update')
      .mockResolvedValue(subscription() as never);
    const retrieve = vi
      .spyOn(fake.subscriptions, 'retrieve')
      .mockResolvedValue(subscription({ cancel_at_period_end: true }) as never);

    const res = await billing(owner, '/resume', {});
    expect(res.statusCode).toBe(200);
    expect(update).toHaveBeenLastCalledWith('sub_1', { cancel_at_period_end: false });
    expect(res.json().plan.cancelAtPeriodEnd).toBe(false);
    // Our copy hadn't heard of the cancellation, so it is logged first, by nobody named.
    const history = await prisma.auditLog.findMany({
      where: { action: { in: ['billing.cancelled', 'billing.resumed'] } },
      orderBy: { action: 'asc' },
    });
    expect(history.map(({ action, actorUserId }) => [action, actorUserId])).toEqual([
      ['billing.cancelled', null],
      ['billing.resumed', owner.id],
    ]);

    // A stop date chosen in Stripe's dashboard is cleared instead.
    retrieve.mockResolvedValue(subscription({ cancel_at: sec(NOW + 5 * DAY) }) as never);
    await billing(owner, '/resume', {});
    expect(update).toHaveBeenLastCalledWith('sub_1', { cancel_at: '' });
  });

  it('says so when the plan has already ended, and shows it ended', async () => {
    const owner = await signup(app);
    await paying(owner);
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(
      subscription({ status: 'canceled', ended_at: sec(NOW - DAY) }) as never,
    );
    const update = vi.spyOn(fake.subscriptions, 'update');
    const res = await billing(owner, '/resume', {});
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('plan_ended');
    expect(update).not.toHaveBeenCalled();
    const row = await prisma.subscription.findUniqueOrThrow({
      where: { workspaceId: owner.workspaceId },
    });
    expect(row.status).toBe('canceled');
  });

  it('turns away a workspace with no plan, and a reason Stripe would not know', async () => {
    const owner = await signup(app);
    expect((await billing(owner, '/cancel', {})).json().error.code).toBe('no_plan');
    await paying(owner);
    expect((await billing(owner, '/cancel', { reason: 'because' })).statusCode).toBe(400);
  });

  it('reports a Stripe failure as one, without changing our copy', async () => {
    const owner = await signup(app);
    await paying(owner);
    vi.spyOn(fake.subscriptions, 'retrieve').mockResolvedValue(subscription() as never);
    vi.spyOn(fake.subscriptions, 'update').mockRejectedValue(
      new Stripe.errors.StripeAPIError({ message: 'Stripe is down' }),
    );
    const res = await billing(owner, '/cancel', {});
    expect(res.statusCode).toBe(502);
    expect(res.json().error.code).toBe('stripe_unavailable');
    const row = await prisma.subscription.findUniqueOrThrow({
      where: { workspaceId: owner.workspaceId },
    });
    expect(row.cancelAtPeriodEnd).toBe(false);
  });
});

describe("opening Stripe's page on one task", () => {
  it('goes straight to changing the card, or switching plan, and comes back', async () => {
    const owner = await signup(app);
    await paying(owner);
    const create = vi
      .spyOn(fake.billingPortal.sessions, 'create')
      .mockResolvedValue({ url: 'https://billing.stripe.com/p/session/test_1' } as never);
    const back = {
      type: 'redirect',
      redirect: { return_url: `${env.APP_URL}/settings?tab=billing&from=portal` },
    };

    await billing(owner, '/portal', { flow: 'payment_method' });
    expect(create.mock.calls[0]![0]).toMatchObject({
      customer: 'cus_1',
      flow_data: { type: 'payment_method_update', after_completion: back },
    });
    await billing(owner, '/portal', { flow: 'switch_plan' });
    expect(create.mock.calls[1]![0]).toMatchObject({
      flow_data: {
        type: 'subscription_update',
        subscription_update: { subscription: 'sub_1' },
        after_completion: back,
      },
    });
    // A page from before flows existed sends no body, and gets the home page.
    const res = await call('POST', `/workspaces/${owner.workspaceId}/billing/portal`, owner);
    expect(res.statusCode).toBe(200);
    expect(create.mock.calls[2]![0]).not.toHaveProperty('flow_data');
  });

  it("opens the home page when Stripe won't open the task", async () => {
    const owner = await signup(app);
    await paying(owner);
    const create = vi
      .spyOn(fake.billingPortal.sessions, 'create')
      .mockRejectedValueOnce(new Error('This subscription cannot be updated'))
      .mockResolvedValue({ url: 'https://billing.stripe.com/p/session/home' } as never);
    const res = await billing(owner, '/portal', { flow: 'switch_plan' });
    expect(res.json().url).toBe('https://billing.stripe.com/p/session/home');
    expect(create.mock.calls[1]![0]).not.toHaveProperty('flow_data');
  });

  it('says Stripe could not be reached when its page cannot be opened', async () => {
    const owner = await signup(app);
    await paying(owner);
    const down = () => new Stripe.errors.StripeAPIError({ message: 'Stripe is down' });
    vi.spyOn(fake.billingPortal.sessions, 'create').mockRejectedValue(down());
    for (const flow of [undefined, 'payment_method']) {
      const res = await billing(owner, '/portal', flow ? { flow } : {});
      expect(res.statusCode).toBe(502);
      expect(res.json().error.code).toBe('stripe_unavailable');
    }
    vi.mocked(fake.billingPortal.configurations.list).mockRejectedValue(down());
    expect((await billing(owner, '/portal', {})).statusCode).toBe(502);
  });

  it('has no plan to switch before one is chosen', async () => {
    const owner = await signup(app);
    await prisma.subscription.create({
      data: { workspaceId: owner.workspaceId, stripeCustomerId: 'cus_1' },
    });
    const res = await billing(owner, '/portal', { flow: 'switch_plan' });
    expect(res.statusCode).toBe(409);
  });
});
