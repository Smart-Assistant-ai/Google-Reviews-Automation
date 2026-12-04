import { afterEach, describe, expect, it, vi } from 'vitest';
import { waitAtMost } from '../../src/lib/wait';

afterEach(() => {
  vi.useRealTimers();
});

describe('waitAtMost', () => {
  it('stops waiting at the limit and leaves the work running', async () => {
    vi.useFakeTimers();
    let done = false;
    const work = new Promise<void>((resolve) => setTimeout(resolve, 10_000)).then(() => {
      done = true;
    });
    const waiting = waitAtMost(work, 2_000);
    await vi.advanceTimersByTimeAsync(2_000);
    await waiting;
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(8_000);
    expect(done).toBe(true);
  });

  it('returns as soon as quicker work is done, and never throws', async () => {
    await expect(waitAtMost(Promise.resolve('ok'), 60_000)).resolves.toBeUndefined();
    await expect(waitAtMost(Promise.reject(new Error('no')), 60_000)).resolves.toBeUndefined();
  });
});
