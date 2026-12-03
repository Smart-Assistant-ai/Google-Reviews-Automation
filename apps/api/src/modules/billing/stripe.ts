import type { BillingInterval } from '@replypilot/shared';
import * as Sentry from '@sentry/node';
import Stripe from 'stripe';
import { env } from '../../config';
import { HttpError } from '../../lib/errors';

// Prices are found by these keys, which `pnpm stripe:setup` gives them. A price change is a new
// price under a new key; people already subscribed stay on the old one until they are moved.
export const PRICE_LOOKUP_KEYS: Record<BillingInterval, string> = {
  month: 'replypilot_month_v1',
  year: 'replypilot_year_v1',
};

// Marks what belongs to ReplyPilot in a Stripe account that other products may share.
export const APP_TAG = 'replypilot';

let client: Stripe | null = null;
const priceIds = new Map<BillingInterval, string>();
let portalConfigId: string | undefined;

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
  portalConfigId = undefined;
}

export async function priceId(interval: BillingInterval): Promise<string> {
  const known = priceIds.get(interval);
  if (known) return known;
  const { data } = await stripe().prices.list({
    lookup_keys: [PRICE_LOOKUP_KEYS[interval]],
    active: true,
    limit: 1,
  });
  const price = data[0];
  if (!price) {
    throw new HttpError(
      503,
      'Plans are not set up in Stripe yet. Run pnpm --filter @replypilot/api stripe:setup.',
      'billing_not_set_up',
    );
  }
  priceIds.set(interval, price.id);
  return price.id;
}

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
