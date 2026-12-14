import { describe, expect, it } from 'vitest';
import {
  PLANS,
  dollars,
  planCost,
  plansWith,
  smallestPlanFor,
  yearlySaving,
  type PlanFeature,
} from '../src/plans';

// The prices on the Plans tab of the "Reply Pilot Updated Product Sheet", so the app charges what
// was agreed.
describe('planCost', () => {
  it.each([
    ['basic', 1, 1995],
    ['basic', 2, 2990],
    ['basic', 10, 10950],
    ['basic', 11, 11945],
    ['standard', 1, 4995],
    ['standard', 3, 7985],
    ['premium', 1, 9995],
    ['premium', 5, 19975],
  ] as const)('%s for %i locations is %i cents a month', (plan, locations, cents) => {
    expect(planCost(plan, locations, 'month')).toBe(cents);
  });

  it('charges the sheet yearly price for the first location and 10 months for each other', () => {
    expect(planCost('basic', 1, 'year')).toBe(20000);
    expect(planCost('standard', 1, 'year')).toBe(50000);
    expect(planCost('premium', 1, 'year')).toBe(100000);
    expect(planCost('standard', 2, 'year')).toBe(50000 + 14950);
  });

  it('charges for at least one location', () => {
    expect(planCost('standard', 0, 'month')).toBe(4995);
  });

  it('has no published price for an enterprise plan', () => {
    expect(planCost('enterprise', 3, 'month')).toBeNull();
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
    expect(PLANS.basic.users).toBe(1);
    expect(PLANS.standard.users).toBe(10);
    expect(PLANS.premium.users).toBe(25);
    expect(PLANS.enterprise.users).toBeNull();
  });

  // Which plans have a feature, smallest first.
  const having = (feature: PlanFeature) =>
    (['basic', 'standard', 'premium', 'enterprise'] as const).filter((id) => PLANS[id][feature]);

  it('add a voice per location and sentiment from Standard, and the activity log and reports from Premium', () => {
    expect(having('voicePerLocation')).toEqual(['standard', 'premium', 'enterprise']);
    expect(having('sentiment')).toEqual(['standard', 'premium', 'enterprise']);
    expect(having('activityLog')).toEqual(['premium', 'enterprise']);
    expect(having('reportDownloads')).toEqual(['premium', 'enterprise']);
  });

  it('leave everything on for plans bought before these', () => {
    expect(PLANS.early).toMatchObject({
      users: null,
      voicePerLocation: true,
      sentiment: true,
      activityLog: true,
      reportDownloads: true,
    });
  });

  it('point to the smallest plan with room for a team', () => {
    expect(smallestPlanFor(1)).toBe('basic');
    expect(smallestPlanFor(2)).toBe('standard');
    expect(smallestPlanFor(11)).toBe('premium');
    expect(smallestPlanFor(26)).toBeNull();
  });

  it('are named in messages about a feature they add', () => {
    expect(plansWith('voicePerLocation')).toBe('Standard and Premium plans');
    expect(plansWith('activityLog')).toBe('Premium plan');
  });

  it('save two months, or more, by paying yearly', () => {
    expect(yearlySaving('standard', 1)).toBe(4995 * 12 - 50000);
    expect(yearlySaving('enterprise', 1)).toBe(0);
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
