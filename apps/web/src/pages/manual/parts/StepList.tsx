import { Box, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { accentColour, onAccent, useAccent } from './accents';

export interface Step {
  title: ReactNode;
  body?: ReactNode;
}

// Things done in order. A line joins the numbers, so it reads as one path from first to last.
export default function StepList({ steps }: { steps: Step[] }) {
  const accent = useAccent();
  return (
    <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none' }}>
      {steps.map((step, i) => (
        <Box
          component="li"
          key={i}
          sx={{
            position: 'relative',
            display: 'flex',
            gap: 2,
            pb: 2.5,
            '&:last-child': { pb: 0 },
            '&:not(:last-child)::before': {
              content: '""',
              position: 'absolute',
              left: 15,
              top: 38,
              bottom: 6,
              width: 2,
              borderRadius: 1,
              bgcolor: 'divider',
            },
          }}
        >
          <Box
            sx={(theme) => ({
              flexShrink: 0,
              width: 32,
              height: 32,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              fontSize: 14,
              fontWeight: 700,
              color: onAccent(theme),
              bgcolor: accentColour(theme, accent),
            })}
          >
            {i + 1}
          </Box>
          <Box sx={{ pt: 0.5, minWidth: 0 }}>
            <Typography component="div" sx={{ fontWeight: 600, lineHeight: 1.5 }}>
              {step.title}
            </Typography>
            {step.body && (
              <Typography
                variant="body2"
                component="div"
                color="text.secondary"
                sx={{ mt: 0.25, lineHeight: 1.6 }}
              >
                {step.body}
              </Typography>
            )}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
