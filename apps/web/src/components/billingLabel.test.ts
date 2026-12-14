import type { BillingStatus } from '@replypilot/shared';
import { describe, expect, it } from 'vitest';
import { billingLabel } from './billingLabel';

const now = Date.parse('2026-12-01T12:00:00Z');
const status = (fields: Partial<BillingStatus>): BillingStatus => ({
  state: 'trial',
  canWrite: true,
  trialEndsAt: null,
  locations: 1,
  timeZone: null,
  limits: {
    plan: 'premium',
    trial: true,
    users: 25,
    usersInWorkspace: 1,
    voicePerLocation: true,
    sentiment: true,
    activityLog: true,
    reportDownloads: true,
  },
  plan: null,
  ...fields,
});

describe('billingLabel', () => {
  it('counts down the free trial, and warns in its last three days', () => {
    const nine = billingLabel(status({ trialEndsAt: '2026-12-10T13:00:00Z' }), true, now);
    expect(nine).toMatchObject({ label: 'Free trial · 9 days left', tone: 'primary' });
    expect(nine?.hint).toContain('Choose a plan in Billing');

    const three = billingLabel(status({ trialEndsAt: '2026-12-04T13:00:00Z' }), true, now);
    expect(three).toMatchObject({ label: 'Free trial · 3 days left', tone: 'warning' });

    const one = billingLabel(status({ trialEndsAt: '2026-12-03T00:00:00Z' }), true, now);
    expect(one).toMatchObject({ label: 'Free trial · 1 day left', tone: 'warning' });

    const last = billingLabel(status({ trialEndsAt: '2026-12-01T20:00:00Z' }), false, now);
    expect(last).toMatchObject({ label: 'Free trial · last day', tone: 'warning' });
    expect(last?.hint).toContain('Ask the workspace owner');
  });

  it('says when the trial or the plan has ended, or a payment failed', () => {
    expect(billingLabel(status({ state: 'lapsed', canWrite: false }), true, now)?.label).toBe(
      'Free trial ended',
    );
    const ended = status({
      state: 'lapsed',
      canWrite: false,
      plan: {
        tier: 'standard',
        interval: 'month',
        quantity: 1,
        status: 'canceled',
        renewsAt: null,
        cancelAtPeriodEnd: false,
      },
    });
    expect(billingLabel(ended, true, now)?.label).toBe('Plan ended');
    expect(billingLabel(status({ state: 'past_due' }), true, now)).toMatchObject({
      label: 'Payment failed',
      tone: 'error',
    });
  });

  it('names a staff workspace, and says nothing for a paid plan or with billing off', () => {
    expect(billingLabel(status({ state: 'staff' }), true, now)?.label).toBe('Staff workspace');
    expect(billingLabel(status({ state: 'active' }), true, now)).toBeNull();
    expect(billingLabel(status({ state: 'free' }), true, now)).toBeNull();
  });
});
