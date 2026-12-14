import {
  APP_NAME,
  PLANS,
  SELF_SERVE_PLANS,
  type BillingInterval,
  type PlanId,
} from '@replypilot/shared';
import Stripe from 'stripe';
import { env } from '../config';
import { APP_TAG, EARLY_LOOKUP_KEYS, priceLookupKey, stripe } from '../modules/billing/stripe';

// Sets up a Stripe account for the app. Run it once with the test key, and once with the live
// key at launch. Running it again leaves the prices alone and brings the names customers read up to date.
//   pnpm --filter @replypilot/api stripe:setup
//   pnpm --filter @replypilot/api stripe:setup --webhook-url https://your-domain/api/v1/billing/webhook
//
// It makes a product for each plan, with a monthly and a yearly price from the numbers in PLANS, a
// product for enterprise deals, and the customer portal settings. With --webhook-url it also adds the
// webhook endpoint and prints its signing secret, which Stripe shows only once.

const WEBHOOK_EVENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = [
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.paused',
  'customer.subscription.resumed',
  'invoice.paid',
  'invoice.payment_failed',
];

const DESCRIPTIONS: Record<Exclude<PlanId, 'early'>, string> = {
  basic: 'AI replies to Google reviews for one owner. Priced by connected location.',
  standard: 'AI replies to Google reviews for a team of up to 10. Priced by connected location.',
  premium: 'AI replies to Google reviews for a team of up to 25. Priced by connected location.',
  // Without both, the app doesn't take the price for its own, and the workspace gets no plan.
  enterprise: `A price agreed with ${APP_NAME}. Give each price the metadata app=${APP_TAG} and plan=enterprise.`,
};

// The products made before plans had none of this metadata, so each plan's product is told apart
// by its plan. Its name is what customers read at checkout and on invoices, so a product made under
// an older name is brought up to date.
async function findOrCreateProduct(
  client: Stripe,
  plan: Exclude<PlanId, 'early'>,
): Promise<Stripe.Product> {
  const name = `${APP_NAME} ${PLANS[plan].name}`;
  const description = DESCRIPTIONS[plan];
  for await (const product of client.products.list({ active: true, limit: 100 })) {
    if (product.metadata?.app !== APP_TAG || product.metadata?.plan !== plan) continue;
    if (product.name === name && product.description === description) return product;
    return client.products.update(product.id, { name, description });
  }
  return client.products.create({
    name,
    description,
    metadata: { app: APP_TAG, plan },
  });
}

// The product of the single price sold before plans. People still on it read its name on invoices.
async function renameEarlyProduct(client: Stripe): Promise<void> {
  const { data } = await client.prices.list({
    lookup_keys: Object.values(EARLY_LOOKUP_KEYS),
    expand: ['data.product'],
  });
  const product = data[0]?.product;
  if (!product || typeof product === 'string' || product.deleted) return;
  if (product.name === APP_NAME) return;
  await client.products.update(product.id, { name: APP_NAME });
  console.log(`Product: ${APP_NAME} (${product.id}), for plans bought before these`);
}

async function findOrCreatePrice(
  client: Stripe,
  product: Stripe.Product,
  plan: (typeof SELF_SERVE_PLANS)[number],
  interval: BillingInterval,
): Promise<{ price: Stripe.Price; created: boolean }> {
  const lookupKey = priceLookupKey(plan, interval);
  const { data } = await client.prices.list({ lookup_keys: [lookupKey], limit: 1 });
  if (data[0]) return { price: data[0], created: false };
  const rate = PLANS[plan].rates![interval];
  const price = await client.prices.create({
    product: product.id,
    currency: 'usd',
    lookup_key: lookupKey,
    nickname: `${APP_NAME} ${PLANS[plan].name} ${interval === 'year' ? 'yearly' : 'monthly'}`,
    recurring: { interval, usage_type: 'licensed' },
    billing_scheme: 'tiered',
    tiers_mode: 'graduated',
    // Graduated: the first location at its own price, every other at the lower one.
    tiers: [
      { up_to: 1, unit_amount: rate.first },
      { up_to: 'inf', unit_amount: rate.extra },
    ],
    metadata: { app: APP_TAG, plan },
  });
  return { price, created: true };
}

// Stripe's page keeps the card, the invoices and cancelling. Plans, and monthly or yearly, change
// in the app, which first checks the plan has enough places for the team and keeps the location count;
// Stripe's page would do neither.
const NO_PLAN_CHANGES = { enabled: false } as const;
const HEADLINE = `Manage your ${APP_NAME} plan`;

