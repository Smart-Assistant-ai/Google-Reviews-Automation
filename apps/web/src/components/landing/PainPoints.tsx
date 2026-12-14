import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import NotificationsNoneRoundedIcon from '@mui/icons-material/NotificationsNoneRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import { Box, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import IconTile from './IconTile';
import Reveal from './Reveal';

// The worries owners have about replying to reviews, each with what ReplyPilot does about it.
const PAINS: { icon: ReactNode; worry: string; detail: string; answer: string }[] = [
  {
    icon: <EditNoteRoundedIcon />,
    worry: '“I never know what to say.”',
    detail: 'Least of all to an angry review, where one wrong word makes it worse.',
    answer: 'A calm draft, in your voice',
  },
  {
    icon: <ScheduleRoundedIcon />,
    worry: '“I don’t have the time.”',
    detail: 'Between customers and staff, reviews fall to the bottom of the list.',
    answer: 'Check it, post it, done',
  },
  {
    icon: <NotificationsNoneRoundedIcon />,
    worry: '“I keep missing some.”',
    detail: 'Unanswered reviews make it look like nobody is listening.',
    answer: 'Every review in one inbox',
  },
];

export default function PainPoints() {
  return (
    <Box
      sx={{
        mt: { xs: 4, md: 6 },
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
              borderRadius: '14px',
              border: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
            }}
          >
            <IconTile>{pain.icon}</IconTile>
            <Typography variant="h6" component="h3" sx={{ mt: 2.5 }}>
              {pain.worry}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1, mb: 2.5, flex: 1 }}>
              {pain.detail}
            </Typography>
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}
            >
              <CheckCircleRoundedIcon sx={{ fontSize: 20, color: 'primary.main' }} />
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {pain.answer}
              </Typography>
            </Stack>
          </Box>
        </Reveal>
      ))}
    </Box>
  );
}
