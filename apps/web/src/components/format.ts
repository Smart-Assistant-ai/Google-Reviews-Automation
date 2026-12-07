export function timeAgo(date: string): string {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(date).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const LANGUAGE_NAMES: Record<string, string> = { en: 'English', es: 'Spanish' };

// "1 review", "2 reviews".
export function plural(count: number, word: string, many = `${word}s`): string {
  return `${count} ${count === 1 ? word : many}`;
}

// Whole days until a moment, rounded down. Stripe's checkout counts a trial's days the same way,
// so the app and Stripe's page give the same number. Under a day is 0, which callers word as the
// last day. Never below zero.
export const daysUntil = (iso: string, now = Date.now()) =>
  Math.max(0, Math.floor((Date.parse(iso) - now) / 864e5));

// Topics come back from the AI in lowercase, such as "price & billing". Labels start with a capital.
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// Seconds left, as a clock: 45 is "0:45", 600 is "10:00".
export const countdown = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
