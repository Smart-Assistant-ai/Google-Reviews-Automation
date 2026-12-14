import { PLANS, type BillingInvoice, type SavedPaymentMethod } from '@replypilot/shared';
import { describe, expect, it } from 'vitest';
import {
  cardExpiry,
  invoiceDescription,
  invoiceStatus,
  money,
  paymentMethodName,
  ratesLine,
  toUnits,
  walletName,
} from './format';

const method = (fields: Partial<SavedPaymentMethod>): SavedPaymentMethod => ({
  type: 'card',
  brand: 'visa',
  last4: '4242',
  expMonth: 8,
  expYear: 2029,
  wallet: null,
  email: null,
  ...fields,
});

describe('money', () => {
  it('turns cents into the currency, and leaves currencies without cents alone', () => {
    // Either decimal mark, since the format follows the machine's language.
    expect(money(3700, 'usd')).toMatch(/37[.,]00/);
    expect(money(500, 'jpy')).toMatch(/500/);
    expect(money(500, 'jpy')).not.toMatch(/5[.,]00/);
  });

  it('reads shillings in hundredths, as Stripe gives them', () => {
    expect(toUnits(500, 'ugx')).toBe(5);
    expect(toUnits(500, 'isk')).toBe(5);
  });
});

describe('paymentMethodName', () => {
  it('names cards, wallets, Link and bank accounts the way their owners know them', () => {
    expect(paymentMethodName(method({}))).toBe('Visa ending 4242');
    expect(paymentMethodName(method({ brand: 'amex', last4: '0005' }))).toBe(
      'American Express ending 0005',
    );
    expect(paymentMethodName(method({ brand: 'some_new_card' }))).toBe('Some new card ending 4242');
    expect(walletName(method({ wallet: 'apple_pay' }))).toBe('Apple Pay');
    expect(paymentMethodName(method({ type: 'link', email: 'a@b.co', last4: null }))).toBe(
      'Link (a@b.co)',
    );
    expect(
      paymentMethodName(method({ type: 'us_bank_account', brand: 'Chase', last4: '6789' })),
    ).toBe('Chase ending 6789');
    expect(paymentMethodName(method({ type: 'cashapp', last4: null }))).toBe('Cashapp');
  });
});

describe('cardExpiry', () => {
  const now = new Date(2026, 11, 3);
  it('works through the last day of the expiry month', () => {
    expect(cardExpiry(method({ expMonth: 12, expYear: 2026 }), now)).toBe('soon');
    expect(cardExpiry(method({ expMonth: 11, expYear: 2026 }), now)).toBe('expired');
    expect(cardExpiry(method({ expMonth: 1, expYear: 2027 }), now)).toBe('soon');
    expect(cardExpiry(method({ expMonth: 3, expYear: 2027 }), now)).toBe('ok');
    expect(cardExpiry(method({ type: 'link', expMonth: null, expYear: null }), now)).toBeNull();
  });
});

describe('invoice wording', () => {
  const invoice = (fields: Partial<BillingInvoice>) =>
    ({
      kind: 'renewal',
      state: 'paid',
      interval: 'month',
      locations: 1,
      total: 1900,
      amountPaid: 1900,
      refunded: 0,
      ...fields,
    }) as BillingInvoice;

  it('says what each invoice was for', () => {
    expect(invoiceDescription(invoice({}))).toBe('Renewal · Monthly, 1 location');
    expect(invoiceDescription(invoice({ kind: 'new_plan', total: 0, interval: 'year' }))).toBe(
      'Free trial started · Yearly, 1 location',
    );
    expect(invoiceDescription(invoice({ kind: 'plan_change', locations: 4 }))).toBe(
      'Plan change, prorated · Monthly, 4 locations',
    );
    expect(invoiceDescription(invoice({ kind: 'other', interval: null, locations: null }))).toBe(
      'Invoice',
    );
  });

  it('shows a refund over Paid', () => {
    expect(invoiceStatus(invoice({}))).toEqual({ label: 'Paid', tone: 'success' });
    expect(invoiceStatus(invoice({ refunded: 1900 })).label).toBe('Refunded');
    expect(invoiceStatus(invoice({ refunded: 500 })).label).toBe('Partly refunded');
    expect(invoiceStatus(invoice({ state: 'failed' }))).toEqual({
      label: 'Payment failed',
      tone: 'error',
    });
  });
});

describe('ratesLine', () => {
  it('says what a plan costs for the first location and each more, both ways of paying', () => {
    expect(ratesLine(PLANS.standard)).toBe(
      'Standard: $49.95 a month for the first location and $14.95 for each more one. Yearly, $500 and $149.50.',
    );
  });

  it('says where the early plan gets cheaper, monthly and yearly', () => {
    expect(ratesLine(PLANS.early)).toBe(
      'Early plan: $19 a month for the first location and $9 for each more one, up to 10, then $5 each. Yearly, $190 and $90, up to 10, then $50 each.',
    );
  });

  it('leaves out a price agreed by email', () => {
    expect(ratesLine(PLANS.enterprise)).toBeNull();
  });
});
