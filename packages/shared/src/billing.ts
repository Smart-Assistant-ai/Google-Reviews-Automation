import { z } from 'zod';
import { planIdSchema, selfServePlanSchema } from './plans';

// The prices ReplyPilot charges, in US dollars. The Stripe prices are made from these numbers
// (pnpm --filter @replypilot/api stripe:setup), and the web app shows them, so both say the same.
// A business pays by the number of locations it connects: the first at one price, the next few
// at a lower one, and every one after that at the lowest.
export const PRICING = {
  trialDays: 14,
  firstLocation: 19,
  upToCutoff: 9,
  afterCutoff: 5,
  // The last location charged the middle price.
  cutoff: 10,
  // A year costs this many months.
  yearlyMonths: 10,
} as const;

// How long Stripe's payment page stays open. Stripe's own default is a day, which let a page left
// open overnight be paid the next morning, on a price and trial worked out the day before. After
// this the page says it has timed out, and the owner chooses a plan again here.
export const CHECKOUT_OPEN_MINUTES = 60;

// Stripe only holds the first charge for a trial end at least two days away. A plan chosen with
// less of the trial left starts, and is charged, at once. The hour over two days covers the time
// the owner can spend on Stripe's page, which closes after CHECKOUT_OPEN_MINUTES.
export const TRIAL_HOLD_MIN_HOURS = 49;

export const billingIntervalSchema = z.enum(['month', 'year']);
export type BillingInterval = z.infer<typeof billingIntervalSchema>;

// What a workspace pays for this many locations, in whole dollars.
export function planTotal(locations: number, interval: BillingInterval): number {
  const count = Math.max(1, Math.floor(locations));
  const middle = Math.min(count, PRICING.cutoff) - 1;
  const after = Math.max(0, count - PRICING.cutoff);
  const monthly = PRICING.firstLocation + middle * PRICING.upToCutoff + after * PRICING.afterCutoff;
  return interval === 'year' ? monthly * PRICING.yearlyMonths : monthly;
}

// free: billing is switched off on this server, so everything is allowed, as before billing.
// trial: inside the free trial. active: a paid plan, or one chosen during the trial that starts
// billing when the trial ends. past_due: a payment failed and Stripe is retrying; still allowed.
// lapsed: the trial ended or the plan stopped. The workspace can read but not draft or post.
// staff: owned by one of ReplyPilot's super admins, so it never needs a plan.
export const billingStateSchema = z.enum([
  'free',
  'trial',
  'active',
  'past_due',
  'lapsed',
  'staff',
]);
export type BillingState = z.infer<typeof billingStateSchema>;

// What a workspace may do on its plan now. The API enforces it; the app uses it to explain.
export const planLimitsSchema = z.object({
  // The plan whose rules apply: the one paid for, or the free trial's. Empty when nothing is
  // limited: billing is switched off on this server, or ReplyPilot staff own the workspace.
  plan: planIdSchema.nullable(),
  // In the free trial, which has every feature of TRIAL_PLAN.
  trial: z.boolean(),
  // People allowed, the owner included. Empty for no limit.
  users: z.number().int().nullable(),
  // People in the workspace now, counting invitations still waiting.
  usersInWorkspace: z.number().int(),
  voicePerLocation: z.boolean(),
  activityLog: z.boolean(),
});
export type PlanLimits = z.infer<typeof planLimitsSchema>;

export const billingStatusSchema = z.object({
  state: billingStateSchema,
  // Whether replies can be drafted and posted.
  canWrite: z.boolean(),
  // Empty while billing is switched off, before any trial has started.
  trialEndsAt: z.string().nullable(),
  // Locations connected now, which is what the plan charges for.
  locations: z.number().int(),
  // The Stripe account's time zone, such as America/Los_Angeles. Stripe's invoices, receipts and
  // billing page date everything in it, so the Billing tab does too. Empty with billing off, or
  // before Stripe has said, and then dates show in the browser's own zone.
  timeZone: z.string().nullable(),
  limits: planLimitsSchema,
  plan: z
    .object({
      // Which plan the price is for. Empty only for a plan Stripe hasn't confirmed yet.
      tier: planIdSchema.nullable(),
      interval: billingIntervalSchema.nullable(),
      // Locations Stripe is charging for. Brought in line with `locations` as soon as they change, or
      // at the next regular check if Stripe could not be reached then.
      quantity: z.number().int().nullable(),
      // Stripe's own word, such as active, trialing, past_due or canceled.
      status: z.string(),
      // When the plan next renews, or ends if it is cancelled.
      renewsAt: z.string().nullable(),
      cancelAtPeriodEnd: z.boolean(),
    })
    .nullable(),
});
export type BillingStatus = z.infer<typeof billingStatusSchema>;

// A page opened before there were plans sends no plan, and gets the one closest to what it showed.
export const checkoutBody = z.object({
  plan: selfServePlanSchema.default('small_business'),
  interval: billingIntervalSchema,
});
// A move to another plan, or between monthly and yearly, for a workspace that already pays.
export const changePlanBody = z.object({
  plan: selfServePlanSchema,
  interval: billingIntervalSchema,
});
export const confirmCheckoutBody = z.object({ sessionId: z.string().min(1).max(255) });
export const billingRedirectSchema = z.object({ url: z.string().url() });

