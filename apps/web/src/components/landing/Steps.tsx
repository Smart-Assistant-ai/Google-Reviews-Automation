import { Box, Typography } from '@mui/material';
import { ink } from '../../theme/publicTheme';
import Reveal from './Reveal';

// Numbered steps, side by side on wide screens and stacked on a phone.
export default function Steps({ steps }: { steps: { title: string; body: string }[] }) {
  return (
    <Box
      component="ol"
      sx={{
        listStyle: 'none',
        p: 0,
        m: 0,
        mt: { xs: 4, md: 6 },
        display: 'grid',
        gap: { xs: 4, md: 5 },
        gridTemplateColumns: { xs: '1fr', md: `repeat(${steps.length}, 1fr)` },
      }}
    >
      {steps.map((step, i) => (
        <Box component="li" key={step.title}>
          <Reveal delay={i * 120}>
            <Box
              aria-hidden
              sx={{
                width: 40,
                height: 40,
                borderRadius: '10px',
                display: 'grid',
                placeItems: 'center',
                color: '#fff',
                bgcolor: ink.main,
                border: 1,
                borderColor: ink.soft,
                typography: 'h6',
              }}
            >
              {i + 1}
            </Box>
            <Typography variant="h6" component="h3" sx={{ mt: 2 }}>
              {step.title}
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.75, maxWidth: 360 }}>
              {step.body}
            </Typography>
          </Reveal>
        </Box>
      ))}
    </Box>
  );
}
