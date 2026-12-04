import type { BillingInvoice } from '@replypilot/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { setBillingTimeZone } from '../../../components/billingZone';
import { NO_FILTER, filterInvoices, invoiceCsvRows, rangeBounds, summarize } from './history';

afterEach(() => setBillingTimeZone(null));

const NOW = new Date(2026, 11, 3, 12, 0, 0);

function invoice(fields: Partial<BillingInvoice> = {}): BillingInvoice {
  return {
    id: 'in_1',
    number: 'RP-0001',
    createdAt: new Date(2026, 10, 3, 9).toISOString(),
    paidAt: new Date(2026, 10, 3, 9).toISOString(),
    kind: 'renewal',
    state: 'paid',
    interval: 'month',
    locations: 3,
    periodStart: new Date(2026, 10, 3).toISOString(),
    periodEnd: new Date(2026, 11, 3).toISOString(),
    total: 3700,
    amountPaid: 3700,
    amountDue: 0,
    refunded: 0,
    currency: 'usd',
    nextAttemptAt: null,
    hostedUrl: 'https://invoice.stripe.com/i/1',
    pdfUrl: 'https://pay.stripe.com/invoice/1/pdf',
    ...fields,
  };
}

describe('filterInvoices', () => {
  const at = (year: number, month: number, date: number) =>
    invoice({
      id: `${year}-${month}-${date}`,
      createdAt: new Date(year, month, date, 10).toISOString(),
    });
  const rows = [at(2026, 11, 1), at(2026, 9, 1), at(2026, 0, 2), at(2025, 11, 31), at(2025, 0, 1)];
  const ids = (filter: Partial<typeof NO_FILTER>) =>
    filterInvoices(rows, { ...NO_FILTER, ...filter }, NOW).map((row) => row.id);

  it('keeps everything with no filter', () => {
    expect(ids({})).toHaveLength(5);
  });

  it('narrows to a range of dates', () => {
    expect(ids({ range: '30d' })).toEqual(['2026-11-1']);
    expect(ids({ range: '90d' })).toEqual(['2026-11-1', '2026-9-1']);
    expect(ids({ range: 'this_year' })).toEqual(['2026-11-1', '2026-9-1', '2026-0-2']);
    expect(ids({ range: 'last_year' })).toEqual(['2025-11-31', '2025-0-1']);
  });

  it('includes both ends of custom dates, whole days in local time', () => {
    expect(ids({ range: 'custom', from: '2025-12-31', to: '2026-01-02' })).toEqual([
      '2026-0-2',
      '2025-11-31',
    ]);
    expect(ids({ range: 'custom', from: '2026-10-01', to: '' })).toEqual(['2026-11-1', '2026-9-1']);
    expect(ids({ range: 'custom', from: '', to: '' })).toHaveLength(5);
  });

  it('narrows by status and by type', () => {
    const mixed = [
      invoice({ id: 'paid' }),
      invoice({ id: 'failed', state: 'failed', kind: 'plan_change' }),
    ];
    expect(
      filterInvoices(mixed, { ...NO_FILTER, state: 'failed' }, NOW).map((row) => row.id),
    ).toEqual(['failed']);
    expect(
      filterInvoices(mixed, { ...NO_FILTER, kind: 'renewal' }, NOW).map((row) => row.id),
    ).toEqual(['paid']);
  });

  it('leaves a range open where no date is given', () => {
    expect(rangeBounds({ ...NO_FILTER, range: 'all' }, NOW)).toEqual({
      from: null,
      to: null,
      fromDay: null,
      toDay: null,
    });
  });

  it("counts days in Stripe's time zone, as the table shows them", () => {
    setBillingTimeZone('America/Los_Angeles');
    // Early on the 4th in India is still the 3rd in California, where the invoice says the 3rd.
    const late = invoice({ id: 'late', createdAt: '2026-12-04T02:00:00+05:30' });
    const pick = (from: string, to: string) =>
      filterInvoices([late], { ...NO_FILTER, range: 'custom', from, to }, NOW).map((r) => r.id);
    expect(pick('2026-12-03', '2026-12-03')).toEqual(['late']);
    expect(pick('2026-12-04', '')).toEqual([]);
  });
});

describe('summarize', () => {
  it('adds up what was paid, less refunds, and how often charges went through', () => {
    const summary = summarize([
      invoice({ amountPaid: 3700 }),
      invoice({ amountPaid: 3700, refunded: 1000 }),
      invoice({ state: 'failed', amountPaid: 0, amountDue: 3700 }),
      invoice({ state: 'unpaid', amountPaid: 0, amountDue: 3700 }),
      // Not tried yet, a $0 trial invoice and a voided one: neither worked nor failed.
      invoice({ state: 'due', amountPaid: 0, amountDue: 3700 }),
      invoice({ kind: 'new_plan', total: 0, amountPaid: 0 }),
      invoice({ state: 'void', amountPaid: 0, amountDue: 0 }),
    ]);
    expect(summary).toEqual({
      paid: [{ currency: 'usd', amount: 6400 }],
      refunded: true,
      payments: 2,
      successRate: 50,
      owing: 3,
    });
  });

  it('has no success rate before anything was charged', () => {
    expect(summarize([invoice({ kind: 'new_plan', total: 0, amountPaid: 0 })]).successRate).toBe(
      null,
    );
    expect(summarize([])).toMatchObject({ paid: [], payments: 0, successRate: null, owing: 0 });
  });
});

describe('invoiceCsvRows', () => {
  it("dates rows in Stripe's time zone, like the invoices", () => {
    setBillingTimeZone('America/Los_Angeles');
    const [, row] = invoiceCsvRows([
      invoice({
        createdAt: '2026-12-04T02:00:00+05:30',
        paidAt: '2026-12-04T02:00:00+05:30',
        periodStart: '2026-12-04T02:00:00+05:30',
        periodEnd: '2026-12-18T02:00:00+05:30',
      }),
    ]);
    expect([row![1], row![5], row![6], row![13]]).toEqual([
      '2026-12-03',
      '2026-12-03',
      '2026-12-17',
      '2026-12-03',
    ]);
  });

  it('gives dollars, local dates and plain words, and no links', () => {
    const [header, row] = invoiceCsvRows([invoice({ refunded: 3700 })]);
    expect(header).toContain('Invoice number');
    expect(row).toEqual([
      'RP-0001',
      '2026-11-03',
      'Renewal · Monthly, 3 locations',
      'Monthly',
      3,
      '2026-11-03',
      '2026-12-03',
      'Refunded',
      37,
      37,
      0,
      37,
      'USD',
      '2026-11-03',
    ]);
    expect(JSON.stringify(row)).not.toContain('stripe.com');
  });
});