async function ensurePortal(client: Stripe): Promise<{ id: string; created: boolean }> {
  for await (const config of client.billingPortal.configurations.list({
    active: true,
    limit: 100,
  })) {
    if (config.metadata?.app !== APP_TAG) continue;
    // Settings made before plans let Stripe's page switch between monthly and yearly. That is
    // turned off, so every change goes through the app. The headline follows the product's name.
    if (
      config.features?.subscription_update?.enabled ||
      config.business_profile.headline !== HEADLINE
    ) {
      await client.billingPortal.configurations.update(config.id, {
        business_profile: { headline: HEADLINE },
        features: { subscription_update: NO_PLAN_CHANGES },
      });
    }
    return { id: config.id, created: false };
  }
  // Stripe wants public links here, so they are left out on a machine without one.
  const links = env.APP_URL.startsWith('https://')
    ? {
        privacy_policy_url: `${env.APP_URL}/privacy`,
        terms_of_service_url: `${env.APP_URL}/terms`,
      }
    : {};
  const config = await client.billingPortal.configurations.create({
    business_profile: { headline: HEADLINE, ...links },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ['email', 'name', 'address', 'tax_id'] },
      subscription_cancel: {
        enabled: true,
        mode: 'at_period_end',
        cancellation_reason: {
          enabled: true,
          options: ['too_expensive', 'missing_features', 'switched_service', 'unused', 'other'],
        },
      },
      subscription_update: NO_PLAN_CHANGES,
    },
    metadata: { app: APP_TAG },
  });
  return { id: config.id, created: true };
}

async function ensureWebhook(client: Stripe, url: string): Promise<void> {
  for await (const endpoint of client.webhookEndpoints.list({ limit: 100 })) {
    if (endpoint.url === url) {
      console.log(`Webhook for ${url} already exists (${endpoint.id}).`);
      console.log('Its signing secret is in the Stripe dashboard, under Developers, Webhooks.');
      if (endpoint.api_version !== Stripe.API_VERSION) {
        console.log(
          `It sends events in Stripe API version ${endpoint.api_version ?? 'the account default'}, ` +
            `but the app reads ${Stripe.API_VERSION}. Delete it in the dashboard and run this again.`,
        );
      }
      return;
    }
  }
  // Events arrive in the endpoint's API version. Pinning it to the SDK's version means they match
  // the fields the app reads, whatever version the Stripe account itself defaults to.
  const endpoint = await client.webhookEndpoints.create({
    url,
    api_version: Stripe.API_VERSION,
    enabled_events: WEBHOOK_EVENTS,
    description: `${APP_NAME} subscriptions`,
    metadata: { app: APP_TAG },
  });
  console.log(`Webhook created for ${url}.`);
  console.log(`Put this in the server's .env as STRIPE_WEBHOOK_SECRET: ${endpoint.secret}`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2).filter((arg) => arg !== '--');
  const webhookAt = args.indexOf('--webhook-url');
  const webhookUrl = webhookAt === -1 ? undefined : args[webhookAt + 1];
  if (webhookAt !== -1 && !webhookUrl?.startsWith('https://')) {
    console.log(
      'Usage: pnpm stripe:setup [--webhook-url https://your-domain/api/v1/billing/webhook]',
    );
    process.exitCode = 1;
    return;
  }

  if (!env.STRIPE_SECRET_KEY) {
    console.log('No Stripe key found. Add this line to apps/api/.env, then run this again:');
    console.log('  STRIPE_SECRET_KEY=sk_test_...   (Stripe dashboard, Developers, API keys)');
    process.exitCode = 1;
    return;
  }
  const client = stripe();
  const mode = env.STRIPE_SECRET_KEY?.includes('_live_') ? 'LIVE' : 'test';
  console.log(`Setting up ${APP_NAME} in Stripe (${mode} mode).`);

  for (const plan of SELF_SERVE_PLANS) {
    const product = await findOrCreateProduct(client, plan);
    console.log(`Product: ${product.name} (${product.id})`);
    for (const interval of ['month', 'year'] as const) {
      const { price, created } = await findOrCreatePrice(client, product, plan, interval);
      console.log(`  ${created ? 'Created' : 'Found'} ${interval}ly price ${price.id}`);
    }
  }
  const enterprise = await findOrCreateProduct(client, 'enterprise');
  console.log(`Product: ${enterprise.name} (${enterprise.id}), for prices agreed by hand`);
  await renameEarlyProduct(client);
  const portal = await ensurePortal(client);
  console.log(`${portal.created ? 'Created' : 'Found'} customer portal settings ${portal.id}`);
  if (webhookUrl) await ensureWebhook(client, webhookUrl);
  console.log('Done. Set BILLING_PROVIDER=stripe in the API .env to switch billing on.');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
