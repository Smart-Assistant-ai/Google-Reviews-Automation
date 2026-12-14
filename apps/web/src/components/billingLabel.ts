import { APP_NAME } from '@replypilot/shared';
import type { BillingStatus } from '@replypilot/shared';
import { billingDate } from './billingZone';
import { daysUntil, plural } from './format';

export interface BillingLabel {
  label: string;
  tone: 'primary' | 'warning' | 'error' | 'secondary';
  // A sentence for the hover, saying what happens next and who can act.
  hint: string;
}

// In Stripe's time zone, as on the Billing tab and the invoices.
const date = (iso: string) => billingDate(iso, { day: 'numeric', month: 'long' });

// What the sidebar says about the workspace's plan, so everyone can see whether it's on its free
// trial and for how long. Nothing is said with a paid plan in good standing or with billing off.
export function billingLabel(
  billing: BillingStatus,
  owner: boolean,
  now = Date.now(),
): BillingLabel | null {
  const ask = owner ? 'Choose a plan in Billing' : 'Ask the workspace owner to choose a plan';
  switch (billing.state) {
    case 'trial': {
      if (!billing.trialEndsAt) {
        return {
          label: 'Free trial',
          tone: 'primary',
          hint: 'This workspace is on its free trial.',
        };
      }
      const left = daysUntil(billing.trialEndsAt, now);
      return {
        // Under a day can still run into tomorrow, so it isn't called "today".
        label: left < 1 ? 'Free trial · last day' : `Free trial · ${plural(left, 'day')} left`,
        tone: left <= 3 ? 'warning' : 'primary',
        hint: `The free trial ends on ${date(billing.trialEndsAt)}. ${ask} to keep drafting and posting replies after that.`,
      };
    }
    case 'lapsed':
      return {
        label: billing.plan ? 'Plan ended' : 'Free trial ended',
        tone: 'error',
        hint: `Replies can't be drafted or posted until there's a plan. Reviews are all still here. ${ask}.`,
      };
    case 'past_due':
      return {
        label: 'Payment failed',
        tone: 'error',
        hint: owner
          ? 'Stripe will try the card again. Update it in Billing to be sure.'
          : 'Stripe will try the card again. The workspace owner can update it.',
      };
    case 'staff':
      return {
        label: 'Staff workspace',
        tone: 'secondary',
        hint: `Owned by ${APP_NAME} staff, so it never needs a plan.`,
      };
    default:
      return null;
  }
}
