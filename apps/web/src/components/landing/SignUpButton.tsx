import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import { Button } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { ink } from '../../theme/publicTheme';
import { EASE_OUT, noMotion } from './motion';

// The public pages' main button, whose arrow nudges forward on hover. `light` is the white version
// for a dark panel.
export default function SignUpButton({ light = false }: { light?: boolean }) {
  return (
    <Button
      variant="contained"
      size="large"
      component={RouterLink}
      to="/signup"
      endIcon={<ArrowForwardRoundedIcon />}
      sx={{
        ...(light && { bgcolor: '#fff', color: ink.main, '&:hover': { bgcolor: '#E9F4F0' } }),
        '& .MuiButton-endIcon': { transition: `transform 200ms ${EASE_OUT}` },
        '&:hover .MuiButton-endIcon': { transform: 'translateX(4px)' },
        [noMotion]: { '&:hover .MuiButton-endIcon': { transform: 'none' } },
      }}
    >
      Start free trial
    </Button>
  );
}
