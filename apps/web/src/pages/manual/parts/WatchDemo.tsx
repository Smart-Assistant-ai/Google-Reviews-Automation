import { Box, ButtonBase, Typography } from '@mui/material';
import { useState } from 'react';
import DemoCover from '../../guide/DemoCover';
import { TOUR_VIDEO } from '../../guide/links';
import VideoDialog from '../../guide/VideoDialog';

// The demo, beside the steps it shows, for anyone who would rather watch than read.
export default function WatchDemo() {
  const [watching, setWatching] = useState(false);
  return (
    <Box>
      <ButtonBase
        onClick={() => setWatching(true)}
        aria-label={`Watch the ${TOUR_VIDEO.minutes}-minute demo`}
        sx={{
          display: 'block',
          width: '100%',
          aspectRatio: '16 / 9',
          borderRadius: '16px',
          overflow: 'hidden',
          '&:hover .play': { transform: 'translate(-50%, -50%) scale(1.08)' },
          '&.Mui-focusVisible': { outline: '3px solid', outlineColor: 'primary.main' },
        }}
      >
        <DemoCover />
      </ButtonBase>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.25, textAlign: 'center' }}>
        Prefer to watch? See all five steps in the demo.
      </Typography>
      <VideoDialog open={watching} onClose={() => setWatching(false)} />
    </Box>
  );
}
