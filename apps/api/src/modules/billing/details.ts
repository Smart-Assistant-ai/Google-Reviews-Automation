import type {
  BillingInterval,
  BillingInvoice,
  InvoiceKind,
  InvoiceList,
  InvoiceState,
  PlanDetails,
  SavedPaymentMethod,
} from '@replypilot/shared';
import * as Sentry from '@sentry/node';
import type Stripe from 'stripe';
import { HttpError } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import { billingOn, LIVE_STATUSES, ourItem } from './service';
import { APP_TAG, asInterval, intervalOfPrice, stripe, stripeCode, stripeFailed } from './stripe';

// The plan, card and invoices the Billing tab shows, read from Stripe each time rather than kept
// here: Stripe is where they change, by its own page, its retries and its renewals, and a copy
// kept here would only fall behind. Each workspace has its own Stripe customer, found from the
// workspace in our database and never from anything the browser sends.

// The most invoices listed. A monthly plan makes twelve a year, so this is twenty years' worth;
// anything older is on Stripe's page.
export const MAX_INVOICES = 240;

const iso = (seconds: number | null | undefined) =>
  seconds ? new Date(seconds * 1000).toISOString() : null;

const NO_DETAILS: PlanDetails = {
  subscription: null,
  upcoming: null,
  paymentMethod: null,
  billingEmail: null,
  discount: null,
  payNowUrl: null,
};

async function stripeIds(workspaceId: string) {
  if (!billingOn()) throw new HttpError(409, 'Billing is switched off', 'billing_off');
  return prisma.subscription.findUnique({
    where: { workspaceId },
    select: {
      stripeCustomerId: true,
      stripeSubscriptionId: true,
      status: true,
      cancelAtPeriodEnd: true,
    },
  });
}

// A saved card, bank account or wallet, as the owner would recognise it.
export function describePaymentMethod(
  method: Stripe.PaymentMethod | Stripe.CustomerSource | string | null | undefined,
): SavedPaymentMethod | null {
  if (!method || typeof method === 'string') return null;
  const none = {
    brand: null,
    last4: null,
    expMonth: null,
    expYear: null,
    wallet: null,
    email: null,
  };
  // A card saved the old way, before Stripe had payment methods.
  if (method.object === 'card') {
    return {
      ...none,
      type: 'card',
      brand: method.brand.toLowerCase(),
      last4: method.last4,
      expMonth: method.exp_month,
      expYear: method.exp_year,
    };
  }
  if (method.object !== 'payment_method') return { ...none, type: method.object };
  switch (method.type) {
    case 'card':
      return {
        ...none,
        type: 'card',
        brand: method.card?.brand ?? null,
        last4: method.card?.last4 ?? null,
        expMonth: method.card?.exp_month ?? null,
        expYear: method.card?.exp_year ?? null,
        wallet: method.card?.wallet?.type ?? null,
      };
    case 'link':
      return { ...none, type: 'link', email: method.link?.email ?? null };
    case 'us_bank_account':
      return {
        ...none,
        type: 'us_bank_account',
        brand: method.us_bank_account?.bank_name ?? null,
        last4: method.us_bank_account?.last4 ?? null,
      };
    case 'sepa_debit':
      return { ...none, type: 'sepa_debit', last4: method.sepa_debit?.last4 ?? null };
    default:
      return { ...none, type: method.type };
  }
}

function describeDiscount(discounts: Array<string | Stripe.Discount>): PlanDetails['discount'] {
  const discount = discounts.find((found): found is Stripe.Discount => typeof found !== 'string');
  const coupon = discount?.source?.coupon;
  if (!discount || !coupon || typeof coupon === 'string') return null;
  return {
    name: coupon.name ?? null,
    percentOff: coupon.percent_off ?? null,
    amountOff: coupon.amount_off ?? null,
    currency: coupon.currency ?? null,
    endsAt: iso(discount.end),
  };
}

