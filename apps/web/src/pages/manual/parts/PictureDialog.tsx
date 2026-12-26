import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { Box, Dialog, IconButton } from '@mui/material';
import { lifeSize, type PictureFile } from './pictureFile';

// A screenshot as large as the screen allows, for reading its small print. A phone is too narrow
// for that, so there it is shown at its real size and moved around with a finger.
export default function PictureDialog({
  picture,
  open,
  onClose,
}: {
  picture: PictureFile;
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
      <Box sx={{ overflow: 'auto', maxHeight: { xs: 'calc(100dvh - 16px)', md: 'none' } }}>
        <Box
          component="img"
          src={picture.src}
          alt={picture.alt}
          sx={{
            display: 'block',
            width: { xs: lifeSize(picture), md: 'auto' },
            maxWidth: { md: '100%' },
            maxHeight: { md: 'calc(100dvh - 64px)' },
          }}
        />
      </Box>
    </Dialog>
  );
}
