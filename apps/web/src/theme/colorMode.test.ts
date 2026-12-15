import { describe, expect, it } from 'vitest';
import { savedMode } from './colorMode';

describe('the mode the app opens in', () => {
  it('is light when nothing has been picked on this browser', () => {
    expect(savedMode(null)).toBe('light');
  });

  it('is dark once someone picks dark', () => {
    expect(savedMode('dark')).toBe('dark');
  });

  it('is light for anything else saved under the key', () => {
    expect(savedMode('light')).toBe('light');
    expect(savedMode('')).toBe('light');
    expect(savedMode('DARK')).toBe('light');
  });
});