// Stripe's draft of the next invoice, or nothing when it has none, such as for a cancelled plan.
// A failure here leaves the rest of the page working.
async function previewNext(customer: string, subscription: string) {
  try {
    return await stripe().invoices.createPreview({ customer, subscription });
  } catch (err) {
    if (stripeCode(err) !== 'invoice_upcoming_none') {
      Sentry.captureException(err, {
        extra: { what: 'Previewing the next invoice', subscription },
      });
    }
    return null;
  }
}

// Whether Stripe will charge for the plan again.
const renews = (sub: Stripe.Subscription) =>
  LIVE_STATUSES.includes(sub.status) && !sub.cancel_at_period_end && !sub.cancel_at;

// The next charge as Stripe will make it: when the trial or the period ends, after any discount,
// credit or prorated change. Nothing for a plan that won't charge again.
function nextCharge(
  sub: Stripe.Subscription,
  preview: Stripe.Invoice | null,
): PlanDetails['upcoming'] {
  if (!preview || !renews(sub)) return null;
  const periodEnd = ourItem(sub)?.current_period_end;
  return {
    amount: preview.amount_due,
    currency: preview.currency,
    date: iso(periodEnd ?? preview.next_payment_attempt),
  };
}

export async function planDetails(workspaceId: string): Promise<PlanDetails> {
  const ids = await stripeIds(workspaceId);
  if (!ids) return NO_DETAILS;
  const subscriptionId = ids.stripeSubscriptionId;
  let customer: Stripe.Customer | Stripe.DeletedCustomer;
  let sub: Stripe.Subscription | null;
  let preview: Stripe.Invoice | null;
  // Asked for alongside the rest, so the page waits for one round of Stripe calls rather than two.
  // Our copy says whether there will be a next charge; the plan read below has the final word.
  const charging =
    subscriptionId && LIVE_STATUSES.includes(ids.status ?? '') && !ids.cancelAtPeriodEnd;
  try {
    [customer, sub, preview] = await Promise.all([
      stripe().customers.retrieve(ids.stripeCustomerId, {
        expand: ['invoice_settings.default_payment_method', 'default_source'],
      }),
      subscriptionId
        ? stripe().subscriptions.retrieve(subscriptionId, {
            expand: ['default_payment_method', 'discounts.source.coupon', 'latest_invoice'],
          })
        : null,
      charging ? previewNext(ids.stripeCustomerId, subscriptionId) : null,
    ]);
  } catch (err) {
    throw stripeFailed(err, 'Reading the plan for the Billing tab');
  }
  // Our copy had the plan stopping, but Stripe has it renewing, such as one kept on Stripe's page a
  // moment ago, before its webhook arrived. The next charge is asked for now instead.
  if (!charging && subscriptionId && sub && renews(sub)) {
    preview = await previewNext(ids.stripeCustomerId, subscriptionId);
  }
  if (customer.deleted) return NO_DETAILS;
  const item = sub ? ourItem(sub) : undefined;
  const latest = sub?.latest_invoice;
  // Stripe uses the plan's own card first, then the customer's default, as here.
  const paymentMethod =
    describePaymentMethod(sub?.default_payment_method) ??
    describePaymentMethod(customer.invoice_settings?.default_payment_method) ??
    describePaymentMethod(customer.default_source);
  return {
    subscription:
      sub && item
        ? {
            status: sub.status,
            interval: asInterval(item.price.recurring?.interval),
            quantity: item.quantity ?? null,
            startedAt: iso(sub.start_date)!,
            periodStart: iso(item.current_period_start),
            periodEnd: iso(item.current_period_end),
            trialEndsAt: iso(sub.trial_end),
            cancelAt:
              iso(sub.cancel_at) ??
              (sub.cancel_at_period_end ? iso(item.current_period_end) : null),
            canceledAt: iso(sub.canceled_at),
            endedAt: iso(sub.ended_at),
          }
        : null,
    upcoming: sub && item ? nextCharge(sub, preview) : null,
    paymentMethod,
    billingEmail: customer.email ?? null,
    discount: sub ? describeDiscount(sub.discounts) : null,
    // A charge that failed can be paid at once on Stripe's own page, rather than waiting for its
    // next try.
    payNowUrl:
      latest &&
      typeof latest !== 'string' &&
      latest.status === 'open' &&
      latest.amount_remaining > 0
        ? (latest.hosted_invoice_url ?? null)
        : null,
  };
}

