// The time zone of the Stripe account behind billing, which the server reports with the plan.
// Stripe's invoices, receipts and billing page date everything in that zone, so ReplyPilot's
// billing dates use it too. Shown in the owner's own zone, a trial starting late on the 3rd in
// California read as the 4th in India, a day off from the invoice. Until the server says, and with
// billing off, dates show in the browser's own zone.
let zone: string | undefined;

export function setBillingTimeZone(next: string | null | undefined): void {
  if (!next) {
    zone = undefined;
    return;
  }
  try {
    // Refuses a zone this browser doesn't know, rather than failing every date later.
    new Intl.DateTimeFormat(undefined, { timeZone: next });
    zone = next;
  } catch {
    zone = undefined;
  }
}

export const billingTimeZone = () => zone;

export const billingDate = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleDateString(undefined, { ...options, timeZone: zone });

export const billingDateTime = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString(undefined, { ...options, timeZone: zone });

// The day as YYYY-MM-DD in the billing zone, for spreadsheets and for comparing days.
export function billingDay(at: string | Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(typeof at === 'string' ? new Date(at) : at);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

// The zone's everyday name, such as "Pacific Time", or empty when dates are the browser's own.
export function billingZoneName(): string {
  if (!zone) return '';
  for (const style of ['longGeneric', 'long'] as const) {
    try {
      const name = new Intl.DateTimeFormat(undefined, { timeZone: zone, timeZoneName: style })
        .formatToParts(new Date())
        .find((p) => p.type === 'timeZoneName')?.value;
      if (name) return name;
    } catch {
      // Older browsers don't know the generic style; the next one is tried.
    }
  }
  return zone;
}
