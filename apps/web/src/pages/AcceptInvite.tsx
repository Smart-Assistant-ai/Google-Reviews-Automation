import { APP_NAME } from '@replypilot/shared';
import type { InvitationPreview } from '@replypilot/shared';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import AuthLayout from '../components/AuthLayout';

export default function AcceptInvite() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const { session, loading, reload, logout } = useAuth();
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [declined, setDeclined] = useState(false);

  useEffect(() => {
    api
      .get<InvitationPreview>('/invitations/preview', { token })
      .then(setPreview)
      .catch((err: Error) => setError(err.message));
  }, [token]);

  const accept = async () => {
    setBusy(true);
    setError('');
    try {
      await api.post('/invitations/accept', { token });
      await reload();
      navigate('/');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  // Says no from the link, with or without an account. The owner sees it in their Team tab.
  const decline = async () => {
    setBusy(true);
    setError('');
    try {
      await api.post('/invitations/decline', { token });
      setDeclined(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDeclining(false);
      setBusy(false);
    }
  };

  const query = `?invite=${encodeURIComponent(token)}`;
  const rightPerson = session && preview && session.user.email === preview.email;
  // Someone logged in as another person logs out first, as for accepting.
  const canDecline = !session || rightPerson;

  if (declined && preview) {
    return (
      <AuthLayout>
        <Card>
          <CardContent sx={{ p: { xs: 3, md: 5 } }}>
            <Stack spacing={2} alignItems="flex-start">
              <Typography variant="h5">Invitation declined</Typography>
              <Typography color="text.secondary">
                You won&apos;t join {preview.workspaceName}, and the link no longer works. If you
                change your mind, ask them to invite you again.
              </Typography>
              <Button component={RouterLink} to="/" variant="outlined">
                Go to {APP_NAME}
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <Card>
        <CardContent sx={{ p: { xs: 3, md: 5 } }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          {(loading || (!preview && !error)) && <CircularProgress />}
          {preview && !loading && (
            <Stack spacing={2} alignItems="flex-start">
              <Typography variant="h5">Join {preview.workspaceName}</Typography>
              <Typography color="text.secondary">
                This invitation is for <strong>{preview.email}</strong>, as{' '}
                {preview.role === 'admin' ? 'an admin' : 'a team member'}.
              </Typography>
              {rightPerson ? (
                <Button
                  variant="contained"
                  size="large"
                  disabled={busy}
                  onClick={() => void accept()}
                >
                  Accept invitation
                </Button>
              ) : session ? (
                <>
                  <Alert severity="warning" sx={{ alignSelf: 'stretch' }}>
                    You&apos;re logged in as {session.user.email}. Log out to accept this
                    invitation.
                  </Alert>
                  <Button variant="outlined" onClick={() => void logout()}>
                    Log out
                  </Button>
                </>
              ) : preview.accountExists ? (
                <Button
                  component={RouterLink}
                  to={`/login${query}`}
                  variant="contained"
                  size="large"
                >
                  Log in to accept
                </Button>
              ) : (
                <Button
                  component={RouterLink}
                  to={`/signup${query}`}
                  variant="contained"
                  size="large"
                >
                  Create your account
                </Button>
              )}
              {canDecline && (
                <Button color="inherit" disabled={busy} onClick={() => setDeclining(true)}>
                  Decline invitation
                </Button>
              )}
            </Stack>
          )}
        </CardContent>
      </Card>
      <Dialog open={declining} onClose={() => setDeclining(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Decline this invitation?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            You won&apos;t join {preview?.workspaceName}. They&apos;ll see that you declined, and
            this link will stop working.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeclining(false)}>Keep it</Button>
          <Button color="error" disabled={busy} onClick={() => void decline()}>
            Decline
          </Button>
        </DialogActions>
      </Dialog>
    </AuthLayout>
  );
}
