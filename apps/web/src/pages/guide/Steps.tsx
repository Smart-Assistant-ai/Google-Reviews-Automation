import { Box, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { READING } from './Text';

// Things done in order, numbered. The list stays a real list for screen readers, though the
// numbers are drawn here.
export default function Steps({ items }: { items: ReactNode[] }) {
  return (
    <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1.5 }}>
      {items.map((item, i) => (
        <Box component="li" key={i} sx={{ display: 'flex', gap: 1.5 }}>
          <Box
            component="span"
            aria-hidden
            sx={{
              flexShrink: 0,
              width: 26,
              height: 26,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              fontSize: 13,
              fontWeight: 700,
              color: 'primary.main',
              bgcolor: 'action.hover',
            }}
          >
            {i + 1}
          </Box>
          <Typography component="div" sx={READING}>
            {item}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
