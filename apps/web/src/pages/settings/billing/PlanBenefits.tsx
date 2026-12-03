import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { Box, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { useAuthConfig } from '../../../api/hooks';

// What every plan includes. Monthly and yearly differ only in how often they are paid, so one
// list serves both, and each line is something the app does today.
const FEATURES: { text: string; needsEmail?: boolean }[] = [
  { text: "A reply drafted by AI for every new Google review, in the reviewer's language" },
  { text: 'Your tone, sign-off and words to use or avoid, for each location if you like' },
  { text: 'One inbox for every location. Nothing is posted until you approve it' },
  { text: 'Your rating over time, weekly review volume and the topics customers mention' },
  // Invitations go out by email.
  { text: 'Teammates, each with access to the locations you choose', needsEmail: true },
  { text: 'A record of who drafted, posted or changed what' },
];

const GOOD_TO_KNOW = [
  'The price follows the locations you connect: add or remove one any time, prorated to the day.',
  'No cap on reviews, drafts or teammates.',
  'New reviews get a draft straight away. Reviews over 30 days old wait in Backlog for you.',
  'Cancel any time. The plan runs to the end of the time paid for, and your data stays.',
];

function Line({ icon, text, muted }: { icon: ReactNode; text: string; muted?: boolean }) {
  return (
    <Stack direction="row" spacing={1} alignItems="flex-start">
      <Box sx={{ mt: '2px', display: 'flex', color: muted ? 'text.secondary' : 'primary.main' }}>
        {icon}
      </Box>
      <Typography variant="body2" color={muted ? 'text.secondary' : 'text.primary'}>
        {text}
      </Typography>
    </Stack>
  );
}

export default function PlanBenefits() {
  const emails = useAuthConfig().data?.emails === true;
  const features = FEATURES.filter((feature) => emails || !feature.needsEmail);
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 3,
        gridTemplateColumns: { xs: '1fr', md: '3fr 2fr' },
      }}
    >
      <Stack spacing={1.25}>
        <Typography variant="overline" color="text.secondary" component="h3">
          Included in every plan
        </Typography>
        {features.map((feature) => (
          <Line
            key={feature.text}
            icon={<CheckRoundedIcon sx={{ fontSize: 18 }} />}
            text={feature.text}
          />
        ))}
      </Stack>
      <Stack spacing={1.25}>
        <Typography variant="overline" color="text.secondary" component="h3">
          Good to know
        </Typography>
        {GOOD_TO_KNOW.map((text) => (
          <Line key={text} icon={<InfoOutlinedIcon sx={{ fontSize: 18 }} />} text={text} muted />
        ))}
      </Stack>
    </Box>
  );
}
