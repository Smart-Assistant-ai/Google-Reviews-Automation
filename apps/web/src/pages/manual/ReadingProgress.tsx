import { Box } from '@mui/material';
import { useEffect, useRef } from 'react';
import { accentColour, type Accent } from './parts/accents';

// A line along the bottom of the tabs that fills as the topic is read. It is moved directly rather
// than through React, as it changes on every scroll.
export default function ReadingProgress({ accent }: { accent: Accent }) {
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const { scrollHeight, clientHeight } = document.documentElement;
      const length = scrollHeight - clientHeight;
      const read = length > 0 ? Math.min(1, window.scrollY / length) : 0;
      if (line.current) line.current.style.transform = `scaleX(${read})`;
    };
    const update = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return (
    <Box
      ref={line}
      aria-hidden
      sx={(theme) => ({
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: -1,
        height: 3,
        transform: 'scaleX(0)',
        transformOrigin: 'left',
        bgcolor: accentColour(theme, accent),
      })}
    />
  );
}
