import { describe, expect, it, vi } from 'vitest';
import { onPageRestored } from './pageRestored';

const pageshow = (persisted: boolean) => Object.assign(new Event('pageshow'), { persisted });

describe('onPageRestored', () => {
  it('runs only when the page comes back from memory, not on a normal load', () => {
    const target = new EventTarget();
    const restored = vi.fn();
    onPageRestored(target, restored);
    target.dispatchEvent(pageshow(false));
    expect(restored).not.toHaveBeenCalled();
    target.dispatchEvent(pageshow(true));
    expect(restored).toHaveBeenCalledTimes(1);
  });

  it('stops once the page that asked for it is gone', () => {
    const target = new EventTarget();
    const restored = vi.fn();
    const stop = onPageRestored(target, restored);
    stop();
    target.dispatchEvent(pageshow(true));
    expect(restored).not.toHaveBeenCalled();
  });
});
