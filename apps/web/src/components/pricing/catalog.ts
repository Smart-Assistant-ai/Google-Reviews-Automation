import type { PlanId } from '@replypilot/shared';

// What each plan includes, from the Plans tab of the "Reply Pilot Updated Product Sheet". Lines
// marked `soon` are being built: they are shown as coming soon, never as included. Lines that need
// email, such as invitations, count as coming soon too on a server with email switched off.

// The plans shown side by side on the pricing page.
export type ShownPlan = Exclude<PlanId, 'early'>;
export const SHOWN_PLANS: ShownPlan[] = ['basic', 'standard', 'premium', 'enterprise'];

// true: included. false: not on this plan. A string: included, in the words given.
export type Cell = boolean | string;

export interface CatalogLine {
  text: string;
  plans: Record<ShownPlan, Cell>;
  soon?: boolean;
  needsEmail?: boolean;
  // What a plan card says instead of `text`. Null leaves the line off that card.
  card?: Partial<Record<ShownPlan, string | null>>;
  // Put first on a plan card.
  lead?: boolean;
}

export interface CatalogGroup {
  title: string;
  lines: CatalogLine[];
}

const every: Record<ShownPlan, Cell> = {
  basic: true,
  standard: true,
  premium: true,
  enterprise: true,
};
const standardUp: Record<ShownPlan, Cell> = { ...every, basic: false };
const premiumUp: Record<ShownPlan, Cell> = { ...standardUp, standard: false };
const enterpriseOnly: Record<ShownPlan, Cell> = { ...premiumUp, premium: false };

export const CATALOG: CatalogGroup[] = [
  {
    title: 'Reviews and AI replies',
    lines: [
      { text: 'Connect Google and import every location', plans: every },
      { text: 'New reviews pulled in automatically', plans: every },
      { text: 'An AI-written reply for every review', plans: every },
      { text: "Replies in the reviewer's language", plans: every },
      {
        text: 'Edit, get a new draft, or rewrite: shorter, more apologetic or more formal',
        plans: every,
      },
      { text: 'Post the reply to Google in one click', plans: every },
      {
        text: 'Reply voice: tone, sign-off, words to always or never use',
        plans: {
          basic: 'One for all locations',
          standard: 'One per location',
          premium: 'One per location',
          enterprise: 'One per location',
        },
        card: {
          basic: 'Your reply voice: tone, sign-off, words to use or avoid',
          standard: 'A reply voice for each location',
        },
        lead: true,
      },
      {
        text: 'Business facts the AI can mention (services, offers, hours)',
        plans: standardUp,
        soon: true,
      },
      { text: 'Saved reply templates', plans: standardUp, soon: true },
      { text: 'Approve and post many replies at once', plans: standardUp, soon: true },
    ],
  },
  {
    title: 'Auto-posting',
    lines: [
      {
        text: 'Auto-post by star rating, e.g. post 4-5 stars, hold 1-3 for you',
        plans: standardUp,
        soon: true,
      },
      {
        text: 'Hold sensitive reviews for a person (legal, health, staff named)',
        plans: standardUp,
        soon: true,
      },
      {
        text: 'Wait before posting, or post only in business hours',
        plans: standardUp,
        soon: true,
      },
    ],
  },
  {
    title: 'Alerts',
    lines: [
      { text: 'Email if Google access is lost', plans: every, needsEmail: true },
      { text: 'Email for every new review, flagged if negative', plans: every, soon: true },
      { text: 'Daily or weekly summary email', plans: standardUp, soon: true },
      { text: 'Managers get alerts for their own locations only', plans: standardUp, soon: true },
    ],
  },
  {
    title: 'Dashboard and reports',
    lines: [
      { text: 'Average rating, response rate and response time', plans: every },
      { text: 'Rating trend and reviews per week', plans: every },
      { text: 'What customers praise and complain about', plans: every },
      { text: 'All locations in one view, or one at a time', plans: every },
      { text: 'Compare locations side by side', plans: standardUp, soon: true },
      { text: 'Monthly AI summary with suggested actions', plans: premiumUp, soon: true },
      { text: 'Download reports (CSV and PDF)', plans: premiumUp, soon: true },
    ],
  },
  {
    title: 'Team',
    lines: [
      {
        text: 'Users',
        plans: {
          basic: '1 (the owner)',
          standard: 'Up to 10',
          premium: 'Up to 25',
          enterprise: 'To fit your team',
        },
        card: {
          basic: '1 user (the owner)',
          standard: 'Up to 10 users',
          premium: 'Up to 25 users',
          enterprise: 'Users to fit your team',
        },
        lead: true,
      },
      { text: 'Invite people by email', plans: standardUp, needsEmail: true },
      { text: 'Roles: owner, admin and member', plans: standardUp, needsEmail: true },
      {
        text: 'Managers see only the locations they are given',
        plans: standardUp,
        needsEmail: true,
      },
      { text: 'Activity log: who replied, edited or invited whom', plans: standardUp },
      {
        text: 'Approval step: staff write the reply, a manager approves it',
        plans: standardUp,
        soon: true,
      },
    ],
  },
  {
    title: 'Get more reviews',
    lines: [
      { text: 'Review link and QR code to share with customers', plans: every, soon: true },
      { text: 'Review requests by email, with one reminder', plans: premiumUp, soon: true },
      {
        text: 'Review requests by SMS',
        plans: { ...premiumUp, premium: 'Paid add-on', enterprise: 'By agreement' },
        soon: true,
        card: { premium: 'Review requests by SMS, as a paid add-on', enterprise: null },
      },
    ],
  },
  {
    title: 'Billing and support',
    lines: [
      {
        text: 'Free trial, no card needed',
        plans: { ...every, enterprise: 'By agreement' },
        card: { enterprise: null },
      },
      {
        text: 'Yearly billing with two months free',
        plans: { ...every, enterprise: 'By agreement' },
        card: { enterprise: null },
      },
      { text: 'Email support', plans: every },
      { text: 'Priority support and a setup call', plans: premiumUp, soon: true },
      { text: 'Dedicated account manager', plans: enterpriseOnly },
      { text: 'Own contract, price and invoice billing', plans: enterpriseOnly },
    ],
  },
];

