import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { REDUCED_MOTION } from './landing/motion';

// Puts the public pages where a link points, every time it is clicked: a section for a link such
// as /#pricing, the top for any other. The browser does this for pages it loads, but here the app
// swaps the page itself, so without this the logo did nothing halfway down the home page, and a
// new page opened as far down as the last one was.
export function usePageScroll() {
  // The key is new on every click, even of a link to the page already open.
  const { key, hash } = useLocation();
  // Back, forward and reload are "POP". The browser puts those back where they were.
  const returning = useNavigationType() === 'POP';
  const opened = useRef(false);
  useEffect(() => {
    // Glides within a page, for anyone who hasn't asked for less motion, and starts a new one in
    // place.
    const glide = opened.current && !window.matchMedia(REDUCED_MOTION).matches;
    const behavior = glide ? 'smooth' : 'auto';
    opened.current = true;
    if (hash) {
      // Section names are plain letters, so there is nothing to decode, which would fail on a
      // mistyped address such as /#%.
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior });
    } else if (!returning) {
      window.scrollTo({ top: 0, behavior });
    }
  }, [key, hash, returning]);
}
