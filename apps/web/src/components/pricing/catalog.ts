import {
  APP_NAME,
  dollars,
  PLANS,
  SALES_EMAIL,
  type BillingInterval,
  type PlanFeature,
  type PlanId,
} from '@replypilot/shared';

// What each plan includes, boiled down from the Plans tab of the "Reply Pilot Updated Product
// Sheet" to the few things people choose a plan by. One line may stand for several rows of the
// sheet: "Auto-replies" covers star ratings, reviews held for a person and waiting times.
// What every review tool does, such as connecting Google, isn't listed.

// The plans a visitor sees, cheapest first. Each has everything in the ones before it.
export type ShownPlan = Exclude<PlanId, 'early'>;
export const SHOWN_PLANS: ShownPlan[] = ['basic', 'standard', 'premium', 'enterprise'];

export interface Feature {
  text: string;
  // The smallest plan that has it.
  from: ShownPlan;
  // The limit it goes by, which says which plans have it. Planned work has none yet.
  limit?: PlanFeature;
  // Being built: shown with a "Coming soon" tag, never as included.
  soon?: boolean;
  // Invitations go out by email, so on a server with email switched off this is coming soon too.
  needsEmail?: boolean;
}

// Keep each line to four or five words, so it fits one line of a plan card, tag included.
export const FEATURES: Feature[] = [
  { from: 'basic', text: 'AI replies in your voice' },
  { from: 'basic', text: 'Multilingual replies' },
  { from: 'basic', text: 'One-click posting to Google' },
  { from: 'basic', text: 'One inbox for all locations' },
  { from: 'basic', text: 'Ratings and trends' },
  { from: 'basic', text: 'New review alerts', soon: true },

  { from: 'standard', text: 'A voice for each location', limit: 'voicePerLocation' },
  { from: 'standard', text: 'Sentiment analysis', limit: 'sentiment' },
  { from: 'standard', text: 'Team roles and permissions', needsEmail: true },
  { from: 'standard', text: 'Auto-replies', soon: true },
  { from: 'standard', text: 'Reply templates', soon: true },
  { from: 'standard', text: 'Review QR code', soon: true },

  { from: 'premium', text: 'Activity log', limit: 'activityLog' },
  { from: 'premium', text: 'Download reports (CSV)', limit: 'reportDownloads' },
  { from: 'premium', text: 'Priority support' },
  { from: 'premium', text: 'Weekly summary emails', soon: true },
  { from: 'premium', text: 'AI summaries and actions', soon: true },
  { from: 'premium', text: 'Approval workflow', soon: true },
  { from: 'premium', text: 'Review requests', soon: true },

  { from: 'enterprise', text: 'Your own price and contract' },
  { from: 'enterprise', text: 'Dedicated account manager' },
  { from: 'enterprise', text: 'Invoice billing' },
];

// Whether a feature can be used now on this server.
export const isLive = (feature: Feature, emails: boolean) =>
  !feature.soon && (!feature.needsEmail || emails);

// The plan before this one, which a card names rather than repeating its features.
export const previousPlan = (plan: ShownPlan): ShownPlan | null =>
  SHOWN_PLANS[SHOWN_PLANS.indexOf(plan) - 1] ?? null;

// What a plan adds to the one before it: what works today first, then what is coming.
export function planAdds(plan: ShownPlan, emails: boolean): { text: string; soon: boolean }[] {
  return FEATURES.filter((feature) => feature.from === plan)
    .map((feature) => ({ text: feature.text, soon: !isLive(feature, emails) }))
    .sort((a, b) => Number(a.soon) - Number(b.soon));
}

// How many people a plan is for.
export function usersLine(plan: PlanId): string {
  const { users } = PLANS[plan];
  if (users === null) return plan === 'early' ? 'No limit on users' : 'Users to fit your team';
  return users === 1 ? '1 user' : `Up to ${users} users`;
}

// The two limits people compare plans by. A plan agreed by email has no published price for a
// location, so it says so rather than showing a number.
export function planFacts(
  plan: ShownPlan,
  interval: BillingInterval,
): { value: string; label: string }[] {
  const { users, rates } = PLANS[plan];
  return [
    {
      value: users === null ? 'No limit' : users === 1 ? '1' : `Up to ${users}`,
      label: users === 1 ? 'User' : 'Users',
    },
    {
      value: rates
        ? `+${dollars(rates[interval].extra)}/${interval === 'year' ? 'yr' : 'mo'}`
        : 'Custom',
      label: 'Each extra location',
    },
  ];
}

// The font size for a card's large figure: full size, or as much as fits the card's width when the
// amount is long, as a yearly total for many locations is. A character of the heading font is at
// most 0.6 of its size wide, so a line of them fits in 100 / 0.6 = 166% of the width, shared out.
export const amountSize = (amount: string) => `min(2.75rem, ${Math.floor(166 / amount.length)}cqi)`;

// Opens an email to sales about a plan that is agreed by email rather than paid for in the app.
export const salesLink = (plan: ShownPlan) =>
  `mailto:${SALES_EMAIL}?subject=${encodeURIComponent(`${APP_NAME} ${PLANS[plan].name} plan`)}`;

// Everything a workspace has today on its plan, the smaller plans' features included. The early
// plan, sold before these four, has what Standard has and every feature it was sold with.
export function planIncludes(plan: PlanId, emails: boolean): string[] {
  const rank = SHOWN_PLANS.indexOf(plan === 'early' ? 'standard' : plan);
  const has = ({ from, limit }: Feature) =>
    limit ? PLANS[plan][limit] : SHOWN_PLANS.indexOf(from) <= rank;
  return [
    usersLine(plan),
    ...FEATURES.filter((feature) => has(feature) && isLive(feature, emails)).map(
      (feature) => feature.text,
    ),
  ];
}
