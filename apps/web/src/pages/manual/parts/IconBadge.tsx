import { Box } from '@mui/material';
import type { ReactNode } from 'react';
import { accentColour, accentWash, type Accent } from './accents';

// An icon on a soft square of its own colour.
export default function IconBadge({
  accent,
  size = 40,
  children,
}: {
  accent: Accent;
  size?: number;
  children: ReactNode;
}) {
  return (
    <Box
      aria-hidden
      sx={(theme) => ({
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: `${Math.round(size / 4)}px`,
        display: 'grid',
        placeItems: 'center',
        color: accentColour(theme, accent),
        bgcolor: accentWash(theme, accent),
        '& svg': { fontSize: Math.round(size * 0.55) },
      })}
    >
      {children}
    </Box>
  );
}
