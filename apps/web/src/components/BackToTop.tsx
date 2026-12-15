import KeyboardArrowUpRoundedIcon from '@mui/icons-material/KeyboardArrowUpRounded';
import { Fab, Zoom, useScrollTrigger } from '@mui/material';
import { REDUCED_MOTION } from './landing/motion';

// A way back to the top of a long page, shown once the page has scrolled well past its first screen.
export default function BackToTop() {
  const shown = useScrollTrigger({ disableHysteresis: true, threshold: 1200 });
  const toTop = () => {
    const glide = !window.matchMedia(REDUCED_MOTION).matches;
    window.scrollTo({ top: 0, behavior: glide ? 'smooth' : 'auto' });
  };
  return (
    <Zoom in={shown}>
      <Fab
        size="small"
        aria-label="Back to top"
        onClick={toTop}
        sx={(theme) => ({
          position: 'fixed',
          right: { xs: 16, md: 24 },
          bottom: { xs: 16, md: 24 },
          zIndex: theme.zIndex.speedDial,
          bgcolor: 'background.paper',
          color: 'text.primary',
          border: 1,
          borderColor: 'divider',
          boxShadow: theme.shadows[3],
          '&:hover': { bgcolor: 'background.paper', color: 'primary.main' },
        })}
      >
        <KeyboardArrowUpRoundedIcon />
      </Fab>
    </Zoom>
  );
}
