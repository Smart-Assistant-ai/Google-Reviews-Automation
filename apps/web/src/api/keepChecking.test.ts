import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOOK_AGAIN_AFTER, LOOK_EVERY, keepChecking } from './keepChecking';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function open({ visible = true } = {}) {
  const check = vi.fn();
  let comeBack = () => {};
  const page = {
    visible,
    isVisible: () => page.visible,
    onReturn: (callback: () => void) => {
      comeBack = callback;
      return () => {
        comeBack = () => {};
      };
    },
  };
  const stop = keepChecking(check, page);
  const show = (isVisible: boolean) => {
    page.visible = isVisible;
    comeBack();
  };
  return { check, stop, show, focus: () => comeBack() };
}

describe('asking Google while someone is looking', () => {
  it('asks as the screen opens, once more soon after, then now and then', () => {
    const { check } = open();
    expect(check).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(LOOK_AGAIN_AFTER);
    expect(check).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(LOOK_EVERY);
    expect(check).toHaveBeenCalledTimes(3);
  });

  it('asks straight away when the person comes back', () => {
    const { check, show } = open();
    show(false);
    vi.advanceTimersByTime(10 * 60_000);
    expect(check).toHaveBeenCalledTimes(1);
    show(true);
    expect(check).toHaveBeenCalledTimes(2);
  });

  it('counts the tab and the window coming back together as one return', () => {
    const { check, show, focus } = open();
    show(false);
    show(true);
    focus();
    expect(check).toHaveBeenCalledTimes(2);
  });

  it('notices coming back from a window beside this one, which never hid this page', () => {
    const { check, focus } = open();
    vi.advanceTimersByTime(5_000);
    focus();
    expect(check).toHaveBeenCalledTimes(2);
  });

  it('does not ask in a tab opened in the background until it is looked at', () => {
    const { check, show } = open({ visible: false });
    vi.advanceTimersByTime(10 * 60_000);
    expect(check).not.toHaveBeenCalled();
    show(true);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it('stops when the screen closes', () => {
    const { check, stop, show } = open();
    stop();
    show(true);
    vi.advanceTimersByTime(10 * 60_000);
    expect(check).toHaveBeenCalledTimes(1);
  });
});
