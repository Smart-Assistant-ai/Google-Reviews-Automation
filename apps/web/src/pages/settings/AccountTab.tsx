import {
  Alert,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { api } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import PasswordField from '../../components/PasswordField';
import { SectionTitle } from '../../components/Page';

export default function AccountTab() {
  const { session, reload, endSession } = useAuth();
  const [name, setName] = useState(session?.user.name ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  // The box can be closed while a delete waits, as a lost answer would otherwise keep it open.
  const deleteOpen = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  // One change at a time. A second click while the first was saving sent the same old password
  // again, which no longer matched, so both "changed" and "not right" showed together.
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  useEffect(() => setName(session?.user.name ?? ''), [session?.user.name]);
  const hasPassword = session?.user.hasPassword;
  // Said under the box as they type, rather than only after saving at the top of the page.
  const samePassword = !!hasPassword && !!newPassword && newPassword === currentPassword;

  const run = async (action: () => Promise<unknown>, message: string) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(message);
      return true;
    } catch (err) {
      setError((err as Error).message);
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const openDelete = () => {
    deleteOpen.current = true;
    setDeleting(true);
  };

  // Closing the box forgets the password typed in it, so it opens empty next time.
  const closeDelete = () => {
    deleteOpen.current = false;
    setDeleting(false);
    setDeletePassword('');
    setDeleteError('');
  };

  // A wrong password keeps the box open and says so there. Closing it put the message at the top
  // of the page, out of sight, so it looked as if nothing had happened.
  const deleteAccount = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setDeleteError('');
    try {
      await api.delete('/auth/me', { password: deletePassword || undefined });
      endSession();
    } catch (err) {
      // If the box was closed meanwhile, the top of the page is where it can be seen.
      const message = (err as Error).message;
      if (deleteOpen.current) setDeleteError(message);
      else setError(message);
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return (
    <Stack spacing={3}>
      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="success">{notice}</Alert>}

      <Card>
        <CardContent>
          <Stack spacing={2} alignItems="flex-start">
            <SectionTitle>Your details</SectionTitle>
            <Typography variant="body2" color="text.secondary">
              {session?.user.email}
            </Typography>
            <TextField
              label="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              fullWidth
              sx={{ maxWidth: 420 }}
            />
            <Button
              variant="contained"
              disabled={!name.trim() || busy}
              onClick={() =>
                void run(async () => {
                  await api.patch('/auth/me', { name });
                  await reload();
                }, 'Saved.')
              }
            >
              Save
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Stack spacing={2} alignItems="flex-start">
            <SectionTitle>{hasPassword ? 'Change password' : 'Set a password'}</SectionTitle>
            {hasPassword && (
              <PasswordField
                label="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                fullWidth
                sx={{ maxWidth: 420 }}
                autoComplete="current-password"
              />
            )}
            <PasswordField
              label="New password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              fullWidth
              sx={{ maxWidth: 420 }}
              error={samePassword}
              helperText={
                samePassword
                  ? 'Your new password must be different from your current password.'
                  : 'At least 8 characters'
              }
              autoComplete="new-password"
            />
            <Button
              variant="contained"
              disabled={!newPassword || samePassword || busy}
              onClick={() =>
                void run(async () => {
                  await api.post('/auth/change-password', {
                    currentPassword: currentPassword || undefined,
                    newPassword,
                  });
                  setCurrentPassword('');
                  setNewPassword('');
                  await reload();
                }, 'Password changed. Your other devices have been logged out.')
              }
            >
              Save password
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Stack spacing={1.5} alignItems="flex-start">
            <SectionTitle>Sign-in</SectionTitle>
            <Typography variant="body2" color="text.secondary">
              Google sign-in: {session?.user.hasGoogle ? 'linked' : 'not linked'}
            </Typography>
            <Button
              variant="outlined"
              disabled={busy}
              onClick={() =>
                void run(() => api.post('/auth/logout-all'), '').then((ok) => ok && endSession())
              }
            >
              Log out on all devices
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Stack spacing={1.5} alignItems="flex-start">
            <SectionTitle>Delete your account</SectionTitle>
            <Typography variant="body2" color="text.secondary">
              Removes your details. If you own a workspace with other people in it, transfer it
              first.
            </Typography>
            <Button color="error" variant="outlined" onClick={openDelete}>
              Delete account
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Dialog open={deleting} onClose={closeDelete} maxWidth="xs" fullWidth>
        <DialogTitle>Delete your account?</DialogTitle>
        <DialogContent>
          {deleteError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {deleteError}
            </Alert>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            This can&apos;t be undone.
          </Typography>
          {hasPassword && (
            <PasswordField
              label="Your password"
              fullWidth
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              autoComplete="current-password"
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDelete}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={busy || (!!hasPassword && !deletePassword)}
            onClick={() => void deleteAccount()}
          >
            Delete account
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
