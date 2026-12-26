import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import { Box, Button, Dialog, IconButton, Stack, Typography } from '@mui/material';
import { TOUR_VIDEO } from './links';
import VideoPlayer from './VideoPlayer';

// The demo in a popup over the page. The player is only there while it is open, so closing it
// stops the sound and nothing loads from Drive until someone asks for the video.
export default function VideoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      aria-labelledby="demo-title"
      PaperProps={{
        sx: {
          m: { xs: 1.5, sm: 4 },
          width: { xs: 'calc(100% - 24px)', sm: 'calc(100% - 64px)' },
          // As wide as the height allows, so the whole video fits without scrolling.
          maxWidth: 'min(1040px, calc((100dvh - 200px) * 16 / 9)) !important',
          minWidth: { sm: 420 },
          borderRadius: '16px',
          // A phone on its side: smaller margins, so the whole video is in view.
          '@media (max-height: 480px)': { my: 1.5, maxHeight: 'calc(100% - 24px)' },
        },
      }}
    >
      <Stack direction="row" alignItems="center" sx={{ pl: 2.5, pr: 1.5, py: 1.25 }}>
        <Typography id="demo-title" variant="subtitle1" component="h2" sx={{ flex: 1 }}>
          Product demo
        </Typography>
        <IconButton onClick={onClose} aria-label="Close the demo">
          <CloseRoundedIcon />
        </IconButton>
      </Stack>
      <VideoPlayer />
      <Box
        sx={{
          pl: 2.5,
          pr: 1.5,
          py: 1,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          columnGap: 2,
        }}
      >
        {/* Drive's player ignores a click made while it is still loading. */}
        <Typography variant="body2" color="text.secondary">
          Give it a few seconds to load, then press play.
        </Typography>
        <Button
          size="small"
          sx={{ ml: 'auto' }}
          href={TOUR_VIDEO.url}
          target="_blank"
          rel="noopener noreferrer"
          endIcon={<OpenInNewRoundedIcon />}
        >
          Not playing? Open it in a new tab
        </Button>
      </Box>
    </Dialog>
  );
}