// Whether a line is available now on this server.
export const isLive = (line: CatalogLine, emails: boolean) =>
  !line.soon && (!line.needsEmail || emails);

// The plan before this one, whose lines a card says it includes rather than repeating them.
export const PREVIOUS: Record<ShownPlan, ShownPlan | null> = {
  basic: null,
  standard: 'basic',
  premium: 'standard',
  enterprise: 'premium',
};

const has = (cell: Cell) => cell !== false;

// What a plan card lists: the lines new at this plan, or every line for the first plan, and
// whether each is here now or coming. A line whose words change from the plan before, such as the
// number of users, counts as new.
export function cardLines(plan: ShownPlan, emails: boolean) {
  const before = PREVIOUS[plan];
  const lines = CATALOG.flatMap((group) => group.lines)
    .filter((line) => {
      const cell = line.plans[plan];
      if (!has(cell) || line.card?.[plan] === null) return false;
      return !before || cell !== line.plans[before];
    })
    .sort((a, b) => Number(!!b.lead) - Number(!!a.lead));
  const label = (line: CatalogLine) => {
    const own = line.card?.[plan];
    if (own) return own;
    const cell = line.plans[plan];
    return typeof cell === 'string' ? `${line.text}: ${cell.toLowerCase()}` : line.text;
  };
  return {
    included: lines.filter((line) => isLive(line, emails)).map(label),
    soon: lines.filter((line) => !isLive(line, emails)).map(label),
  };
}

// Everything a plan includes now, the lines from smaller plans too, for a workspace already on it.
export function planIncludes(plan: ShownPlan, emails: boolean): string[] {
  return CATALOG.flatMap((group) => group.lines)
    .filter((line) => has(line.plans[plan]) && line.card?.[plan] !== null && isLive(line, emails))
    .sort((a, b) => Number(!!b.lead) - Number(!!a.lead))
    .map((line) => {
      const cell = line.plans[plan];
      // The card's words for the plan, or for the first plan that changed them.
      const own =
        line.card?.[plan] ??
        (cell === line.plans.standard ? line.card?.standard : undefined) ??
        (cell === line.plans.basic ? line.card?.basic : undefined);
      if (own) return own;
      return typeof cell === 'string' ? `${line.text}: ${cell.toLowerCase()}` : line.text;
    });
}

// The early plan, sold before these four, has everything Standard has.
export const shownPlan = (plan: PlanId): ShownPlan => (plan === 'early' ? 'standard' : plan);
