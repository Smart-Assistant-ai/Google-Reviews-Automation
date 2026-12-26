import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { REDUCED_MOTION } from '../../components/landing/motion';

// Takes the page to the topic in its address, such as /guide#inbox, every time a link to one is
// clicked. The browser only does this for pages it loads itself, and here the app swaps the page.
export function useTopicScroll() {
  // The key is new on every click, even of a link to the topic already open.
  const { key, hash } = useLocation();
  const opened = useRef(false);
  useEffect(() => {
    // Glides between topics, for anyone who hasn't asked for less motion, and opens in place.
    const glide = opened.current && !window.matchMedia(REDUCED_MOTION).matches;
    opened.current = true;
    if (!hash) return;
    // A frame later, as the app puts every page it opens at its top first.
    const frame = requestAnimationFrame(() =>
      document
        .getElementById(hash.slice(1))
        ?.scrollIntoView({ behavior: glide ? 'smooth' : 'auto', block: 'start' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [key, hash]);
}
