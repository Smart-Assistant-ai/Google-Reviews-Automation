// Decides when a screen that shows reviews asks for a fresh look at Google: as it opens, whenever
// the person comes back to it, and now and then while it stays in view. Someone who has just changed
// a reply on Google comes straight back here to see it, so that is the moment that counts.

// Google can take a few seconds to show a change made there, so look once more soon after.
export const LOOK_AGAIN_AFTER = 30_000;
export const LOOK_EVERY = 2 * 60_000;
// Switching tabs tells us twice, once for the tab and once for the window.
const SAME_RETURN = 1_000;

interface Page {
  isVisible: () => boolean;
  // Calls back when the person may have come back. Returns how to stop listening.
  onReturn: (callback: () => void) => () => void;
}

export const thisPage: Page = {
  isVisible: () => document.visibilityState === 'visible',
  onReturn: (callback) => {
    document.addEventListener('visibilitychange', callback);
    // Two windows side by side are both in view, so only this one says which is in use.
    window.addEventListener('focus', callback);
    return () => {
      document.removeEventListener('visibilitychange', callback);
      window.removeEventListener('focus', callback);
    };
  },
};

// Returns how to stop.
export function keepChecking(check: () => void, page: Page = thisPage): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let startedAt = -Infinity;

  const checkIn = (delay: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      check();
      checkIn(LOOK_EVERY);
    }, delay);
  };
  const start = () => {
    // Out of sight, nothing here can look out of date, so Google is left alone.
    if (!page.isVisible()) {
      clearTimeout(timer);
      startedAt = -Infinity;
      return;
    }
    if (Date.now() - startedAt < SAME_RETURN) return;
    startedAt = Date.now();
    check();
    checkIn(LOOK_AGAIN_AFTER);
  };

  const stopListening = page.onReturn(start);
  start();
  return () => {
    clearTimeout(timer);
    stopListening();
  };
}
