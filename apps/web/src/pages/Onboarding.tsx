import { hasAtLeast } from '@replypilot/shared';
import LinkRoundedIcon from '@mui/icons-material/LinkRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { Navigate, Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import {
  useAuthConfig,
  useGoogleStatus,
  useRefreshWorkspaceData,
  useWorkspaceId,
  wsPath,
} from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import GoogleEmptyState from '../components/GoogleEmptyState';
import LocationPicker from '../components/LocationPicker';
import Logo from '../components/Logo';
import ColorModeButton from '../theme/ColorModeButton';
import OutboxLink from '../components/OutboxLink';
import ResendVerificationButton from '../components/ResendVerificationButton';
import { usePageRestored } from '../components/pageRestored';
import WorkspaceSwitcher from '../components/WorkspaceSwitcher';

const CONNECT_ERRORS: Record<string, string> = {
  google_state:
    'That connection link expired or was opened in a different browser. Please try again.',
  google_denied: 'Google access was not granted, so nothing was connected.',
  google_failed: 'We could not finish connecting to Google. Please try again.',
};

export default function Onboarding() {
  const { session, workspace, switchWorkspace, logout } = useAuth();
  const workspaceId = useWorkspaceId();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const refresh = useRefreshWorkspaceData();
  const { data: status, isLoading } = useGoogleStatus();
  const { data: config } = useAuthConfig();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(CONNECT_ERRORS[params.get('error') ?? ''] ?? '');
  // Back from Google's page can show this one as it was left, with Connect still greyed out. It is
  // read again first, as the accounts may have changed since.
  usePageRestored(() => {
    setBusy(true);
    void refresh().finally(() => setBusy(false));
  });

  // Google sends the person back to whichever workspace they started from.
  const fromWorkspace = params.get('workspace');
  useEffect(() => {
    if (fromWorkspace) switchWorkspace(fromWorkspace);
  }, [fromWorkspace, switchWorkspace]);

  if (!workspace) return <Navigate to="/no-workspace" replace />;
  if (!hasAtLeast(workspace.role, 'admin')) return <Navigate to="/inbox" replace />;

  // With email off there is no way to confirm one, so connecting doesn't wait on it.
  const verified = session?.user.emailVerified || config?.emails !== true;
  const managed = status?.locations.filter((l) => l.status !== 'available') ?? [];
  const available = status?.locations.filter((l) => l.status === 'available') ?? [];
  // Someone who already manages locations only stays here to see a failed connect, or to pick
  // from a Google account they just added.
  const justConnected = params.get('google_connected') === 'true';
  const hasFailure = params.get('google_connected') === 'false';
  if (managed.length > 0 && !hasFailure && !(justConnected && available.length > 0))
    return <Navigate to="/inbox" replace />;

  const connect = async () => {
    setBusy(true);
    setError('');
    try {
      const { url } = await api.post<{ url: string }>(
        wsPath(workspaceId, '/google/connections/start'),
      );
      window.location.href = url;
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const choose = async (locationIds: string[]) => {
    setBusy(true);
    setError('');
    try {
      await api.post(wsPath(workspaceId, '/google/locations/select'), { locationIds });
      await refresh();
      navigate('/inbox');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const blocked = status?.connections.find((c) => c.apiError);

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: { xs: 3, md: 6 } }}>
      <Container maxWidth="sm">
        <Stack direction="row" alignItems="center" flexWrap="wrap" rowGap={2}>
          <Box
            sx={{
              flex: 1,
              // A smaller name keeps Log out beside it on the narrowest phones.
              '@media (max-width: 359px)': { '& h6': { fontSize: '1rem' } },
            }}
          >
            <Logo />
          </Box>
          {/* Someone who just made a new workspace can still get back to their others from here.
              On phones it takes a line of its own under the logo, as the row can't hold it too. */}
          {session && session.workspaces.length > 1 && (
            <Box
              sx={{
                minWidth: 180,
                mr: { sm: 1 },
                order: { xs: 1, sm: 0 },
                width: { xs: '100%', sm: 'auto' },
              }}
            >
              <WorkspaceSwitcher />
            </Box>
          )}
          <ColorModeButton sx={{ mr: 0.5, color: 'text.secondary' }} />
          <Button size="small" onClick={() => void logout()}>
            Log out
          </Button>
        </Stack>
        <Card sx={{ mt: 5 }}>
          <CardContent sx={{ p: { xs: 3, md: 5 } }}>
            {isLoading ? (
              <CircularProgress />
            ) : hasFailure && managed.length > 0 ? (
              <Stack spacing={3} alignItems="flex-start">
                <Typography variant="h5">That account wasn&apos;t connected</Typography>
                <Alert severity="error" sx={{ alignSelf: 'stretch' }}>
                  {error}
                </Alert>
                <Button variant="contained" onClick={() => navigate('/settings?tab=google')}>
                  Back to Settings
                </Button>
              </Stack>
            ) : available.length > 0 ? (
              <Stack spacing={3} alignItems="flex-start">
                <Typography variant="h5">Choose your locations</Typography>
                <Typography color="text.secondary">
                  We&apos;ll load reviews only for the locations you pick. You can change this later
                  in Settings.
                </Typography>
                <LocationPicker
                  locations={available}
                  submitLabel="Manage these locations"
                  busy={busy}
                  error={error}
                  onSubmit={(ids) => void choose(ids)}
                />
                {managed.length > 0 && (
                  <Button onClick={() => navigate('/inbox')}>Skip for now</Button>
                )}
              </Stack>
            ) : blocked ? (
              <GoogleEmptyState connection={blocked} bare />
            ) : (
              <Stack spacing={3} alignItems="flex-start">
                <Typography variant="h5">Connect your Google Business Profile</Typography>
                {error && (
                  <Alert severity="error" sx={{ alignSelf: 'stretch' }}>
                    {error}
                  </Alert>
                )}
                {!verified && (
                  <Alert severity="warning" sx={{ alignSelf: 'stretch' }}>
                    Confirm your email first. We sent a link to {session?.user.email}.
                    <OutboxLink />
                    <ResendVerificationButton sx={{ ml: 1 }} />
                  </Alert>
                )}
                <Typography color="text.secondary">
                  Sign in with the Google account that owns or manages your Business Profile.
                  We&apos;ll read your reviews and only post replies you approve.
                </Typography>
                <Button
                  variant="contained"
                  size="large"
                  startIcon={<LinkRoundedIcon />}
                  onClick={() => void connect()}
                  disabled={busy || !verified}
                >
                  Connect Google Business Profile
                </Button>
                <Typography variant="caption" color="text.secondary">
                  You can disconnect anytime from Settings. We delete its review data when you do.
                  See what we do with your Google data in our{' '}
                  <Link component={RouterLink} to="/privacy" target="_blank">
                    privacy policy
                  </Link>
                  .
                </Typography>
              </Stack>
            )}
          </CardContent>
        </Card>
        {/* Signing up lands here, before the menu with the guide in it is ever seen. */}
        <Stack direction="row" spacing={1} justifyContent="center" sx={{ mt: 3 }}>
          <MenuBookRoundedIcon fontSize="small" color="primary" />
          <Typography variant="body2" color="text.secondary">
            New here?{' '}
            <Link component={RouterLink} to="/guide" sx={{ fontWeight: 600 }}>
              Watch the short tour or read the user guide
            </Link>
          </Typography>
        </Stack>
      </Container>
    </Box>
  );
}
