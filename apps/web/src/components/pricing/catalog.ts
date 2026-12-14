import { PLANS, type PlanId } from '@replypilot/shared';

// What each plan includes, boiled down from the Plans tab of the "Reply Pilot Updated Product
// Sheet" to the few things people choose a plan by. One line may stand for several rows of the
// sheet: "Auto-posting by star rating" covers its holds and waiting times too. What every review
// tool does, such as connecting Google, isn't listed.

// The plans a visitor sees, cheapest first. Each has everything in the ones before it.
export type ShownPlan = Exclude<PlanId, 'early'>;
export const SHOWN_PLANS: ShownPlan[] = ['basic', 'standard', 'premium', 'enterprise'];

export interface Feature {
  text: string;
  // The smallest plan that has it.
  from: ShownPlan;
  // Being built: shown with a "Coming soon" tag, never as included.
  soon?: boolean;
  // Invitations go out by email, so on a server with email switched off this is coming soon too.
  needsEmail?: boolean;
}

// Keep each line to about five words, so it fits one line of a plan card.
export const FEATURES: Feature[] = [
  { from: 'basic', text: 'AI replies in your voice' },
  { from: 'basic', text: "Replies in the customer's language" },
  { from: 'basic', text: 'One-click posting to Google' },
  { from: 'basic', text: 'One inbox for all locations' },
  { from: 'basic', text: 'Ratings and sentiment dashboard' },
  { from: 'basic', text: 'New review alerts', soon: true },
  { from: 'basic', text: 'Review link and QR code', soon: true },

  { from: 'standard', text: 'A voice for each location' },
  { from: 'standard', text: 'Team roles and permissions', needsEmail: true },
  { from: 'standard', text: 'Activity log' },
  { from: 'standard', text: 'Auto-posting by star rating', soon: true },
  { from: 'standard', text: 'Approval workflow', soon: true },
  { from: 'standard', text: 'Reply templates', soon: true },
  { from: 'standard', text: 'Summary emails', soon: true },

  { from: 'premium', text: 'Review request campaigns', soon: true },
  { from: 'premium', text: 'Monthly AI insights', soon: true },
  { from: 'premium', text: 'PDF and CSV reports', soon: true },
  { from: 'premium', text: 'Priority support', soon: true },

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

// Everything a workspace has today on its plan, the smaller plans' features included. The early
// plan, sold before these four, has what Standard has.
export function planIncludes(plan: PlanId, emails: boolean): string[] {
  const rank = SHOWN_PLANS.indexOf(plan === 'early' ? 'standard' : plan);
  return [
    usersLine(plan),
    ...FEATURES.filter(
      (feature) => SHOWN_PLANS.indexOf(feature.from) <= rank && isLive(feature, emails),
    ).map((feature) => feature.text),
  ];
}
