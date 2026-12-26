import { Link, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';

// The guide is for reading, so its text is a little larger and looser than on the other pages.
export const READING = { fontSize: 15, lineHeight: 1.7 };

export function Text({ children }: { children: ReactNode }) {
  return <Typography sx={READING}>{children}</Typography>;
}

export function Subtitle({ children }: { children: ReactNode }) {
  return (
    <Typography variant="subtitle1" component="h3" sx={{ pt: 1 }}>
      {children}
    </Typography>
  );
}

// A place in the app, opened with a click rather than looked for.
export function Go({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link component={RouterLink} to={to} sx={{ fontWeight: 600 }}>
      {children}
    </Link>
  );
}
