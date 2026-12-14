import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import CampaignRoundedIcon from '@mui/icons-material/CampaignRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import InboxRoundedIcon from '@mui/icons-material/InboxRounded';
import InsightsRoundedIcon from '@mui/icons-material/InsightsRounded';
import SummarizeRoundedIcon from '@mui/icons-material/SummarizeRounded';
import TranslateRoundedIcon from '@mui/icons-material/TranslateRounded';
import { Box, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { ink } from '../../theme/publicTheme';
import SoonTag from '../pricing/SoonTag';
import IconTile from './IconTile';
import Reveal from './Reveal';

interface Item {
  icon: ReactNode;
  title: string;
  body: string;
  soon?: boolean;
  // Invitations go out by email, so without it this is coming soon.
  needsEmail?: boolean;
}

// What the app does, in a few cards. The first, AI replies, has a wide card of its own above.
const ITEMS: Item[] = [
  {
    icon: <TranslateRoundedIcon />,
    title: "The customer's language",
    body: 'A review in Spanish gets a reply in Spanish. Or always reply in English.',
  },
  {
    icon: <InboxRoundedIcon />,
    title: 'One inbox, every location',
    body: 'All your reviews in one place, so you always see what still needs a reply.',
  },
  {
    icon: <InsightsRoundedIcon />,
    title: 'Ratings and sentiment',
    body: 'See your rating over time, and what customers praise or complain about.',
  },
  {
    icon: <GroupsRoundedIcon />,
    title: 'Made for teams',
    body: 'Give each manager the locations they look after, and see who did what.',
    needsEmail: true,
  },
  {
    icon: <BoltRoundedIcon />,
    title: 'Auto-posting',
    body: 'Let replies to good reviews post on their own, and keep the rest for you.',
    soon: true,
  },
  {
    icon: <CampaignRoundedIcon />,
    title: 'Review requests',
    body: 'Ask customers for a review, with a link that goes straight to Google.',
    soon: true,
  },
  {
    icon: <SummarizeRoundedIcon />,
    title: 'Monthly AI insights',
    body: 'A short summary of what changed, and what to fix next.',
    soon: true,
  },
];

// A sample voice, as set in the app.
const VOICE = [
  { label: 'Tone', value: 'Warm' },
  { label: 'Always say', value: 'Thank you' },
  { label: 'Never say', value: 'Company policy' },
  { label: 'Sign off as', value: 'Maya, owner' },
];

function VoiceCard() {
  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        alignItems: { sm: 'center' },
        gap: { xs: 3, sm: 4 },
        p: { xs: 3, md: 4 },
        borderRadius: '14px',
        color: '#fff',
        bgcolor: ink.main,
      }}
    >
      <Box sx={{ flex: 1 }}>
        <AutoAwesomeRoundedIcon aria-hidden sx={{ fontSize: 28, color: '#7FE0C6' }} />
        <Typography variant="h5" component="h3" sx={{ mt: 2 }}>
          AI replies that sound like you
        </Typography>
        <Typography sx={{ mt: 1, opacity: 0.8 }}>
          Every new review gets a draft in your voice. Post it as it is, edit it, or ask for a
          shorter or softer one.
        </Typography>
      </Box>
      <Stack
        aria-hidden
        sx={{
          flexShrink: 0,
          width: { sm: 260 },
          px: 2,
          borderRadius: '10px',
          bgcolor: 'rgba(255,255,255,0.08)',
          '& > * + *': { borderTop: '1px solid rgba(255,255,255,0.12)' },
        }}
      >
        {VOICE.map(({ label, value }) => (
          <Stack key={label} direction="row" justifyContent="space-between" sx={{ py: 1.25 }}>
            <Typography variant="body2" sx={{ opacity: 0.7 }}>
              {label}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {value}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}

export default function FeatureGrid({ emails }: { emails: boolean }) {
  return (
    <Box
      sx={{
        mt: { xs: 4, md: 6 },
        display: 'grid',
        gap: 2.5,
        gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' },
      }}
    >
      <Reveal sx={{ height: '100%', gridColumn: { sm: 'span 2' } }}>
        <VoiceCard />
      </Reveal>
      {ITEMS.map((item, i) => (
        <Reveal key={item.title} delay={((i + 2) % 3) * 80} sx={{ height: '100%' }}>
          <Box
            sx={{
              height: '100%',
              p: 3,
              borderRadius: '14px',
              border: 1,
              borderColor: 'divider',
              bgcolor: 'background.paper',
            }}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
              <IconTile>{item.icon}</IconTile>
              {(item.soon || (item.needsEmail && !emails)) && <SoonTag />}
            </Stack>
            <Typography variant="h6" component="h3" sx={{ mt: 2.5, fontSize: '1.125rem' }}>
              {item.title}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
              {item.body}
            </Typography>
          </Box>
        </Reveal>
      ))}
    </Box>
  );
}
