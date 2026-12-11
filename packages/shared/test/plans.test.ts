import { describe, expect, it } from 'vitest';
import { PLANS, dollars, planCost, smallestPlanFor, yearlySaving } from '../src/plans';

// The prices on the Plans tab of the "Reply Pilot Updated Product Sheet", so the app charges what
// was agreed.
describe('planCost', () => {
  it.each([
    ['small_business', 1, 1995],
    ['small_business', 2, 2990],
    ['small_business', 10, 10950],
    ['small_business', 11, 11945],
    ['growth', 1, 4995],
    ['growth', 3, 7985],
    ['scale', 1, 9995],
    ['scale', 5, 19975],
  ] as const)('%s for %i locations is %i cents a month', (plan, locations, cents) => {
    expect(planCost(plan, locations, 'month')).toBe(cents);
  });

  it('charges the sheet yearly price for the first location and 10 months for each other', () => {
    expect(planCost('small_business', 1, 'year')).toBe(20000);
    expect(planCost('growth', 1, 'year')).toBe(50000);
    expect(planCost('scale', 1, 'year')).toBe(100000);
    expect(planCost('growth', 2, 'year')).toBe(50000 + 14950);
  });

  it('charges for at least one location', () => {
    expect(planCost('growth', 0, 'month')).toBe(4995);
  });

  it('has no published price for a custom plan', () => {
    expect(planCost('custom', 3, 'month')).toBeNull();
  });

  it('keeps the early price exactly as it was sold', () => {
    expect(planCost('early', 1, 'month')).toBe(1900);
    expect(planCost('early', 10, 'month')).toBe(10000);
    expect(planCost('early', 15, 'month')).toBe(12500);
    expect(planCost('early', 10, 'year')).toBe(100000);
  });
});

describe('the plans', () => {
  it('get more users as they go up', () => {
    expect(PLANS.small_business.users).toBe(1);
    expect(PLANS.growth.users).toBe(10);
    expect(PLANS.scale.users).toBe(25);
    expect(PLANS.custom.users).toBeNull();
  });

  it('give a voice per location from Growth up', () => {
    expect(PLANS.small_business.voicePerLocation).toBe(false);
    expect(PLANS.growth.voicePerLocation).toBe(true);
  });

  it('point to the smallest plan with room for a team', () => {
    expect(smallestPlanFor(1)).toBe('small_business');
    expect(smallestPlanFor(2)).toBe('growth');
    expect(smallestPlanFor(11)).toBe('scale');
    expect(smallestPlanFor(26)).toBeNull();
  });

  it('save two months, or more, by paying yearly', () => {
    expect(yearlySaving('growth', 1)).toBe(4995 * 12 - 50000);
    expect(yearlySaving('custom', 1)).toBe(0);
  });
});

describe('dollars', () => {
  it('drops the cents from whole dollars', () => {
    expect(dollars(20000)).toBe('$200');
    expect(dollars(100000)).toBe('$1,000');
    expect(dollars(1995)).toBe('$19.95');
    expect(dollars(9950)).toBe('$99.50');
  });
});
