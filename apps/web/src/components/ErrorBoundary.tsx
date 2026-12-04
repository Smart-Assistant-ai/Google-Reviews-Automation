import { Box, Button, Stack, Typography } from '@mui/material';
import { Component, type ErrorInfo, type ReactNode } from 'react';

// A mistake while drawing a page would otherwise take the whole app down with it, leaving a blank
// white page. This shows a way back instead.
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('The page failed to draw', error, info.componentStack);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Box
        role="alert"
        sx={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          p: 3,
          textAlign: 'center',
        }}
      >
        <Stack spacing={1.5} alignItems="center" sx={{ maxWidth: 420 }}>
          <Typography variant="h6">Something went wrong on this page</Typography>
          <Typography color="text.secondary">
            Reloading usually fixes it. Nothing you saved has been lost.
          </Typography>
          <Button variant="contained" onClick={() => window.location.reload()}>
            Reload the page
          </Button>
        </Stack>
      </Box>
    );
  }
}
