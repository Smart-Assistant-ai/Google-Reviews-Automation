import {
  SELF_SERVE_PLANS,
  planIdSchema,
  type BillingInterval,
  type PlanId,
  type SelfServePlan,
} from '@replypilot/shared';
import * as Sentry from '@sentry/node';
import Stripe from 'stripe';
import { env } from '../../config';
import { HttpError, OUTSIDE_SERVICE_FAILED } from '../../lib/errors';
import { waitAtMost } from '../../lib/wait';

// Prices are found by these keys, which `pnpm stripe:setup` gives them. A price change is a new
// price under a new key; people already subscribed stay on the old one until they are moved.
export const priceLookupKey = (plan: SelfServePlan, interval: BillingInterval) =>
  `replypilot_${plan}_${interval}_v2`;

// The single price sold before there were plans. Nothing new is sold on it, but plans bought on it
// carry on, so its keys still mark a subscription as ReplyPilot's.
export const EARLY_LOOKUP_KEYS: Record<BillingInterval, string> = {
  month: 'replypilot_month_v1',
  year: 'replypilot_year_v1',
};

// Every key a ReplyPilot price has had.
export const ALL_LOOKUP_KEYS: string[] = [
  ...Object.values(EARLY_LOOKUP_KEYS),
  ...SELF_SERVE_PLANS.flatMap((plan) =>
    (['month', 'year'] as const).map((interval) => priceLookupKey(plan, interval)),
  ),
];

// Which plan a price is for. stripe:setup writes it on each price; an enterprise deal's price, made by
// hand, says enterprise there too. A ReplyPilot price without it is the early single price.
export function planOfPrice(price: {
  lookup_key?: string | null;
  metadata?: Record<string, string> | null;
}): PlanId {
  const named = planIdSchema.safeParse(price.metadata?.plan);
  if (named.success) return named.data;
  const keyed = SELF_SERVE_PLANS.find((plan) =>
    (['month', 'year'] as const).some(
      (interval) => priceLookupKey(plan, interval) === price.lookup_key,
    ),
  );
  return keyed ?? 'early';
}

// Marks what belongs to ReplyPilot in a Stripe account that other products may share.
export const APP_TAG = 'replypilot';

let client: Stripe | null = null;
// Price ids by lookup key.
const priceIds = new Map<string, string>();
// Each price's interval, by id. A Stripe price never changes once made, so it is never forgotten.
// The lookup itself is kept, so invoices read together ask Stripe about each price only once.
const priceIntervals = new Map<string, Promise<BillingInterval | null>>();
let portalConfigId: string | undefined;
// The account's time zone and when Stripe was last asked, or when asking last failed.
let zone: { value: string | null; at: number; ok: boolean } | undefined;
// The question already on its way to Stripe, so pages opened together ask it once.
let zoneLookup: Promise<void> | null = null;

// The SDK pins the Stripe API version it was built for, so its types match what Stripe sends.
export function stripe(): Stripe {
  if (!client) {
    if (!env.STRIPE_SECRET_KEY) {
      throw new HttpError(503, 'Billing is not set up on this server', 'billing_off');
    }
    client = new Stripe(env.STRIPE_SECRET_KEY, {
      maxNetworkRetries: 2,
      appInfo: { name: 'ReplyPilot' },
    });
  }
  return client;
}

// Whether this server can call Stripe at all: it has a key, or a test has supplied a client.
export const stripeAvailable = () => client !== null || Boolean(env.STRIPE_SECRET_KEY);

// Tests swap in a client whose network calls are stubbed.
export function setStripeClient(next: Stripe | null): void {
  client = next;
  priceIds.clear();
  priceIntervals.clear();
  portalConfigId = undefined;
  zone = undefined;
  zoneLookup = null;
}

// The time zone set on the Stripe account. Its invoices, receipts and billing page date everything
// in it, so ReplyPilot's Billing tab shows the same days rather than ones a day apart. It hardly
// ever changes, so Stripe is asked once a day, or again after five minutes if asking failed. It only
// changes how dates read, so the Billing page waits two seconds for it at most. A slower answer
// still lands, for the next page.
export async function accountTimeZone(): Promise<string | null> {
  const keep = zone?.ok ? 24 * 3_600_000 : 5 * 60_000;
  if (zone && Date.now() - zone.at < keep) return zone.value;
  zoneLookup ??= (async () => {
    try {
      const account = await stripe().accounts.retrieveCurrent();
      zone = { value: account.settings?.dashboard?.timezone ?? null, at: Date.now(), ok: true };
    } catch (err) {
      // Dates then show in the owner's own zone, as before, which is better than no page.
      Sentry.captureException(err);
      zone = { value: zone?.value ?? null, at: Date.now(), ok: false };
    } finally {
      zoneLookup = null;
    }
  })();
  await waitAtMost(zoneLookup, 2_000);
  return zone?.value ?? null;
}

