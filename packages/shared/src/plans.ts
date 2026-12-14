import { z } from 'zod';

// The plans ReplyPilot sells, from the "Reply Pilot Updated Product Sheet" (Plans tab). The Stripe
// prices are made from these numbers (pnpm --filter @replypilot/api stripe:setup), the API enforces
// the limits, and the web app shows both, so all three say the same.
//
// basic, standard and premium are chosen and paid for in the app. enterprise is agreed by email
// and set up by hand in Stripe. early is the single price sold before these plans: workspaces on it
// keep everything they had, at the price they signed up for, until they switch.
export const planIdSchema = z.enum(['basic', 'standard', 'premium', 'enterprise', 'early']);
export type PlanId = z.infer<typeof planIdSchema>;

// The plans an owner can choose in the app, cheapest first.
export const SELF_SERVE_PLANS = ['basic', 'standard', 'premium'] as const;
export const selfServePlanSchema = z.enum(SELF_SERVE_PLANS);
export type SelfServePlan = z.infer<typeof selfServePlanSchema>;

// What one plan costs for one billing period, in US cents: the first location at one price and
// every other at a lower one. A cutoff, used only by the early plan, charges `beyond` from the
// location after it.
export interface PlanRate {
  first: number;
  extra: number;
  cutoff?: number;
  beyond?: number;
}

export interface Plan {
  id: PlanId;
  name: string;
  // Who the plan is for, in a few words.
  forWho: string;
  // Empty for a plan agreed by email, whose price isn't published.
  rates: { month: PlanRate; year: PlanRate } | null;
  // People in the workspace, the owner included. Empty means no set limit.
  users: number | null;
  // A reply voice for each location, rather than one for all of them.
  voicePerLocation: boolean;
  // How customers feel, and the topics they praise and complain about.
  sentiment: boolean;
  // The record of who drafted, posted or changed what.
  activityLog: boolean;
  // The dashboard's numbers as a file. The browser makes it from what the dashboard already shows,
  // so only the app checks this one.
  reportDownloads: boolean;
}

// The features a plan either has or doesn't.
export type PlanFeature = 'voicePerLocation' | 'sentiment' | 'activityLog' | 'reportDownloads';

export const PLANS: Record<PlanId, Plan> = {
  basic: {
    id: 'basic',
    name: 'Basic',
    forWho: 'For owners who reply themselves.',
    rates: { month: { first: 1995, extra: 995 }, year: { first: 20000, extra: 9950 } },
    users: 1,
    voicePerLocation: false,
    sentiment: false,
    activityLog: false,
    reportDownloads: false,
  },
  standard: {
    id: 'standard',
    name: 'Standard',
    forWho: 'For teams and several locations.',
    rates: { month: { first: 4995, extra: 1495 }, year: { first: 50000, extra: 14950 } },
    users: 10,
    voicePerLocation: true,
    sentiment: true,
    activityLog: false,
    reportDownloads: false,
  },
  premium: {
    id: 'premium',
    name: 'Premium',
    forWho: 'For busy, growing businesses.',
    rates: { month: { first: 9995, extra: 2495 }, year: { first: 100000, extra: 24950 } },
    users: 25,
    voicePerLocation: true,
    sentiment: true,
    activityLog: true,
    reportDownloads: true,
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    forWho: 'For chains, franchises and agencies.',
    rates: null,
    users: null,
    voicePerLocation: true,
    sentiment: true,
    activityLog: true,
    reportDownloads: true,
  },
  early: {
    id: 'early',
    name: 'Early plan',
    forWho: 'For workspaces that chose a plan before these four.',
    rates: {
      month: { first: 1900, extra: 900, cutoff: 10, beyond: 500 },
      year: { first: 19000, extra: 9000, cutoff: 10, beyond: 5000 },
    },
    users: null,
    voicePerLocation: true,
    sentiment: true,
    activityLog: true,
    reportDownloads: true,
  },
};

// A free trial has every feature of this plan, so the owner can try the team tools before choosing.
export const TRIAL_PLAN: SelfServePlan = 'premium';

// The plan the page points to first.
export const POPULAR_PLAN: SelfServePlan = 'standard';

// Where a business asks about the Enterprise plan.
export const SALES_EMAIL = 'info@aiassistant.co';

// What a workspace pays for this many locations, in US cents. Empty for a plan agreed by email.
export function planCost(
  plan: PlanId,
  locations: number,
  interval: 'month' | 'year',
): number | null {
  const rate = PLANS[plan].rates?.[interval];
  if (!rate) return null;
  const count = Math.max(1, Math.floor(locations));
  const cutoff = rate.cutoff ?? Infinity;
  const middle = Math.min(count, cutoff) - 1;
  const after = Math.max(0, count - cutoff);
  return rate.first + middle * rate.extra + after * (rate.beyond ?? rate.extra);
}

// What paying yearly saves over twelve months, in US cents.
export function yearlySaving(plan: PlanId, locations: number): number {
  const month = planCost(plan, locations, 'month');
  const year = planCost(plan, locations, 'year');
  return month === null || year === null ? 0 : Math.max(0, month * 12 - year);
}

// A price for people to read: $200 for whole dollars, $19.95 otherwise.
export function dollars(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

// The plans an owner can choose that include a feature, for a message about it: "Standard and
// Premium plans". Taken from the plans, so renaming one, or moving a feature to another, never
// leaves the old words behind.
export function plansWith(feature: PlanFeature): string {
  const names = SELF_SERVE_PLANS.filter((id) => PLANS[id][feature]).map((id) => PLANS[id].name);
  return `${names.join(' and ')} plan${names.length === 1 ? '' : 's'}`;
}

// The cheapest plan with places for this many people.
export function smallestPlanFor(users: number): SelfServePlan | null {
  return SELF_SERVE_PLANS.find((id) => (PLANS[id].users ?? Infinity) >= users) ?? null;
}
