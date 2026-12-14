import { APP_NAME } from '@replypilot/shared';
import InboxRoundedIcon from '@mui/icons-material/InboxRounded';
import InsightsRoundedIcon from '@mui/icons-material/InsightsRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import { Box, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { ink } from '../../theme/publicTheme';
import Logo from '../Logo';
import HeroDemo from './HeroDemo';

// The app's own menu, with the inbox open.
const MENU: { icon: ReactNode; label: string; count?: number }[] = [
  { icon: <InboxRoundedIcon />, label: 'Inbox', count: 3 },
  { icon: <InsightsRoundedIcon />, label: 'Dashboard' },
  { icon: <TuneRoundedIcon />, label: 'Settings' },
];

// Figures the dashboard works out, for a made-up business.
const FIGURES = [
  { label: 'Average rating', value: '4.7' },
  { label: 'Response rate', value: '96%' },
  { label: 'Needs reply', value: '3' },
];

// How happy customers are about a topic, in percent.
const TOPICS = [
  { label: 'Friendly staff', happy: 94 },
  { label: 'Quality', happy: 88 },
  { label: 'Waiting time', happy: 41 },
];

function SideBar() {
  return (
    <Stack
      spacing={2}
      sx={{
        display: { xs: 'none', sm: 'flex' },
        width: 172,
        flexShrink: 0,
        p: 1.5,
        borderRight: 1,
        borderColor: 'divider',
        bgcolor: 'background.default',
      }}
    >
      <Box sx={{ px: 1, pt: 0.5 }}>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          Oak &amp; Main
        </Typography>
        <Typography variant="caption" color="text.secondary">
          3 locations
        </Typography>
      </Box>
      <Stack spacing={0.5}>
        {MENU.map((item, i) => (
          <Stack
            key={item.label}
            direction="row"
            alignItems="center"
            spacing={1}
            sx={{
              px: 1,
              py: 0.75,
              borderRadius: '8px',
              fontSize: 13,
              fontWeight: 600,
              color: i === 0 ? '#fff' : 'text.secondary',
              bgcolor: i === 0 ? ink.main : 'transparent',
              '& svg': { fontSize: 17 },
            }}
          >
            {item.icon}
            <Box sx={{ flex: 1 }}>{item.label}</Box>
            {item.count && <Box sx={{ fontSize: 12 }}>{item.count}</Box>}
          </Stack>
        ))}
      </Stack>
      <Box
        sx={{
          p: 1.25,
          borderRadius: '10px',
          border: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Typography variant="caption" sx={{ display: 'block', mb: 1, fontWeight: 700 }}>
          What customers say
        </Typography>
        <Stack spacing={1}>
          {TOPICS.map((topic) => (
            <Box key={topic.label}>
              <Stack direction="row" justifyContent="space-between" sx={{ fontSize: 11 }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>
                  {topic.label}
                </Box>
                <Box component="span" sx={{ fontWeight: 600 }}>
                  {topic.happy}%
                </Box>
              </Stack>
              <Box sx={{ mt: 0.5, height: 4, borderRadius: 2, bgcolor: 'action.hover' }}>
                <Box
                  sx={{
                    width: `${topic.happy}%`,
                    height: '100%',
                    borderRadius: 2,
                    bgcolor: topic.happy < 50 ? 'secondary.main' : 'primary.main',
                  }}
                />
              </Box>
            </Box>
          ))}
        </Stack>
      </Box>
    </Stack>
  );
}

// A picture of the app for the hero: the inbox of a made-up business, with a review being answered
// in it. Everything in it is something the app does today.
export default function HeroWindow() {
  return (
    <Box
      role="img"
      aria-label={`The ${APP_NAME} inbox, where a customer review gets a reply drafted by AI`}
      sx={(theme) => ({
        borderRadius: '14px',
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        overflow: 'hidden',
        boxShadow: `0 32px 64px -24px ${alpha(theme.palette.mode === 'dark' ? '#000' : ink.main, theme.palette.mode === 'dark' ? 0.8 : 0.28)}`,
      })}
    >
      <Box aria-hidden>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ px: 2, py: 1.25, borderBottom: 1, borderColor: 'divider' }}
        >
          <Box sx={{ '& .MuiTypography-root': { fontSize: '0.9375rem' } }}>
            <Logo size={20} />
          </Box>
          <Stack
            direction="row"
            alignItems="center"
            spacing={0.75}
            sx={(theme) => ({
              px: 1.25,
              py: 0.375,
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 600,
              color: 'primary.main',
              bgcolor: alpha(theme.palette.primary.main, 0.1),
            })}
          >
            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'currentColor' }} />
            <span>Google connected</span>
          </Stack>
        </Stack>
        <Stack direction="row">
          <SideBar />
          <Box sx={{ flex: 1, minWidth: 0, p: 2 }}>
            <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {FIGURES.map((figure) => (
                <Box
                  key={figure.label}
                  sx={{ p: 1.25, borderRadius: '10px', border: 1, borderColor: 'divider' }}
                >
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', fontSize: 11, whiteSpace: 'nowrap' }}
                  >
                    {figure.label}
                  </Typography>
                  <Typography variant="h6" component="p" sx={{ lineHeight: 1.3 }}>
                    {figure.value}
                  </Typography>
                </Box>
              ))}
            </Box>
            <Box sx={{ mt: 1.5, p: 2, borderRadius: '10px', border: 1, borderColor: 'divider' }}>
              <HeroDemo />
            </Box>
          </Box>
        </Stack>
      </Box>
    </Box>
  );
}
