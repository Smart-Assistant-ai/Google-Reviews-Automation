import type { PlanId } from '@replypilot/shared';

// What each plan includes, from the Plans tab of the "Reply Pilot Updated Product Sheet". Lines
// marked `soon` are being built: they are shown as coming soon, never as included. Lines that need
// email, such as invitations, count as coming soon too on a server with email switched off.

// The plans shown side by side on the pricing page.
export type ShownPlan = Exclude<PlanId, 'early'>;
export const SHOWN_PLANS: ShownPlan[] = ['small_business', 'growth', 'scale', 'custom'];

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
  small_business: true,
  growth: true,
  scale: true,
  custom: true,
};
const growthUp: Record<ShownPlan, Cell> = { ...every, small_business: false };
const scaleUp: Record<ShownPlan, Cell> = { ...growthUp, growth: false };
const customOnly: Record<ShownPlan, Cell> = { ...scaleUp, scale: false };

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
          small_business: 'One for all locations',
          growth: 'One per location',
          scale: 'One per location',
          custom: 'One per location',
        },
        card: {
          small_business: 'Your reply voice: tone, sign-off, words to use or avoid',
          growth: 'A reply voice for each location',
        },
        lead: true,
      },
      {
        text: 'Business facts the AI can mention (services, offers, hours)',
        plans: growthUp,
        soon: true,
      },
      { text: 'Saved reply templates', plans: growthUp, soon: true },
      { text: 'Approve and post many replies at once', plans: growthUp, soon: true },
    ],
  },
  {
    title: 'Auto-posting',
    lines: [
      {
        text: 'Auto-post by star rating, e.g. post 4-5 stars, hold 1-3 for you',
        plans: growthUp,
        soon: true,
      },
      {
        text: 'Hold sensitive reviews for a person (legal, health, staff named)',
        plans: growthUp,
        soon: true,
      },
      { text: 'Wait before posting, or post only in business hours', plans: growthUp, soon: true },
    ],
  },
  {
    title: 'Alerts',
    lines: [
      { text: 'Email if Google access is lost', plans: every, needsEmail: true },
      { text: 'Email for every new review, flagged if negative', plans: every, soon: true },
      { text: 'Daily or weekly summary email', plans: growthUp, soon: true },
      { text: 'Managers get alerts for their own locations only', plans: growthUp, soon: true },
    ],
  },
  {
    title: 'Dashboard and reports',
    lines: [
      { text: 'Average rating, response rate and response time', plans: every },
      { text: 'Rating trend and reviews per week', plans: every },
      { text: 'What customers praise and complain about', plans: every },
      { text: 'All locations in one view, or one at a time', plans: every },
      { text: 'Compare locations side by side', plans: growthUp, soon: true },
      { text: 'Monthly AI summary with suggested actions', plans: scaleUp, soon: true },
      { text: 'Download reports (CSV and PDF)', plans: scaleUp, soon: true },
    ],
  },
  {
    title: 'Team',
    lines: [
      {
        text: 'Users',
        plans: {
          small_business: '1 (the owner)',
          growth: 'Up to 10',
          scale: 'Up to 25',
          custom: 'To fit your team',
        },
        card: {
          small_business: '1 user (the owner)',
          growth: 'Up to 10 users',
          scale: 'Up to 25 users',
          custom: 'Users to fit your team',
        },
        lead: true,
      },
      { text: 'Invite people by email', plans: growthUp, needsEmail: true },
      { text: 'Roles: owner, admin and member', plans: growthUp, needsEmail: true },
      { text: 'Managers see only the locations they are given', plans: growthUp, needsEmail: true },
      { text: 'Activity log: who replied, edited or invited whom', plans: growthUp },
      {
        text: 'Approval step: staff write the reply, a manager approves it',
        plans: growthUp,
        soon: true,
      },
    ],
  },
  {
    title: 'Get more reviews',
    lines: [
      { text: 'Review link and QR code to share with customers', plans: every, soon: true },
      { text: 'Review requests by email, with one reminder', plans: scaleUp, soon: true },
      {
        text: 'Review requests by SMS',
        plans: { ...scaleUp, scale: 'Paid add-on', custom: 'By agreement' },
        soon: true,
        card: { scale: 'Review requests by SMS, as a paid add-on', custom: null },
      },
    ],
  },
  {
    title: 'Billing and support',
    lines: [
      {
        text: 'Free trial, no card needed',
        plans: { ...every, custom: 'By agreement' },
        card: { custom: null },
      },
      {
        text: 'Yearly billing with two months free',
        plans: { ...every, custom: 'By agreement' },
        card: { custom: null },
      },
      { text: 'Email support', plans: every },
      { text: 'Priority support and a setup call', plans: scaleUp, soon: true },
      { text: 'Dedicated account manager', plans: customOnly },
      { text: 'Own contract, price and invoice billing', plans: customOnly },
    ],
  },
];

// Whether a line is available now on this server.
export const isLive = (line: CatalogLine, emails: boolean) =>
  !line.soon && (!line.needsEmail || emails);

// The plan before this one, whose lines a card says it includes rather than repeating them.
export const PREVIOUS: Record<ShownPlan, ShownPlan | null> = {
  small_business: null,
  growth: 'small_business',
  scale: 'growth',
  custom: 'scale',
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
        (cell === line.plans.growth ? line.card?.growth : undefined) ??
        (cell === line.plans.small_business ? line.card?.small_business : undefined);
      if (own) return own;
      return typeof cell === 'string' ? `${line.text}: ${cell.toLowerCase()}` : line.text;
    });
}

// The early plan, sold before these four, has everything Growth has.
export const shownPlan = (plan: PlanId): ShownPlan => (plan === 'early' ? 'growth' : plan);
