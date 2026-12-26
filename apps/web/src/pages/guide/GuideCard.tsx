import { Box, Card, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { noMotion } from '../../components/landing/motion';

// Give these to the card's button. Its click area then covers the whole card, so the picture works
// too, while there is still only one button to reach with the keyboard.
export const COVERS_CARD = {
  disableRipple: true,
  sx: {
    position: 'static',
    '&::after': { content: '""', position: 'absolute', inset: 0 },
  },
} as const;

// One of the ways to learn the app: a picture, what it is, and a button that opens it.
export default function GuideCard({
  cover,
  title,
  body,
  action,
}: {
  cover: ReactNode;
  title: string;
  body: string;
  action: ReactNode;
}) {
  return (
    <Card
      sx={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '16px',
        transition: 'transform 200ms ease, box-shadow 200ms ease, border-color 200ms ease',
        '&:hover, &:has(:focus-visible)': {
          borderColor: 'primary.main',
          boxShadow: '0 14px 36px rgba(9, 30, 25, 0.14)',
        },
        '&:hover': { transform: 'translateY(-3px)' },
        '&:hover .play': { transform: 'translate(-50%, -50%) scale(1.08)' },
        [noMotion]: { transition: 'none', '&:hover': { transform: 'none' } },
      }}
    >
      <Box sx={{ height: { xs: 190, sm: 230 } }}>{cover}</Box>
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          p: { xs: 2.5, md: 3 },
        }}
      >
        <Typography variant="h6" component="h2">
          {title}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2.5, lineHeight: 1.6 }}>
          {body}
        </Typography>
        <Box sx={{ mt: 'auto' }}>{action}</Box>
      </Box>
    </Card>
  );
}
