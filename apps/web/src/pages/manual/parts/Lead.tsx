import { Box, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { accentColour, accentWash, useAccent } from './accents';

// The first thing in a topic: what this part of the app is for, in a sentence or two.
export default function Lead({ children }: { children: ReactNode }) {
  const accent = useAccent();
  return (
    <Box
      sx={(theme) => ({
        px: { xs: 2, md: 2.5 },
        py: 2,
        borderRadius: '12px',
        borderLeft: `4px solid ${accentColour(theme, accent)}`,
        bgcolor: accentWash(theme, accent),
      })}
    >
      <Typography component="div" sx={{ lineHeight: 1.65 }}>
        {children}
      </Typography>
    </Box>
  );
}
