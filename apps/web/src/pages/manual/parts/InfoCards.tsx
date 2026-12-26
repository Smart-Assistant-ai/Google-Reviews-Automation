import { Box, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { useAccent } from './accents';
import IconBadge from './IconBadge';

export interface InfoCard {
  icon: ReactNode;
  title: string;
  body: ReactNode;
}

// Short facts side by side, each with an icon, for things that have no order.
export default function InfoCards({
  cards,
  columns = 2,
}: {
  cards: InfoCard[];
  // How many fit side by side on a wide screen.
  columns?: 2 | 3 | 4;
}) {
  const accent = useAccent();
  return (
    <Box
      component="ul"
      sx={{
        m: 0,
        p: 0,
        listStyle: 'none',
        display: 'grid',
        gap: 2,
        gridTemplateColumns: {
          xs: '1fr',
          sm: 'repeat(2, minmax(0, 1fr))',
          md: `repeat(${columns}, minmax(0, 1fr))`,
        },
      }}
    >
      {cards.map((card) => (
        <Box
          component="li"
          key={card.title}
          sx={{
            // The icon is beside the words on a phone, where cards are wide and short, and above
            // them where they are narrow.
            display: 'flex',
            flexDirection: { xs: 'row', sm: 'column' },
            gap: 1.5,
            p: { xs: 2, sm: 2.25 },
            borderRadius: '12px',
            border: 1,
            borderColor: 'divider',
            bgcolor: 'background.default',
          }}
        >
          <IconBadge accent={accent}>{card.icon}</IconBadge>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" component="div">
              {card.title}
            </Typography>
            <Typography
              variant="body2"
              component="div"
              color="text.secondary"
              sx={{ mt: 0.5, lineHeight: 1.6 }}
            >
              {card.body}
            </Typography>
          </Box>
        </Box>
      ))}
    </Box>
  );
}
