import { Box } from '@mui/material';
import type { ReactNode } from 'react';

// Words with the picture they talk about beside them, or below them where there isn't space.
export default function Split({
  picture,
  align = 'center',
  children,
}: {
  picture: ReactNode;
  align?: 'center' | 'start';
  children: ReactNode;
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: { xs: 3, md: 5 },
        alignItems: align,
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
      }}
    >
      <Box>{children}</Box>
      {picture}
    </Box>
  );
}