// Stripe's page for one task, opened from the Billing tab: adding or changing the card, or
// switching between monthly and yearly. Without one, it opens on its home page.
export const portalFlowSchema = z.enum(['payment_method', 'switch_plan']);
export type PortalFlow = z.infer<typeof portalFlowSchema>;
export const portalBody = z.object({ flow: portalFlowSchema.optional() });

// Why the owner is cancelling, in Stripe's own words, so the answers show in Stripe's reports.
export const cancelReasonSchema = z.enum([
  'too_expensive',
  'missing_features',
  'switched_service',
  'unused',
  'too_complex',
  'low_quality',
  'customer_service',
  'other',
]);
export type CancelReason = z.infer<typeof cancelReasonSchema>;
export const cancelPlanBody = z.object({
  reason: cancelReasonSchema.optional(),
  comment: z.string().trim().max(500).optional(),
});

// A way to pay that Stripe keeps on file. Only what lets the owner recognise it: Stripe holds the
// card itself, and none of it reaches ReplyPilot.
export const paymentMethodSchema = z.object({
  // Stripe's word, such as card, link or us_bank_account.
  type: z.string(),
  // A card's network, such as visa or amex, or a bank account's bank.
  brand: z.string().nullable(),
  last4: z.string().nullable(),
  expMonth: z.number().int().nullable(),
  expYear: z.number().int().nullable(),
  // A card used through a wallet, such as apple_pay or google_pay.
  wallet: z.string().nullable(),
  // Link identifies a saved card by its email.
  email: z.string().nullable(),
});
export type SavedPaymentMethod = z.infer<typeof paymentMethodSchema>;

// Amounts are in cents, as Stripe gives them, with the currency beside them.
export const planDetailsSchema = z.object({
  // Empty until a plan is chosen.
  subscription: z
    .object({
      status: z.string(),
      interval: billingIntervalSchema.nullable(),
      quantity: z.number().int().nullable(),
      startedAt: z.string(),
      periodStart: z.string().nullable(),
      periodEnd: z.string().nullable(),
      // The end of the free trial the plan was chosen in, if it was.
      trialEndsAt: z.string().nullable(),
      // When a cancelled plan stops. Empty while it renews.
      cancelAt: z.string().nullable(),
      // When the owner cancelled it.
      canceledAt: z.string().nullable(),
      // When a plan that has stopped did so.
      endedAt: z.string().nullable(),
    })
    .nullable(),
  // The next charge, as Stripe will make it: after any discount, credit or prorated change.
  // Empty when nothing more will be charged, such as for a cancelled plan.
  upcoming: z
    .object({ amount: z.number().int(), currency: z.string(), date: z.string().nullable() })
    .nullable(),
  paymentMethod: paymentMethodSchema.nullable(),
  // Where Stripe sends receipts.
  billingEmail: z.string().nullable(),
  // A promotion code taken at checkout.
  discount: z
    .object({
      name: z.string().nullable(),
      percentOff: z.number().nullable(),
      amountOff: z.number().int().nullable(),
      currency: z.string().nullable(),
      endsAt: z.string().nullable(),
    })
    .nullable(),
  // A charge that didn't go through and can be paid now, on Stripe's own page.
  payNowUrl: z.string().url().nullable(),
});
export type PlanDetails = z.infer<typeof planDetailsSchema>;

// new_plan: the first invoice of a plan, $0 if it started in the free trial. renewal: a new month
// or year. plan_change: a prorated change, such as more locations or a switch to yearly.
export const invoiceKindSchema = z.enum(['new_plan', 'renewal', 'plan_change', 'other']);
export type InvoiceKind = z.infer<typeof invoiceKindSchema>;

// paid. due: not charged yet. failed: a charge was declined and Stripe will try again. unpaid:
// Stripe has stopped trying; it can still be paid by hand. void: cancelled, owed by nobody.
export const invoiceStateSchema = z.enum(['paid', 'due', 'failed', 'unpaid', 'void']);
export type InvoiceState = z.infer<typeof invoiceStateSchema>;

export const invoiceSchema = z.object({
  id: z.string(),
  number: z.string().nullable(),
  createdAt: z.string(),
  paidAt: z.string().nullable(),
  kind: invoiceKindSchema,
  state: invoiceStateSchema,
  interval: billingIntervalSchema.nullable(),
  // Locations charged for.
  locations: z.number().int().nullable(),
  // The time the invoice pays for.
  periodStart: z.string().nullable(),
  periodEnd: z.string().nullable(),
  total: z.number().int(),
  amountPaid: z.number().int(),
  // What is still owed.
  amountDue: z.number().int(),
  // Given back after payment, as a refund or credit.
  refunded: z.number().int(),
  currency: z.string(),
  // When Stripe next tries a failed charge.
  nextAttemptAt: z.string().nullable(),
  // Stripe's own page for the invoice, where it can be paid if due, and its PDF.
  hostedUrl: z.string().url().nullable(),
  pdfUrl: z.string().url().nullable(),
});
export type BillingInvoice = z.infer<typeof invoiceSchema>;

export const invoiceListSchema = z.object({
  invoices: z.array(invoiceSchema),
  // There are older invoices than these, on Stripe's page.
  more: z.boolean(),
});
export type InvoiceList = z.infer<typeof invoiceListSchema>;
