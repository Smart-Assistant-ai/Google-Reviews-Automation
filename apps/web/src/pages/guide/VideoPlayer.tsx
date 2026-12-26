import { APP_NAME } from '@replypilot/shared';
import { Box } from '@mui/material';
import { TOUR_VIDEO } from './links';

// The tour in Drive's own player, at the video's shape, so the page doesn't jump when it loads.
export default function VideoPlayer() {
  return (
    <Box
      sx={{
        position: 'relative',
        aspectRatio: '16 / 9',
        borderRadius: 2,
        overflow: 'hidden',
        // The green of the video's first frame, so the wait looks like part of it.
        background: 'linear-gradient(135deg, #0F8B6F, #0A6650)',
      }}
    >
      <Box
        component="iframe"
        src={TOUR_VIDEO.embedUrl}
        title={`${APP_NAME} video tour`}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        loading="lazy"
        sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
      />
    </Box>
  );
}
