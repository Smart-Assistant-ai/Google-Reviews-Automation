import { ButtonBase, Box } from '@mui/material';
import { useState } from 'react';
import { lifeSize, type Picture } from './picture';
import PictureDialog from './PictureDialog';

// A screenshot, opened larger with a click. Its size is given up front, so the text below it
// doesn't move when it loads, and a link to a later topic lands in the right place.
export default function Figure({ picture }: { picture: Picture }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ButtonBase
        onClick={() => setOpen(true)}
        aria-label={`Enlarge picture: ${picture.alt}`}
        sx={{
          display: 'block',
          width: '100%',
          // Never larger than life, so a small popup isn't blown up to the width of the page.
          maxWidth: lifeSize(picture),
          borderRadius: 1,
          border: 1,
          borderColor: 'divider',
          overflow: 'hidden',
          cursor: 'zoom-in',
          transition: 'border-color 150ms',
          '&:hover, &.Mui-focusVisible': { borderColor: 'primary.main' },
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
      </ButtonBase>
      <PictureDialog picture={picture} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
