import { APP_NAME } from '@replypilot/shared';
import { Box, Container, Link, Stack } from '@mui/material';
import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import ColorModeButton from '../theme/ColorModeButton';
import Logo from './Logo';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: { xs: 3, md: 6 } }}>
      <Container maxWidth="sm">
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          {/* The way back from pages reached by an email link, such as the local inbox. */}
          <Link
            component={RouterLink}
            to="/"
            underline="none"
            color="inherit"
            aria-label={`${APP_NAME} home`}
          >
            <Logo />
          </Link>
          <ColorModeButton size="medium" sx={{ color: 'text.secondary' }} />
        </Stack>
        <Box sx={{ mt: 5 }}>{children}</Box>
      </Container>
    </Box>
  );
}
