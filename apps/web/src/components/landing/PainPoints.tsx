import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import { Box, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import Reveal from './Reveal';

// The worries owners have about replying to reviews, each with what ReplyPilot does about it.
const PAINS = [
  {
    worry: '“I never know what to say.”',
    detail: 'Especially to an angry review. One wrong word reads worse than no reply at all.',
    answer: 'A calm, careful draft for every review, in your voice',
  },
  {
    worry: '“I just don’t have the time.”',
    detail: 'Between customers and staff, replying to reviews falls to the bottom of the list.',
    answer: 'One inbox for every location, and posting takes one click',
  },
  {
    worry: '“Reviews slip through the cracks.”',
    detail: 'Unanswered reviews make a business look like nobody is listening.',
    answer: 'New reviews arrive on their own, and the dashboard shows what is left',
  },
];

export default function PainPoints() {
  return (
    <Box
      sx={{
        mt: { xs: 5, md: 6 },
        display: 'grid',
        gap: 2.5,
        gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
      }}
    >
      {PAINS.map((pain, i) => (
        <Reveal key={pain.worry} delay={i * 100} sx={{ height: '100%' }}>
          <Box
            sx={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              p: 3,
              borderRadius: '16px',
              border: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
            }}
          >
            <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
              {pain.worry}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1, flex: 1 }}>
              {pain.detail}
            </Typography>
            <ArrowDownwardRoundedIcon
              aria-hidden
              sx={{ my: 1.5, fontSize: 18, color: 'text.disabled' }}
            />
            <Box
              sx={(theme) => ({
                px: 1.5,
                py: 1,
                borderRadius: '10px',
                bgcolor: alpha(theme.palette.primary.main, 0.1),
                color: 'primary.main',
                typography: 'body2',
                fontWeight: 600,
              })}
            >
              {pain.answer}
            </Box>
          </Box>
        </Reveal>
      ))}
    </Box>
  );
}