// Whether an invoice is ReplyPilot's. The Stripe account is shared, and another product could
// bill the same customer, so only invoices for a plan this workspace chose are listed, along with
// any made by hand in Stripe's dashboard and tagged app=replypilot.
function belongsTo(invoice: Stripe.Invoice, workspaceId: string): boolean {
  const plan = invoice.parent?.subscription_details?.metadata?.workspaceId;
  return plan === workspaceId || invoice.metadata?.app === APP_TAG;
}

function kindOf(reason: Stripe.Invoice.BillingReason | null): InvoiceKind {
  switch (reason) {
    case 'subscription_create':
      return 'new_plan';
    case 'subscription_cycle':
      return 'renewal';
    case 'subscription_update':
      return 'plan_change';
    default:
      return 'other';
  }
}

function stateOf(invoice: Stripe.Invoice): InvoiceState {
  switch (invoice.status) {
    case 'paid':
      return 'paid';
    case 'void':
      return 'void';
    case 'uncollectible':
      return 'unpaid';
    default:
      return invoice.attempted && invoice.amount_remaining > 0 ? 'failed' : 'due';
  }
}

const priceOf = (line: Stripe.InvoiceLineItem) => {
  const price = line.pricing?.price_details?.price;
  return typeof price === 'string' ? price : (price?.id ?? null);
};
const isProration = (line: Stripe.InvoiceLineItem) =>
  line.parent?.subscription_item_details?.proration === true;

// Every line of an invoice. A list of invoices carries only each one's first few lines, and an
// invoice holding many changes of location count has more, with the plan's own lines often last.
async function linesOf(invoice: Stripe.Invoice): Promise<Stripe.InvoiceLineItem[]> {
  const lines = [...(invoice.lines?.data ?? [])];
  let after = invoice.lines?.has_more ? lines.at(-1)?.id : undefined;
  while (after) {
    const page = await stripe().invoices.listLineItems(invoice.id, {
      limit: 100,
      starting_after: after,
    });
    lines.push(...page.data);
    after = page.has_more ? page.data.at(-1)?.id : undefined;
  }
  return lines;
}

// What the invoice was for: the plan itself, or for a prorated change, the plan as it became.
// Stripe gives a tiered price one line per tier (1 location at $19, 2 at $9), so the locations are
// the lines' quantities added up, for the same price and period.
function planLines(lines: Stripe.InvoiceLineItem[]): {
  line?: Stripe.InvoiceLineItem;
  locations: number | null;
} {
  const plan = lines.filter((line) => line.parent?.subscription_item_details);
  const line =
    plan.find((found) => !isProration(found)) ??
    [...plan].reverse().find((found) => found.amount > 0) ??
    plan[0] ??
    lines[0];
  if (!line) return { locations: null };
  const tiers = plan.filter(
    (other) =>
      priceOf(other) === priceOf(line) &&
      isProration(other) === isProration(line) &&
      other.period?.start === line.period?.start &&
      other.period?.end === line.period?.end &&
      // A prorated change credits the old plan and charges the new one; only the new one counts.
      (!isProration(line) || other.amount > 0 === line.amount > 0),
  );
  const locations = tiers.reduce((sum, tier) => sum + (tier.quantity ?? 0), 0);
  return { line, locations: tiers.length ? locations : (line.quantity ?? null) };
}

// The payments that settled an invoice, by the id Stripe's charges know them by.
function paymentIds(invoice: Stripe.Invoice): string[] {
  return (invoice.payments?.data ?? [])
    .filter((paid) => paid.status === 'paid')
    .map(({ payment }) => {
      const id = payment.payment_intent ?? payment.charge;
      return typeof id === 'string' ? id : (id?.id ?? null);
    })
    .filter((id): id is string => !!id);
}

