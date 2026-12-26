import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import { Box } from '@mui/material';
import { noMotion } from '../../components/landing/motion';
import { brand } from '../../theme';
import demo from './images/demo.webp';
import { TOUR_VIDEO } from './links';

// The picture that stands for the video: the app on the green of the video's own title, with a play
// button. The player itself loads only once someone asks for it.
export default function DemoCover() {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'relative',
        height: '100%',
        overflow: 'hidden',
        background: `linear-gradient(135deg, ${brand.main}, ${brand.dark})`,
      }}
    >
      <Box
        component="img"
        src={demo}
        alt=""
        sx={{
          position: 'absolute',
          top: '14%',
          left: '50%',
          width: '76%',
          transform: 'translateX(-50%)',
          borderRadius: '10px 10px 0 0',
          boxShadow: '0 12px 40px rgba(4, 28, 22, 0.45)',
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(180deg, rgba(6, 45, 36, 0) 40%, rgba(6, 45, 36, 0.4))',
        }}
      />
      <Box
        className="play"
        sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: 68,
          height: 68,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          transform: 'translate(-50%, -50%)',
          transition: 'transform 200ms ease',
          [noMotion]: { transition: 'none' },
          color: brand.dark,
          bgcolor: '#fff',
          boxShadow: '0 0 0 10px rgba(255, 255, 255, 0.24), 0 10px 28px rgba(4, 28, 22, 0.4)',
        }}
      >
        <PlayArrowRoundedIcon sx={{ fontSize: 40 }} />
      </Box>
      <Box
        sx={{
          position: 'absolute',
          right: 12,
          bottom: 12,
          px: 1,
          py: 0.25,
          borderRadius: '6px',
          fontSize: 13,
          fontWeight: 600,
          color: '#fff',
          bgcolor: 'rgba(6, 20, 17, 0.78)',
        }}
      >
        {TOUR_VIDEO.length}
      </Box>
    </Box>
  );
}
