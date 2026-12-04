import {
  Alert,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect, useState, type FormEvent } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { useAuthConfig } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import AuthLayout from '../components/AuthLayout';
import PasswordField from '../components/PasswordField';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { endSession } = useAuth();
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // The link is checked on opening, so one already used or out of date says so before anyone types
  // a new password. If the check itself can't be made, the form shows, and saving says what's wrong.
  const [link, setLink] = useState<'checking' | 'usable' | 'unusable'>(
    token ? 'checking' : 'unusable',
  );
  const emails = useAuthConfig().data?.emails === true;

  useEffect(() => {
    if (!token) return;
    let current = true;
    api
      .post('/auth/reset-password/check', { token })
      .then(() => current && setLink('usable'))
      .catch((err) => {
        if (!current) return;
        setLink(err instanceof ApiError && err.code === 'invalid_token' ? 'unusable' : 'usable');
      });
    return () => {
      current = false;
    };
  }, [token]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/reset-password', { token, password });
      // Every session just ended, including one in this browser.
      endSession();
      setDone(true);
    } catch (err) {
      // Ran out while the page was open: the same screen as a link that was out of date on opening.
      if (err instanceof ApiError && err.code === 'invalid_token') setLink('unusable');
      else setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <Card>
        <CardContent sx={{ p: { xs: 3, md: 5 } }}>
          <Typography variant="h5" sx={{ mb: 2 }}>
            Choose a new password
          </Typography>
          {link === 'checking' && !done ? (
            <Stack alignItems="center" sx={{ py: 3 }}>
              <CircularProgress aria-label="Checking the link" />
            </Stack>
          ) : link === 'unusable' && !done ? (
            <Stack spacing={2} alignItems="flex-start">
              <Alert severity="error" sx={{ alignSelf: 'stretch' }}>
                This link has expired or was already used. A reset link works once, for an hour.
              </Alert>
              {emails && (
                <Button variant="contained" component={RouterLink} to="/forgot-password">
                  Send me a new link
                </Button>
              )}
              <Link component={RouterLink} to="/login">
                Back to log in
              </Link>
            </Stack>
          ) : done ? (
            <>
              <Alert severity="success">
                Your password is changed, and you&apos;ve been logged out on every device.
              </Alert>
              <Link component={RouterLink} to="/login" sx={{ display: 'block', mt: 3 }}>
                Log in
              </Link>
            </>
          ) : (
            <form onSubmit={(e) => void submit(e)}>
              <Stack spacing={2}>
                {error && <Alert severity="error">{error}</Alert>}
                <PasswordField
                  label="New password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  fullWidth
                  helperText="At least 8 characters"
                  autoComplete="new-password"
                />
                <Button type="submit" variant="contained" size="large" disabled={busy}>
                  Change password
                </Button>
              </Stack>
            </form>
          )}
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
