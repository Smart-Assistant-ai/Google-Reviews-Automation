import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { Box, Dialog, IconButton } from '@mui/material';
import type { Picture } from './picture';

// A screenshot as large as the screen allows, for reading its small print.
export default function PictureDialog({
  picture,
  open,
  onClose,
}: {
  picture: Picture;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      aria-label={picture.alt}
      PaperProps={{ sx: { m: { xs: 1, md: 4 }, maxWidth: 'none' } }}
    >
      <IconButton
        onClick={onClose}
        aria-label="Close the picture"
        autoFocus
        sx={{
          position: 'absolute',
          top: 8,
          right: 8,
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'divider',
          '&:hover': { bgcolor: 'background.paper', color: 'primary.main' },
        }}
      >
        <CloseRoundedIcon fontSize="small" />
      </IconButton>
      <Box
        component="img"
        src={picture.src}
        alt={picture.alt}
        sx={{
          display: 'block',
          maxWidth: '100%',
          maxHeight: { xs: 'calc(100dvh - 16px)', md: 'calc(100dvh - 64px)' },
          objectFit: 'contain',
        }}
      />
    </Dialog>
  );
}
