import ZoomInRoundedIcon from '@mui/icons-material/ZoomInRounded';
import { Box, ButtonBase } from '@mui/material';
import { useState } from 'react';
import { lifeSize, type PictureFile } from './pictureFile';
import PictureDialog from './PictureDialog';
import { accentWash, useAccent } from './accents';

// A screenshot on a wash of the topic's colour, opened larger with a click. Its size is given up
// front, so the text below it doesn't move when it loads.
export default function Picture({ picture }: { picture: PictureFile }) {
  const [open, setOpen] = useState(false);
  const accent = useAccent();
  return (
    <Box
      sx={(theme) => ({
        p: { xs: 1.5, md: 3 },
        borderRadius: '16px',
        bgcolor: accentWash(theme, accent),
      })}
    >
      <ButtonBase
        onClick={() => setOpen(true)}
        aria-label={`Enlarge picture: ${picture.alt}`}
        sx={{
          display: 'block',
          width: '100%',
          // Never larger than life, so a small popup isn't blown up to the width of the page.
          maxWidth: lifeSize(picture),
          mx: 'auto',
          borderRadius: '10px',
          overflow: 'hidden',
          cursor: 'zoom-in',
          boxShadow: '0 1px 2px rgba(9, 30, 25, 0.12), 0 12px 32px rgba(9, 30, 25, 0.14)',
          '&.Mui-focusVisible': { outline: '3px solid', outlineColor: 'primary.main' },
          '&:hover .zoom, &.Mui-focusVisible .zoom': { opacity: 1 },
        }}
      >
        <Box
          component="img"
          src={picture.src}
          alt=""
          loading="lazy"
          decoding="async"
          sx={{
            display: 'block',
            width: '100%',
            aspectRatio: `${picture.width} / ${picture.height}`,
          }}
        />
        <Box
          className="zoom"
          aria-hidden
          sx={{
            position: 'absolute',
            right: 10,
            bottom: 10,
            width: 34,
            height: 34,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            color: '#fff',
            bgcolor: 'rgba(11, 17, 16, 0.72)',
            // Always there on a touch screen, where nothing hovers to reveal it.
            opacity: { xs: 1, md: 0 },
            transition: 'opacity 150ms',
          }}
        >
          <ZoomInRoundedIcon sx={{ fontSize: 20 }} />
        </Box>
      </ButtonBase>
      <PictureDialog picture={picture} open={open} onClose={() => setOpen(false)} />
    </Box>
  );
}
