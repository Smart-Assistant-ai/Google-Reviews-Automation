import { describe, expect, it } from 'vitest';
import { CATALOG, cardLines, isLive } from './catalog';

const lines = CATALOG.flatMap((group) => group.lines);

describe('the plan catalogue', () => {
  it('gives every line a value for every plan', () => {
    for (const line of lines) {
      expect(Object.keys(line.plans).sort()).toEqual(
        ['custom', 'growth', 'scale', 'small_business'].sort(),
      );
    }
  });

  it('never takes a feature away on a bigger plan', () => {
    const order = ['small_business', 'growth', 'scale', 'custom'] as const;
    for (const line of lines) {
      const from = order.findIndex((plan) => line.plans[plan] !== false);
      if (from === -1) continue;
      for (const plan of order.slice(from)) expect(line.plans[plan], line.text).not.toBe(false);
    }
  });

  it('counts a line that needs email as coming soon while email is off', () => {
    const invite = lines.find((line) => line.text === 'Invite people by email')!;
    expect(isLive(invite, true)).toBe(true);
    expect(isLive(invite, false)).toBe(false);
  });
});

describe('cardLines', () => {
  it('starts Small Business with its one user and one voice, and keeps planned work apart', () => {
    const { included, soon } = cardLines('small_business', true);
    expect(included.slice(0, 2)).toEqual([
      'Your reply voice: tone, sign-off, words to use or avoid',
      '1 user (the owner)',
    ]);
    expect(included).toContain('An AI-written reply for every review');
    expect(included).not.toContain('Invite people by email');
    expect(soon).toContain('Review link and QR code to share with customers');
    expect(soon).not.toContain('An AI-written reply for every review');
  });

  it('lists only what Growth adds, with the team when email is on', () => {
    const { included, soon } = cardLines('growth', true);
    expect(included).toEqual(
      expect.arrayContaining([
        'A reply voice for each location',
        'Up to 10 users',
        'Invite people by email',
        'Activity log: who replied, edited or invited whom',
      ]),
    );
    expect(included).not.toContain('An AI-written reply for every review');
    expect(soon).toContain('Auto-post by star rating, e.g. post 4-5 stars, hold 1-3 for you');
  });

  it('moves the team to coming soon while email is off', () => {
    const { included, soon } = cardLines('growth', false);
    expect(included).not.toContain('Invite people by email');
    expect(soon).toContain('Invite people by email');
  });

  it("shows Custom's own terms, not the trial it agrees separately", () => {
    const { included } = cardLines('custom', true);
    expect(included).toEqual(
      expect.arrayContaining([
        'Users to fit your team',
        'Dedicated account manager',
        'Own contract, price and invoice billing',
      ]),
    );
    expect(included.join(' ')).not.toMatch(/trial/i);
  });
});
