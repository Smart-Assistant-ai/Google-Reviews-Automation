import { describe, expect, it } from 'vitest';
import { rulesPlan } from '../../src/modules/billing/limits';
import { ALL_LOOKUP_KEYS, planOfPrice } from '../../src/modules/billing/stripe';

describe('planOfPrice', () => {
  it('reads the plan stripe:setup writes on each price', () => {
    expect(planOfPrice({ lookup_key: null, metadata: { app: 'replypilot', plan: 'scale' } })).toBe(
      'scale',
    );
  });

  it('knows a plan by its lookup key when the metadata was removed', () => {
    expect(planOfPrice({ lookup_key: 'replypilot_growth_year_v2', metadata: {} })).toBe('growth');
  });

  it('takes a custom deal made by hand from its metadata', () => {
    expect(planOfPrice({ lookup_key: null, metadata: { app: 'replypilot', plan: 'custom' } })).toBe(
      'custom',
    );
  });

  it('calls the single price sold before plans the early plan', () => {
    expect(
      planOfPrice({ lookup_key: 'replypilot_month_v1', metadata: { app: 'replypilot' } }),
    ).toBe('early');
  });

  it('still recognises every price ReplyPilot has had', () => {
    expect(ALL_LOOKUP_KEYS).toEqual(
      expect.arrayContaining([
        'replypilot_month_v1',
        'replypilot_year_v1',
        'replypilot_small_business_month_v2',
        'replypilot_scale_year_v2',
      ]),
    );
    expect(ALL_LOOKUP_KEYS).toHaveLength(8);
  });
});

describe('rulesPlan', () => {
  it('limits nothing with billing off or for staff', () => {
    expect(rulesPlan('free', 'small_business')).toBeNull();
    expect(rulesPlan('staff', null)).toBeNull();
  });

  it('gives the trial Scale, and a plan chosen during it its own rules', () => {
    expect(rulesPlan('trial', null)).toBe('scale');
    expect(rulesPlan('active', 'small_business')).toBe('small_business');
  });

  it('treats a live plan saved before plans as the early one', () => {
    expect(rulesPlan('active', null)).toBe('early');
    expect(rulesPlan('past_due', null)).toBe('early');
  });

  it('keeps the last plan once it lapses, or the smallest without one', () => {
    expect(rulesPlan('lapsed', 'growth')).toBe('growth');
    expect(rulesPlan('lapsed', null)).toBe('small_business');
  });
});
