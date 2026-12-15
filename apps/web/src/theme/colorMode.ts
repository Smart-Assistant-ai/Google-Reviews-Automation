export type Mode = 'light' | 'dark';

// Where this browser keeps the mode someone picked.
export const MODE_KEY = 'rp_mode';

// The site opens light, whatever the device is set to, and stays dark only for someone who picked
// dark on this browser.
export function savedMode(value: string | null): Mode {
  return value === 'dark' ? 'dark' : 'light';
}
