import { APP_NAME } from '@replypilot/shared';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import { Box, Button } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Page from '../../components/Page';
import DemoCover from './DemoCover';
import GuideCard, { COVERS_CARD } from './GuideCard';
import { TOUR_VIDEO } from './links';
import ManualCover from './ManualCover';
import SetupPrompt from './SetupPrompt';
import VideoDialog from './VideoDialog';

// Two ways to learn the app: watch it, or read about it.
export default function GuidePage() {
  const [watching, setWatching] = useState(false);
  return (
    <Page title="User guide" subtitle={`Two ways to learn ${APP_NAME}.`}>
      <SetupPrompt />
      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' },
        }}
      >
        <GuideCard
          cover={<DemoCover />}
          title="Watch the demo"
          body={`See the whole app in ${TOUR_VIDEO.minutes} minutes, from connecting Google to posting your first reply.`}
          action={
            <Button
              variant="contained"
              startIcon={<PlayArrowRoundedIcon />}
              onClick={() => setWatching(true)}
              {...COVERS_CARD}
            >
              Watch demo
            </Button>
          }
        />
        <GuideCard
          cover={<ManualCover />}
          title="User manual"
          body="Step-by-step help with pictures for every part of the app, and quick fixes when something is wrong."
          action={
            <Button
              variant="contained"
              endIcon={<OpenInNewRoundedIcon />}
              component={RouterLink}
              to="/manual"
              // Beside the app, so the steps can be followed while they are read.
              target="_blank"
              {...COVERS_CARD}
            >
              Open user manual
            </Button>
          }
        />
      </Box>
      <VideoDialog open={watching} onClose={() => setWatching(false)} />
    </Page>
  );
}
