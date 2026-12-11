import { PLANS, type PlanId } from '@replypilot/shared';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { Box, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { useAuthConfig } from '../../../api/hooks';
import { planIncludes, shownPlan } from '../../../components/pricing/catalog';

const GOOD_TO_KNOW = [
  'The price follows the locations you connect: add or remove one any time, prorated to the day.',
  'No cap on reviews or drafts.',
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

// Everything the workspace's plan includes today, and how billing works on every plan.
export default function PlanBenefits({ plan }: { plan: PlanId }) {
  const emails = useAuthConfig().data?.emails === true;
  const lines = planIncludes(shownPlan(plan), emails).map((line) =>
    // The early plan has no limit on users.
    plan === 'early' && line === 'Up to 10 users' ? 'No limit on users' : line,
  );
  return (
    <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: '3fr 2fr' } }}>
      <Stack spacing={1.25}>
        <Typography variant="overline" color="text.secondary" component="h3">
          Included in {PLANS[plan].name}
        </Typography>
        {lines.map((text) => (
          <Line key={text} icon={<CheckRoundedIcon sx={{ fontSize: 18 }} />} text={text} />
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
