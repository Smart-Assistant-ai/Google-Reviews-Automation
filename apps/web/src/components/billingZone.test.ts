import { afterEach, describe, expect, it } from 'vitest';
import { billingDay, billingTimeZone, billingZoneName, setBillingTimeZone } from './billingZone';

afterEach(() => setBillingTimeZone(null));

describe('billing time zone', () => {
  it("gives days in Stripe's zone once the server has said which", () => {
    setBillingTimeZone('America/Los_Angeles');
    expect(billingDay('2026-12-04T02:00:00+05:30')).toBe('2026-12-03');
    expect(billingZoneName()).toMatch(/Pacific/);
  });

  it("ignores a zone this browser doesn't know, rather than breaking every date", () => {
    setBillingTimeZone('Not/AZone');
    expect(billingTimeZone()).toBeUndefined();
    expect(billingZoneName()).toBe('');
  });
});
