import { WORKSPACE_NAME_MAX } from '@replypilot/shared';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useBilling, useWorkspaceId, wsPath } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { SectionTitle } from '../../components/Page';

export default function WorkspaceTab() {
  const { workspace, reload } = useAuth();
  const workspaceId = useWorkspaceId();
  const { data: billing } = useBilling();
  // A paid plan ends with the workspace, so the owner knows the card stops being charged. Unless
  // a live plan is shown, the warning still covers one there may be: our copy can miss a plan paid
  // moments ago, and the plan may not have loaded. Only a server with billing off has none.
  const paying = ['active', 'trialing', 'past_due'].includes(billing?.plan?.status ?? '');
  const plan = paying
    ? 'Your plan'
    : billing?.state === 'free'
      ? null
      : 'Any plan this workspace has';
  const navigate = useNavigate();
  const [name, setName] = useState(workspace?.name ?? '');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [confirmName, setConfirmName] = useState('');
  const [deleteError, setDeleteError] = useState('');
  // One delete at a time. The box can still be closed while it waits, as a lost answer would
  // otherwise keep it open for good.
  const [removing, setRemoving] = useState(false);
  const removingNow = useRef(false);
  const deleteOpen = useRef(false);
  // Quick clicks on Save each sent the rename and each showed in Activity, so it saves once at a time.
  const [saving, setSaving] = useState(false);
  const running = useRef(false);
  // The name is saved trimmed, so a trailing space is no change.
  const unchanged = name.trim() === workspace?.name;

  useEffect(() => setName(workspace?.name ?? ''), [workspace?.name]);

  const rename = async () => {
    if (running.current) return;
    running.current = true;
    setSaving(true);
    setError('');
    try {
      await api.patch(wsPath(workspaceId, ''), { name });
      await reload();
      setName((current) => current.trim());
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      running.current = false;
      setSaving(false);
    }
  };

  const openDelete = () => {
    deleteOpen.current = true;
    setDeleting(true);
  };

  // Closing the box forgets what was typed in it, so it opens empty next time.
  const closeDelete = () => {
    deleteOpen.current = false;
    setDeleting(false);
    setConfirmName('');
    setDeleteError('');
  };

  const remove = async () => {
    if (removingNow.current) return;
    removingNow.current = true;
    setRemoving(true);
    setDeleteError('');
    try {
      await api.delete(wsPath(workspaceId, ''));
      await reload();
      closeDelete();
      navigate('/');
    } catch (err) {
      // Said in the box, where the owner is looking, not behind it at the top of the page. If the
      // box was closed meanwhile, the top of the page is where it can be seen.
      const message = (err as Error).message;
      if (deleteOpen.current) setDeleteError(message);
      else setError(message);
    } finally {
      removingNow.current = false;
      setRemoving(false);
    }
  };

  return (
    <Stack spacing={3}>
      {error && <Alert severity="error">{error}</Alert>}
      <Card>
        <CardContent>
          <Stack spacing={2} alignItems="flex-start">
            <SectionTitle>Workspace name</SectionTitle>
            <TextField
              value={name}
              onChange={(e) => setName(e.target.value)}
              fullWidth
              sx={{ maxWidth: 420 }}
              inputProps={{ 'aria-label': 'Workspace name', maxLength: WORKSPACE_NAME_MAX }}
            />
            <Button
              variant="contained"
              disabled={!name.trim() || unchanged || saving}
              onClick={() => void rename()}
            >
              Save
            </Button>
          </Stack>
        </CardContent>
      </Card>
      {workspace?.role === 'owner' && (
        <Card>
          <CardContent>
            <Stack spacing={1.5} alignItems="flex-start">
              <SectionTitle>Delete this workspace</SectionTitle>
              <Typography variant="body2" color="text.secondary">
                Disconnects Google and deletes all stored reviews and replies, for everyone. Replies
                already on Google stay there.
                {plan && ` ${plan} is cancelled too, so the card isn't charged again.`}
              </Typography>
              <Button color="error" variant="outlined" onClick={openDelete}>
                Delete workspace
              </Button>
            </Stack>
          </CardContent>
        </Card>
      )}
      <Dialog open={deleting} onClose={closeDelete} maxWidth="xs" fullWidth>
        <DialogTitle>Delete {workspace?.name}?</DialogTitle>
        <DialogContent>
          {deleteError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {deleteError}
            </Alert>
          )}
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            This can&apos;t be undone.
            {plan && ` ${plan} is cancelled at once, with no refund for time already paid.`} Type
            the workspace name to confirm.
          </Typography>
          <TextField
            fullWidth
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
            inputProps={{ 'aria-label': 'Confirm workspace name' }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDelete}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={confirmName !== workspace?.name || removing}
            onClick={() => void remove()}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
      <Box>
        <Snackbar
          open={saved}
          autoHideDuration={2500}
          onClose={() => setSaved(false)}
          message="Saved"
        />
      </Box>
    </Stack>
  );
}
