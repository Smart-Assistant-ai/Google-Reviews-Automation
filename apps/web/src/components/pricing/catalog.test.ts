import { APP_NAME, PLANS, SALES_EMAIL } from '@replypilot/shared';
import { describe, expect, it } from 'vitest';
import {
  amountSize,
  FEATURES,
  planAdds,
  planFacts,
  planIncludes,
  previousPlan,
  salesLink,
  SHOWN_PLANS,
  usersLine,
} from './catalog';

const texts = (lines: { text: string }[]) => lines.map((line) => line.text);

describe('the feature list', () => {
  it('keeps every line short enough for one line of a plan card', () => {
    for (const { text } of FEATURES) expect(text.length, text).toBeLessThanOrEqual(28);
  });

  it('keeps every plan to a handful of lines, with none said twice', () => {
    for (const plan of SHOWN_PLANS) expect(planAdds(plan, true).length).toBeLessThanOrEqual(7);
    expect(new Set(texts(FEATURES)).size).toBe(FEATURES.length);
  });

  it('puts each feature on the smallest plan whose limits allow it', () => {
    for (const { text, from, limit } of FEATURES) {
      if (limit)
        expect(
          SHOWN_PLANS.find((plan) => PLANS[plan][limit]),
          text,
        ).toBe(from);
    }
    // And says so for every one of them.
    expect(FEATURES.flatMap((feature) => feature.limit ?? []).sort()).toEqual([
      'activityLog',
      'reportDownloads',
      'sentiment',
      'voicePerLocation',
    ]);
  });
});

describe('planAdds', () => {
  it('lists what works today before what is coming', () => {
    for (const plan of SHOWN_PLANS) {
      const soon = planAdds(plan, true).map((line) => line.soon);
      expect(soon).toEqual([...soon].sort((a, b) => Number(a) - Number(b)));
    }
  });

  it('marks planned work as coming soon', () => {
    expect(planAdds('standard', true)).toContainEqual({
      text: 'Auto-replies',
      soon: true,
    });
    expect(planAdds('basic', true)).toContainEqual({
      text: 'AI replies in your voice',
      soon: false,
    });
  });

  it('offers priority support on Premium today', () => {
    expect(planAdds('premium', true)).toContainEqual({ text: 'Priority support', soon: false });
    expect(planIncludes('premium', true)).toContain('Priority support');
    expect(planIncludes('standard', true)).not.toContain('Priority support');
  });

  it('marks the team as coming soon while the server has email off', () => {
    const team = 'Team roles and permissions';
    expect(planAdds('standard', true)).toContainEqual({ text: team, soon: false });
    expect(planAdds('standard', false)).toContainEqual({ text: team, soon: true });
  });

  it('leaves out what the plan before already has', () => {
    expect(previousPlan('basic')).toBeNull();
    expect(previousPlan('standard')).toBe('basic');
    expect(texts(planAdds('standard', true))).not.toContain('AI replies in your voice');
  });
});

describe('planIncludes', () => {
  it('adds up the smaller plans, without anything still being built', () => {
    const lines = planIncludes('standard', true);
    expect(lines).toEqual(
      expect.arrayContaining(['Up to 10 users', 'AI replies in your voice', 'Sentiment analysis']),
    );
    expect(lines).not.toContain('Auto-replies');
    expect(lines).not.toContain('Activity log');
    expect(lines).not.toContain('Download reports (CSV)');
    expect(planIncludes('premium', true)).toEqual(
      expect.arrayContaining(['Activity log', 'Download reports (CSV)']),
    );
    expect(planIncludes('basic', true)).not.toContain('Sentiment analysis');
  });

  it('gives the early plan all it was sold with, and no limit on users', () => {
    expect(planIncludes('early', true)).toEqual([
      'No limit on users',
      ...planIncludes('standard', true).slice(1),
      'Activity log',
      'Download reports (CSV)',
    ]);
  });
});

describe('usersLine', () => {
  it('says how many people each plan is for', () => {
    expect(SHOWN_PLANS.map(usersLine)).toEqual([
      '1 user',
      'Up to 10 users',
      'Up to 25 users',
      'Users to fit your team',
    ]);
  });
});

describe('planFacts', () => {
  it('gives the user limit and the price of an extra location', () => {
    expect(planFacts('basic', 'month')).toEqual([
      { value: '1', label: 'User' },
      { value: '+$9.95/mo', label: 'Each extra location' },
    ]);
    expect(planFacts('premium', 'year')).toEqual([
      { value: 'Up to 25', label: 'Users' },
      { value: '+$249.50/yr', label: 'Each extra location' },
    ]);
  });

  it('gives no made-up numbers for a plan agreed by email', () => {
    expect(planFacts('enterprise', 'month')).toEqual([
      { value: 'No limit', label: 'Users' },
      { value: 'Custom', label: 'Each extra location' },
    ]);
  });
});

describe('amountSize', () => {
  it('lets a longer amount take a smaller share of its card, so it stays inside', () => {
    expect(amountSize('$19.95')).toBe('min(2.75rem, 27cqi)');
    expect(amountSize('$25,700.50')).toBe('min(2.75rem, 16cqi)');
  });
});

describe('salesLink', () => {
  it('opens an email to sales that names the product and the plan', () => {
    const link = new URL(salesLink('enterprise'));
    expect(link.protocol + link.pathname).toBe(`mailto:${SALES_EMAIL}`);
    expect(link.searchParams.get('subject')).toBe(`${APP_NAME} Enterprise plan`);
  });
});
