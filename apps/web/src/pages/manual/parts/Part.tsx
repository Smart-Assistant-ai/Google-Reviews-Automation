import { Box, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

// A titled part of a topic. The first part of a topic needs no title of its own.
export default function Part({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Box component="section">
      <Typography variant="h6" component="h3" sx={{ fontSize: { xs: '1.125rem', md: '1.25rem' } }}>
        {title}
      </Typography>
      {intro && (
        <Typography component="div" color="text.secondary" sx={{ mt: 0.75, lineHeight: 1.65 }}>
          {intro}
        </Typography>
      )}
      {children && (
        <Stack spacing={2} sx={{ mt: 2 }}>
          {children}
        </Stack>
      )}
    </Box>
  );
}
