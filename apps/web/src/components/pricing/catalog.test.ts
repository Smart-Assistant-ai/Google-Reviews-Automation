import { describe, expect, it } from 'vitest';
import { FEATURES, planAdds, planIncludes, previousPlan, SHOWN_PLANS, usersLine } from './catalog';

const texts = (lines: { text: string }[]) => lines.map((line) => line.text);

describe('the feature list', () => {
  it('keeps every line short enough for one line of a plan card', () => {
    for (const { text } of FEATURES) expect(text.length, text).toBeLessThanOrEqual(34);
  });

  it('keeps every plan to a handful of lines, with none said twice', () => {
    for (const plan of SHOWN_PLANS) expect(planAdds(plan, true).length).toBeLessThanOrEqual(7);
    expect(new Set(texts(FEATURES)).size).toBe(FEATURES.length);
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
      text: 'Auto-posting by star rating',
      soon: true,
    });
    expect(planAdds('basic', true)).toContainEqual({
      text: 'AI replies in your voice',
      soon: false,
    });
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
      expect.arrayContaining(['Up to 10 users', 'AI replies in your voice', 'Activity log']),
    );
    expect(lines).not.toContain('Auto-posting by star rating');
  });

  it('gives the early plan what Standard has, with no limit on users', () => {
    expect(planIncludes('early', true)).toEqual([
      'No limit on users',
      ...planIncludes('standard', true).slice(1),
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
