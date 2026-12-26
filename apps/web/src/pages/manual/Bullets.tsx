import { Box, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { READING } from './Text';

export default function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5, '& li + li': { mt: 0.75 } }}>
      {items.map((item, i) => (
        <Typography component="li" key={i} sx={READING}>
          {item}
        </Typography>
      ))}
    </Box>
  );
}
