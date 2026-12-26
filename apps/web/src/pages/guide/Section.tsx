import { Box, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

// One topic of the guide. The id is its address: /guide#inbox opens the page there.
export default function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <Box
      component="section"
      id={id}
      aria-labelledby={`${id}-title`}
      // Clear of the topic picker, which stays at the top of the page on phones and tablets.
      sx={{ scrollMarginTop: { xs: 88, lg: 24 } }}
    >
      <Typography variant="h6" component="h2" id={`${id}-title`} sx={{ mb: 1.5 }}>
        {title}
      </Typography>
      <Stack spacing={2}>{children}</Stack>
    </Box>
  );
}
