import type { BillingInvoice, InvoiceKind, InvoiceState } from '@replypilot/shared';
import type { CsvCell } from '../../../components/csv';
import { STATE_LABELS, invoiceDescription, invoiceStatus, toUnits } from './format';

export type DateRange = 'all' | '30d' | '90d' | 'this_year' | 'last_year' | 'custom';

export interface HistoryFilter {
  range: DateRange;
  // Days as the date fields give them, YYYY-MM-DD, both included. Used with the custom range.
  from: string;
  to: string;
  state: InvoiceState | 'all';
  kind: InvoiceKind | 'all';
}

export const NO_FILTER: HistoryFilter = {
  range: 'all',
  from: '',
  to: '',
  state: 'all',
  kind: 'all',
};

export const RANGE_LABELS: Record<DateRange, string> = {
  all: 'All time',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  this_year: 'This year',
  last_year: 'Last year',
  custom: 'Custom dates',
};

export const isFiltered = (filter: HistoryFilter) =>
  filter.range !== 'all' || filter.state !== 'all' || filter.kind !== 'all';

// A YYYY-MM-DD day in the owner's own time zone, as the date field means it.
const localDay = (day: string, end: boolean) => {
  const [year, month, date] = day.split('-').map(Number);
  if (!year || !month || !date) return null;
  return end
    ? new Date(year, month - 1, date + 1).getTime() - 1
    : new Date(year, month - 1, date).getTime();
};

// The span a range covers, in milliseconds; either end may be open.
export function rangeBounds(
  filter: HistoryFilter,
  now = new Date(),
): { from: number | null; to: number | null } {
  const daysAgo = (days: number) => now.getTime() - days * 864e5;
  switch (filter.range) {
    case '30d':
      return { from: daysAgo(30), to: null };
    case '90d':
      return { from: daysAgo(90), to: null };
    case 'this_year':
      return { from: new Date(now.getFullYear(), 0, 1).getTime(), to: null };
    case 'last_year':
      return {
        from: new Date(now.getFullYear() - 1, 0, 1).getTime(),
        to: new Date(now.getFullYear(), 0, 1).getTime() - 1,
      };
    case 'custom':
      return {
        from: filter.from ? localDay(filter.from, false) : null,
        to: filter.to ? localDay(filter.to, true) : null,
      };
    default:
      return { from: null, to: null };
  }
}

export function filterInvoices(
  invoices: BillingInvoice[],
  filter: HistoryFilter,
  now = new Date(),
): BillingInvoice[] {
  const { from, to } = rangeBounds(filter, now);
  return invoices.filter((invoice) => {
    const at = Date.parse(invoice.createdAt);
    if (from !== null && at < from) return false;
    if (to !== null && at > to) return false;
    if (filter.state !== 'all' && invoice.state !== filter.state) return false;
    if (filter.kind !== 'all' && invoice.kind !== filter.kind) return false;
    return true;
  });
}

export interface HistorySummary {
  // What was paid, less refunds, by currency. ReplyPilot bills in dollars, so there is one.
  paid: { currency: string; amount: number }[];
  refunded: boolean;
  // Invoices with money taken.
  payments: number;
  // Of the charges Stripe tried, the share that went through, as a whole percent. Empty when
  // none was tried, such as when every invoice so far was $0 in the free trial.
  successRate: number | null;
  // Invoices still owed, failed or not yet tried.
  owing: number;
}

export function summarize(invoices: BillingInvoice[]): HistorySummary {
  const byCurrency = new Map<string, number>();
  let payments = 0;
  let refunded = false;
  let tried = 0;
  let succeeded = 0;
  let owing = 0;
  for (const invoice of invoices) {
    if (invoice.amountPaid > 0) {
      payments += 1;
      const net = invoice.amountPaid - invoice.refunded;
      byCurrency.set(invoice.currency, (byCurrency.get(invoice.currency) ?? 0) + net);
    }
    if (invoice.refunded > 0) refunded = true;
    // A $0 invoice, such as the one at the start of a trial, charges nothing, and a void one was
    // cancelled, so neither counts as a payment that worked or failed.
    if (invoice.total > 0 && invoice.state !== 'void') {
      if (invoice.state === 'paid') {
        tried += 1;
        succeeded += 1;
      } else if (invoice.state === 'failed' || invoice.state === 'unpaid') {
        tried += 1;
      }
    }
    if (invoice.amountDue > 0 && invoice.state !== 'void') owing += 1;
  }
  return {
    paid: [...byCurrency].map(([currency, amount]) => ({ currency, amount })),
    refunded,
    payments,
    successRate: tried ? Math.round((succeeded / tried) * 100) : null,
    owing,
  };
}

// YYYY-MM-DD in the owner's time zone, as the table shows the date, which spreadsheets read as a
// date in any locale.
function day(iso: string | null): string | null {
  if (!iso) return null;
  const at = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}

// The rows a spreadsheet gets, amounts in dollars rather than cents. Links to Stripe's invoice
// pages are left out: anyone holding one can open the invoice, and a file gets passed around.
export function invoiceCsvRows(invoices: BillingInvoice[]): CsvCell[][] {
  const header = [
    'Invoice number',
    'Date',
    'Description',
    'Plan',
    'Locations',
    'Period start',
    'Period end',
    'Status',
    'Total',
    'Amount paid',
    'Amount due',
    'Refunded',
    'Currency',
    'Paid on',
  ];
  return [
    header,
    ...invoices.map((invoice) => {
      const units = (amount: number) => toUnits(amount, invoice.currency);
      return [
        invoice.number,
        day(invoice.createdAt),
        invoiceDescription(invoice),
        invoice.interval === 'year' ? 'Yearly' : invoice.interval === 'month' ? 'Monthly' : null,
        invoice.locations,
        day(invoice.periodStart),
        day(invoice.periodEnd),
        invoice.state === 'paid' ? invoiceStatus(invoice).label : STATE_LABELS[invoice.state],
        units(invoice.total),
        units(invoice.amountPaid),
        units(invoice.amountDue),
        units(invoice.refunded),
        invoice.currency.toUpperCase(),
        day(invoice.paidAt),
      ];
    }),
  ];
}