export async function priceId(plan: SelfServePlan, interval: BillingInterval): Promise<string> {
  const key = priceLookupKey(plan, interval);
  const known = priceIds.get(key);
  if (known) return known;
  const { data } = await stripe().prices.list({ lookup_keys: [key], active: true, limit: 1 });
  const price = data[0];
  if (!price) {
    throw new HttpError(
      503,
      'Plans are not set up in Stripe yet. Run pnpm --filter @replypilot/api stripe:setup.',
      'billing_not_set_up',
    );
  }
  priceIds.set(key, price.id);
  return price.id;
}

// Whether a price is charged monthly or yearly. Invoices name only the price, and the few prices
// ReplyPilot has had are each looked up once.
export const asInterval = (value: string | null | undefined): BillingInterval | null =>
  value === 'month' || value === 'year' ? value : null;

export function intervalOfPrice(id: string): Promise<BillingInterval | null> {
  const known = priceIntervals.get(id);
  if (known) return known;
  const lookup = stripe()
    .prices.retrieve(id)
    .then(({ recurring }) => asInterval(recurring?.interval));
  // A failed lookup is tried again next time.
  lookup.catch(() => priceIntervals.delete(id));
  priceIntervals.set(id, lookup);
  return lookup;
}

// A Stripe failure the owner can do nothing about but try again. It is reported, so one that
// keeps happening is noticed.
export function stripeFailed(err: unknown, what: string): HttpError {
  Sentry.captureException(err, { extra: { what } });
  return new HttpError(
    OUTSIDE_SERVICE_FAILED,
    "We couldn't reach Stripe just now. Please try again in a moment.",
    'stripe_unavailable',
  );
}

export const isStripeError = (err: unknown) => err instanceof Stripe.errors.StripeError;

// Stripe's code for a failure, such as resource_missing.
export const stripeCode = (err: unknown) => (err as { code?: string } | null)?.code;

// What switching between monthly and yearly on Stripe's portal does during the free trial. Stripe's
// default ends the trial and charges the new plan at once, which breaks the Billing tab's promise
// that nothing is charged until the trial ends. This keeps the trial going on the new plan.
export const TRIAL_ON_PLAN_CHANGE = 'continue_trial';

// The customer portal settings `stripe:setup` made. Without them Stripe uses the account's
// default settings, which another product may have chosen. Only a found id is remembered, so
// running stripe:setup while the server is up takes effect without a restart.
export async function portalConfiguration(): Promise<string | undefined> {
  if (!portalConfigId) {
    const { data } = await stripe().billingPortal.configurations.list({ active: true, limit: 100 });
    const config = data.find((found) => found.metadata?.app === APP_TAG);
    // Not remembered until it keeps the trial, so the next visit tries the fix again.
    if (config && !(await keepsTrial(config))) return config.id;
    portalConfigId = config?.id;
  }
  return portalConfigId;
}

// Settings made before ReplyPilot chose the trial behaviour are brought up to date the first time
// they're used, so a server already running needs no extra step. If Stripe refuses, the portal
// still opens, since the card and the invoices live there, and the failure is reported.
async function keepsTrial(config: Stripe.BillingPortal.Configuration): Promise<boolean> {
  const update = config.features?.subscription_update;
  if (!update?.enabled || update.trial_update_behavior === TRIAL_ON_PLAN_CHANGE) return true;
  try {
    await stripe().billingPortal.configurations.update(config.id, {
      features: { subscription_update: { trial_update_behavior: TRIAL_ON_PLAN_CHANGE } },
    });
    return true;
  } catch (err) {
    Sentry.captureException(err, {
      extra: { what: 'Keeping the free trial on plan changes in the portal', config: config.id },
    });
    return false;
  }
}

// Stripe fields that may hold an id or the expanded object.
export const idOf = (value: string | { id: string }): string =>
  typeof value === 'string' ? value : value.id;
