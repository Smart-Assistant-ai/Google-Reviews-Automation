import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import { IconButton, Tooltip, type IconButtonProps } from '@mui/material';
import { useColorMode } from './ColorModeContext';

// Switches between light and dark. It shows the mode it switches to, and says so.
export default function ColorModeButton({
  size = 'small',
  sx,
}: Pick<IconButtonProps, 'size' | 'sx'>) {
  const { mode, toggle } = useColorMode();
  const label = mode === 'dark' ? 'Light mode' : 'Dark mode';
  return (
    <Tooltip title={label}>
      <IconButton size={size} onClick={toggle} aria-label={label} sx={sx}>
        {mode === 'dark' ? (
          <LightModeRoundedIcon fontSize="small" />
        ) : (
          <DarkModeRoundedIcon fontSize="small" />
        )}
      </IconButton>
    </Tooltip>
  );
}
