import {
  dollars,
  type BillingInvoice,
  type InvoiceKind,
  type InvoiceState,
  type Plan,
  type PlanRate,
  type SavedPaymentMethod,
} from '@replypilot/shared';
import { billingDate } from '../../../components/billingZone';
import { capitalize, plural } from '../../../components/format';

// Stripe gives amounts in a currency's smallest unit: cents for dollars, whole yen for yen.
// ReplyPilot charges in US dollars, but an invoice made by hand in Stripe could be in any currency.
// Ugandan shillings and Icelandic krónur have no cents, yet Stripe still counts them in hundredths
// (5 UGX is 500), so they are divided like dollars and left off this list.
const ZERO_DECIMAL = new Set(
  'bif clp djf gnf jpy kmf krw mga pyg rwf vnd vuv xaf xof xpf'.split(' '),
);

export const toUnits = (amount: number, currency: string) =>
  ZERO_DECIMAL.has(currency.toLowerCase()) ? amount : amount / 100;

export function money(amount: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(toUnits(amount, currency));
}

// A plan's prices in a sentence, the cheaper ones past a number of locations included. Empty for a
// price agreed by email.
export function ratesLine({ name, rates }: Plan): string | null {
  if (!rates) return null;
  const { month, year } = rates;
  const past = ({ cutoff, beyond }: PlanRate) =>
    cutoff && beyond ? `, up to ${cutoff}, then ${dollars(beyond)} each` : '';
  return (
    `${name}: ${dollars(month.first)} a month for the first location and ${dollars(month.extra)} for each more one${past(month)}. ` +
    `Yearly, ${dollars(year.first)} and ${dollars(year.extra)}${past(year)}.`
  );
}

// In Stripe's time zone, so the days match its invoices (see billingZone.ts).
export const longDate = (iso: string) =>
  billingDate(iso, { day: 'numeric', month: 'long', year: 'numeric' });

export const shortDate = (iso: string) =>
  billingDate(iso, { day: 'numeric', month: 'short', year: 'numeric' });

const BRANDS: Record<string, string> = {
  amex: 'American Express',
  american_express: 'American Express',
  cartes_bancaires: 'Cartes Bancaires',
  diners: 'Diners Club',
  diners_club: 'Diners Club',
  discover: 'Discover',
  eftpos_au: 'eftpos',
  jcb: 'JCB',
  mastercard: 'Mastercard',
  unionpay: 'UnionPay',
  visa: 'Visa',
};

const WALLETS: Record<string, string> = {
  apple_pay: 'Apple Pay',
  google_pay: 'Google Pay',
  samsung_pay: 'Samsung Pay',
  link: 'Link',
  amex_express_checkout: 'Amex Express Checkout',
  masterpass: 'Masterpass',
  visa_checkout: 'Visa Checkout',
};

const words = (text: string) => capitalize(text.replace(/_/g, ' '));

// "Visa ending 4242", "Link (pay@example.com)", "STRIPE TEST BANK ending 6789".
export function paymentMethodName(method: SavedPaymentMethod): string {
  const ending = method.last4 ? ` ending ${method.last4}` : '';
  switch (method.type) {
    case 'card': {
      const brand = method.brand ? (BRANDS[method.brand] ?? words(method.brand)) : 'Card';
      return `${brand}${ending}`;
    }
    case 'link':
      return method.email ? `Link (${method.email})` : 'Link';
    case 'us_bank_account':
      return `${method.brand ?? 'Bank account'}${ending}`;
    case 'sepa_debit':
      return `SEPA Direct Debit${ending}`;
    default:
      return words(method.type);
  }
}

export const walletName = (method: SavedPaymentMethod) =>
  method.wallet ? (WALLETS[method.wallet] ?? words(method.wallet)) : null;

export type CardExpiry = 'ok' | 'soon' | 'expired';

// A card stops working after the last day of its expiry month. "Soon" is within two months, early
// enough to change it before a renewal fails.
export function cardExpiry(method: SavedPaymentMethod, now = new Date()): CardExpiry | null {
  if (!method.expMonth || !method.expYear) return null;
  const endOfMonth = new Date(method.expYear, method.expMonth, 1);
  if (endOfMonth <= now) return 'expired';
  const soon = new Date(now.getFullYear(), now.getMonth() + 2, now.getDate());
  return endOfMonth <= soon ? 'soon' : 'ok';
}

export const expiryText = (method: SavedPaymentMethod) =>
  method.expMonth && method.expYear
    ? `${String(method.expMonth).padStart(2, '0')}/${method.expYear}`
    : null;

export const KIND_LABELS: Record<InvoiceKind, string> = {
  new_plan: 'New plan',
  renewal: 'Renewal',
  plan_change: 'Plan change',
  other: 'Other',
};

export const STATE_LABELS: Record<InvoiceState, string> = {
  paid: 'Paid',
  due: 'Due',
  failed: 'Payment failed',
  unpaid: 'Unpaid',
  void: 'Void',
};

// What an invoice was for, in a line: "Renewal · Monthly, 3 locations".
export function invoiceDescription(invoice: BillingInvoice): string {
  const plan =
    invoice.interval === 'year' ? 'Yearly' : invoice.interval === 'month' ? 'Monthly' : '';
  const where = invoice.locations ? plural(invoice.locations, 'location') : '';
  const detail = [plan, where].filter(Boolean).join(', ');
  const withDetail = (what: string) => (detail ? `${what} · ${detail}` : what);
  switch (invoice.kind) {
    case 'new_plan':
      return withDetail(invoice.total === 0 ? 'Free trial started' : 'New plan');
    case 'renewal':
      return withDetail('Renewal');
    case 'plan_change':
      return withDetail('Plan change, prorated');
    default:
      return 'Invoice';
  }
}

export type Tone = 'success' | 'warning' | 'error' | 'default' | 'info';

// The status chip: refunds show over "Paid", since that is what the owner wants to know.
export function invoiceStatus(invoice: BillingInvoice): { label: string; tone: Tone } {
  if (invoice.state === 'paid' && invoice.refunded > 0) {
    return {
      label: invoice.refunded >= invoice.amountPaid ? 'Refunded' : 'Partly refunded',
      tone: 'info',
    };
  }
  const tones: Record<InvoiceState, Tone> = {
    paid: 'success',
    due: 'warning',
    failed: 'error',
    unpaid: 'error',
    void: 'default',
  };
  return { label: STATE_LABELS[invoice.state], tone: tones[invoice.state] };
}
