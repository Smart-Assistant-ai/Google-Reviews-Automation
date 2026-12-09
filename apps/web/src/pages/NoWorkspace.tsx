import { WORKSPACE_NAME_MAX, type LostWorkspace } from '@replypilot/shared';
import { Alert, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link as RouterLink, Navigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuthConfig } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import AuthLayout from '../components/AuthLayout';

const day = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

// Someone can end up with no workspace after leaving one or being removed. Someone else's doing is
// explained, so it isn't a mystery after a reload or the next time they log in.
function lostMessage(lost: LostWorkspace): string {
  return lost.reason === 'removed'
    ? `You were removed from ${lost.name} on ${day(lost.at)}, so you no longer have access to it. If that's a mistake, ask its owner to invite you again.`
    : `${lost.name} was deleted by its owner on ${day(lost.at)}, so you no longer have access to it.`;
}

export default function NoWorkspace() {
  const { session, workspace, reload, switchWorkspace, logout } = useAuth();
  const lost = useQuery({
    queryKey: ['lost-workspace', session?.user.id],
    queryFn: () => api.get<{ lost: LostWorkspace | null }>('/auth/me/lost-workspace'),
    enabled: !!session && !workspace,
  }).data?.lost;
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  // Several quick clicks on Create made several workspaces, so it sends one request at a time.
  const [saving, setSaving] = useState(false);
  const running = useRef(false);
  // Joining someone else's workspace takes an emailed invitation.
  const emails = useAuthConfig().data?.emails === true;

  if (workspace) return <Navigate to="/" replace />;

  const create = async () => {
    if (running.current) return;
    running.current = true;
    setSaving(true);
    setError('');
    try {
      const created = await api.post<{ id: string }>('/workspaces', { name });
      switchWorkspace(created.id);
      await reload();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      running.current = false;
      setSaving(false);
    }
  };

  return (
    <AuthLayout>
      <Card>
        <CardContent sx={{ p: { xs: 3, md: 5 } }}>
          <Stack spacing={2}>
            <Typography variant="h5">You&apos;re not in a workspace</Typography>
            {lost && <Alert severity="info">{lostMessage(lost)}</Alert>}
            <Typography color="text.secondary">
              Create one for your business{emails && ', or ask a teammate to invite you'}.
            </Typography>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Business name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              inputProps={{ maxLength: WORKSPACE_NAME_MAX }}
              fullWidth
            />
            <Button
              variant="contained"
              size="large"
              disabled={!name.trim() || saving}
              onClick={() => void create()}
            >
              Create workspace
            </Button>
            {/* Admin needs no workspace, so staff can go straight there. */}
            {session?.user.superAdmin && (
              <Button variant="outlined" size="large" component={RouterLink} to="/admin">
                Open Admin
              </Button>
            )}
            <Button onClick={() => void logout()}>Log out</Button>
          </Stack>
        </CardContent>
      </Card>
    </AuthLayout>
  );
}
