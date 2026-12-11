import { useEffect, useRef } from 'react';

// The browser's Back and Forward buttons can show a page straight from memory, exactly as it was
// left. A button greyed out by the click that went to Google or Stripe then stays greyed out, so
// pages that leave the app use this to make their buttons usable again.
export function onPageRestored(target: EventTarget, restored: () => void): () => void {
  const listener = (event: Event) => {
    if ((event as PageTransitionEvent).persisted) restored();
  };
  target.addEventListener('pageshow', listener);
  return () => target.removeEventListener('pageshow', listener);
}

export function usePageRestored(restored: () => void): void {
  const latest = useRef(restored);
  useEffect(() => {
    latest.current = restored;
  });
  useEffect(() => onPageRestored(window, () => latest.current()), []);
}
