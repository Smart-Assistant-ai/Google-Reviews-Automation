import { APP_NAME } from '@replypilot/shared';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import PictureAsPdfRoundedIcon from '@mui/icons-material/PictureAsPdfRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { Box, Button, Container, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { brand } from '../../theme';
import { ink } from '../../theme/publicTheme';
import { GUIDE_PDF_URL, TOUR_VIDEO } from '../guide/links';
import VideoDialog from '../guide/VideoDialog';

// The banner at the top of the manual, with the two other ways to learn the app.
export default function ManualHero() {
  const [watching, setWatching] = useState(false);
  return (
    <Container maxWidth="lg" sx={{ pt: { xs: 1, md: 2 }, pb: { xs: 2, md: 3 } }}>
      <Box
        sx={{
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 4,
          px: { xs: 3, md: 6 },
          py: { xs: 4, md: 5 },
          borderRadius: '24px',
          color: '#fff',
          background: `radial-gradient(90% 160% at 100% 0%, ${brand.main}, transparent 70%), ${ink.main}`,
        }}
      >
        <Box sx={{ maxWidth: 560 }}>
          <Typography variant="body2" sx={{ fontWeight: 700, color: '#7FE0C6' }}>
            {APP_NAME}
          </Typography>
          <Typography
            variant="h3"
            component="h1"
            sx={{ mt: 0.5, fontSize: { xs: '2rem', md: '2.75rem' }, lineHeight: 1.1 }}
          >
            User manual
          </Typography>
          <Typography sx={{ mt: 1.5, fontSize: '1.0625rem', color: 'rgba(255,255,255,0.84)' }}>
            Pick a topic and follow the steps. Most take a minute or two.
          </Typography>
          <Stack direction="row" useFlexGap flexWrap="wrap" sx={{ mt: 3, gap: 1.5 }}>
            <Button
              variant="contained"
              startIcon={<PlayArrowRoundedIcon />}
              onClick={() => setWatching(true)}
              sx={{
                color: ink.main,
                bgcolor: '#fff',
                '&:hover': { bgcolor: 'rgba(255,255,255,0.88)' },
              }}
            >
              Watch the {TOUR_VIDEO.minutes}-minute demo
            </Button>
            <Button
              variant="outlined"
              startIcon={<PictureAsPdfRoundedIcon />}
              href={GUIDE_PDF_URL}
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                color: '#fff',
                bgcolor: 'transparent',
                borderColor: 'rgba(255,255,255,0.4)',
                '&:hover': { bgcolor: 'rgba(255,255,255,0.1)', borderColor: '#fff' },
              }}
            >
              Open as PDF
            </Button>
          </Stack>
        </Box>
        <SampleReply />
      </Box>
      <VideoDialog open={watching} onClose={() => setWatching(false)} />
    </Container>
  );
}

// A review and its reply, to show at a glance what the app is for.
function SampleReply() {
  return (
    <Stack
      aria-hidden
      spacing={1.5}
      sx={{ display: { xs: 'none', md: 'flex' }, width: 340, flexShrink: 0, color: ink.text }}
    >
      <Box sx={{ p: 2, mr: 4, borderRadius: '16px 16px 16px 4px', bgcolor: '#fff' }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            Sam P.
          </Typography>
          <Box sx={{ display: 'flex', color: brand.star }}>
            {[1, 2, 3, 4, 5].map((star) => (
              <StarRoundedIcon key={star} sx={{ fontSize: 16 }} />
            ))}
          </Box>
        </Stack>
        <Typography variant="body2" sx={{ mt: 0.5 }}>
          Quick service and friendly staff. Will be back.
        </Typography>
      </Box>
      <Box sx={{ p: 2, ml: 4, borderRadius: '16px 16px 4px 16px', bgcolor: '#DDF3EC' }}>
        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ color: brand.dark }}>
          <AutoAwesomeRoundedIcon sx={{ fontSize: 16 }} />
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            Your reply
          </Typography>
        </Stack>
        <Typography variant="body2" sx={{ mt: 0.5 }}>
          Thank you, Sam! We can&apos;t wait to see you again.
        </Typography>
        <Stack
          direction="row"
          alignItems="center"
          spacing={0.5}
          sx={{ mt: 1, color: brand.dark, justifyContent: 'flex-end' }}
        >
          <CheckCircleRoundedIcon sx={{ fontSize: 16 }} />
          <Typography variant="caption" sx={{ fontWeight: 700 }}>
            Live on Google
          </Typography>
        </Stack>
      </Box>
    </Stack>
  );
}
