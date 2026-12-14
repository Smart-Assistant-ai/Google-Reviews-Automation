import { Box, Typography } from '@mui/material';
import type { ReactNode } from 'react';

// The centred heading that opens each section of the home page: a small label, then the title.
export default function SectionHeading({
  eyebrow,
  title,
  children,
  level = 'h2',
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
  // h1 when the section opens its own page.
  level?: 'h1' | 'h2';
}) {
  return (
    <Box sx={{ textAlign: 'center', maxWidth: 680, mx: 'auto' }}>
      <Typography
        variant="overline"
        color="primary"
        sx={{ fontWeight: 700, letterSpacing: '0.1em', lineHeight: 1.5 }}
      >
        {eyebrow}
      </Typography>
      <Typography
        variant="h4"
        component={level}
        // Even line lengths, so a title never ends with one word on its own line.
        sx={{
          mt: 1,
          fontSize: { xs: '1.875rem', md: '2.625rem' },
          lineHeight: 1.12,
          textWrap: 'balance',
        }}
      >
        {title}
      </Typography>
      {children && (
        <Typography color="text.secondary" sx={{ mt: 2, fontSize: '1.0625rem' }}>
          {children}
        </Typography>
      )}
    </Box>
  );
}
