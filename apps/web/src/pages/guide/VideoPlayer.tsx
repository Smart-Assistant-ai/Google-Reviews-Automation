import { APP_NAME } from '@replypilot/shared';
import { Box, CircularProgress } from '@mui/material';
import { TOUR_VIDEO } from './links';

// Drive's player lays itself out for at least this height. In a shorter box, as a 16:9 one is on a
// phone, its controls slide over the picture. The extra height is black, above and below the video.
const DRIVE_MIN_HEIGHT = 300;

// The tour in Drive's own player, at the video's shape, so the page doesn't jump when it loads.
export default function VideoPlayer() {
  return (
    <Box
      sx={{
        position: 'relative',
        display: 'grid',
        placeItems: 'center',
        aspectRatio: '16 / 9',
        minHeight: DRIVE_MIN_HEIGHT,
        bgcolor: '#000',
      }}
    >
      {/* Behind the player, so it is covered as soon as there is something to see. It stays there,
          so it is hidden from screen readers, which would say it was loading for ever. */}
      <CircularProgress aria-hidden sx={{ color: 'rgba(255, 255, 255, 0.7)' }} />
      <Box
        component="iframe"
        src={TOUR_VIDEO.embedUrl}
        title={`${APP_NAME} video tour`}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
      />
    </Box>
  );
}
