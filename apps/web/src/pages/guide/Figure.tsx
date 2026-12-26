import { Box } from '@mui/material';

export interface Picture {
  src: string;
  width: number;
  height: number;
  // Says what the picture shows, for anyone who can't see it.
  alt: string;
}

// A screenshot. Its size is given up front, so the text below it doesn't move when it loads, and
// a link to a later topic lands in the right place.
export default function Figure({ picture }: { picture: Picture }) {
  return (
    <Box
      component="img"
      src={picture.src}
      width={picture.width}
      height={picture.height}
      alt={picture.alt}
      loading="lazy"
      decoding="async"
      sx={{
        display: 'block',
        width: '100%',
        height: 'auto',
        borderRadius: 2,
        border: 1,
        borderColor: 'divider',
      }}
    />
  );
}