// The money given back on each payment since `since`, keyed by payment. A refund made on the
// payment itself, rather than through a credit note, leaves the invoice as it was, so it is only
// seen on the charge.
async function refundsSince(customer: string, since: number): Promise<Map<string, number>> {
  const refunded = new Map<string, number>();
  for (let after: string | undefined; ;) {
    const page = await stripe().charges.list({
      customer,
      created: { gte: since },
      limit: 100,
      ...(after ? { starting_after: after } : {}),
    });
    for (const charge of page.data) {
      if (!charge.amount_refunded) continue;
      // An invoice names its payment by the payment intent, or by the charge for older payments.
      const intent = charge.payment_intent;
      const intentId = typeof intent === 'string' ? intent : intent?.id;
      for (const key of intentId ? [intentId, charge.id] : [charge.id]) {
        refunded.set(key, (refunded.get(key) ?? 0) + charge.amount_refunded);
      }
    }
    after = page.data.at(-1)?.id;
    if (!page.has_more || !after) return refunded;
  }
}

async function toInvoice(
  invoice: Stripe.Invoice,
  refunds: Map<string, number>,
): Promise<BillingInvoice> {
  const { line, locations } = planLines(await linesOf(invoice));
  const price = line ? priceOf(line) : null;
  const interval: BillingInterval | null = price ? await intervalOfPrice(price) : null;
  return {
    id: invoice.id,
    number: invoice.number,
    createdAt: iso(invoice.created)!,
    paidAt: iso(invoice.status_transitions?.paid_at),
    kind: kindOf(invoice.billing_reason),
    state: stateOf(invoice),
    interval,
    locations,
    periodStart: iso(line?.period?.start),
    periodEnd: iso(line?.period?.end),
    total: invoice.total,
    amountPaid: invoice.amount_paid,
    amountDue: invoice.status === 'void' ? 0 : invoice.amount_remaining,
    // A refund through a credit note shows on both the invoice and the charge, so the larger is
    // taken rather than the two added. A credit note alone also covers one refunded outside Stripe.
    refunded: Math.max(
      invoice.post_payment_credit_notes_amount ?? 0,
      paymentIds(invoice).reduce((sum, id) => sum + (refunds.get(id) ?? 0), 0),
    ),
    currency: invoice.currency,
    nextAttemptAt: invoice.status === 'open' ? iso(invoice.next_payment_attempt) : null,
    hostedUrl: invoice.hosted_invoice_url ?? null,
    pdfUrl: invoice.invoice_pdf ?? null,
  };
}

// The workspace's invoices, newest first. Drafts are left out: Stripe can still change them, and
// the owner never sees them in Stripe's emails either.
export async function invoiceHistory(workspaceId: string): Promise<InvoiceList> {
  const ids = await stripeIds(workspaceId);
  if (!ids) return { invoices: [], more: false };
  const found: Stripe.Invoice[] = [];
  let more = false;
  try {
    for (let after: string | undefined; ;) {
      const page = await stripe().invoices.list({
        customer: ids.stripeCustomerId,
        limit: 100,
        expand: ['data.payments'],
        ...(after ? { starting_after: after } : {}),
      });
      for (const invoice of page.data) {
        if (invoice.status === 'draft' || !belongsTo(invoice, workspaceId)) continue;
        if (found.length === MAX_INVOICES) more = true;
        else found.push(invoice);
      }
      after = page.data.at(-1)?.id;
      if (more || !page.has_more || !after) break;
    }
    // Refunds are only looked for when something was paid, and from the oldest invoice listed on.
    const paid = found.filter((invoice) => invoice.amount_paid > 0);
    const refunds = paid.length
      ? await refundsSince(ids.stripeCustomerId, Math.min(...paid.map((found) => found.created)))
      : new Map<string, number>();
    return {
      invoices: await Promise.all(found.map((invoice) => toInvoice(invoice, refunds))),
      more,
    };
  } catch (err) {
    throw stripeFailed(err, 'Listing invoices for the Billing tab');
  }
}
