import {
  PLANS,
  SALES_EMAIL,
  hasAtLeast,
  smallestPlanFor,
  type Invitation,
  type Member,
} from '@replypilot/shared';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormGroup,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { api } from '../../api/client';
import {
  useBilling,
  useInvitations,
  useMembers,
  useRefreshWorkspaceData,
  useWorkspaceId,
  wsPath,
} from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { timeAgo } from '../../components/format';
import OutboxLink from '../../components/OutboxLink';
import { managedLocations, useShell } from '../../layout/ShellContext';
import { SectionTitle } from '../../components/Page';

function LocationChooser({
  value,
  onChange,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const { status } = useShell();
  const locations = managedLocations(status);
  if (locations.length === 0)
    return (
      <Typography variant="caption" color="text.secondary">
        No locations to choose from yet.
      </Typography>
    );
  return (
    <FormGroup>
      {locations.map((location) => (
        <FormControlLabel
          key={location.id}
          label={location.title}
          control={
            <Checkbox
              size="small"
              checked={value.includes(location.id)}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? [...value, location.id]
                    : value.filter((id) => id !== location.id),
                )
              }
            />
          }
        />
      ))}
    </FormGroup>
  );
}

function AccessFields({
  role,
  setRole,
  scopeAll,
  setScopeAll,
  locationIds,
  setLocationIds,
}: {
  role: 'admin' | 'member';
  setRole: (role: 'admin' | 'member') => void;
  scopeAll: boolean;
  setScopeAll: (scopeAll: boolean) => void;
  locationIds: string[];
  setLocationIds: (ids: string[]) => void;
}) {
  return (
    <Stack spacing={2}>
      <TextField
        select
        label="Role"
        value={role}
        onChange={(e) => setRole(e.target.value as 'admin' | 'member')}
        fullWidth
      >
        <MenuItem value="admin">Admin: manages Google, locations and the team</MenuItem>
        <MenuItem value="member">Member: reads reviews and replies</MenuItem>
      </TextField>
      {role === 'member' && (
        <>
          <TextField
            select
            label="Locations"
            value={scopeAll ? 'all' : 'some'}
            onChange={(e) => setScopeAll(e.target.value === 'all')}
            fullWidth
          >
            <MenuItem value="all">All locations</MenuItem>
            <MenuItem value="some">Only the ones I choose</MenuItem>
          </TextField>
          {!scopeAll && <LocationChooser value={locationIds} onChange={setLocationIds} />}
        </>
      )}
    </Stack>
  );
}

export default function TeamTab() {
  const { workspace, session, reload } = useAuth();
  const role = workspace?.role ?? 'member';
  const isAdmin = hasAtLeast(role, 'admin');
  const isOwner = role === 'owner';
  const workspaceId = useWorkspaceId();
  const refresh = useRefreshWorkspaceData();
  const { status } = useShell();
  const titles = new Map((status?.locations ?? []).map((l) => [l.id, l.title]));
  const { data: members } = useMembers();
  const { data: invitations } = useInvitations(isAdmin);
  const limits = useBilling().data?.limits;

  const [error, setError] = useState('');
  const [inviting, setInviting] = useState(false);
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'member'>('member');
  const [inviteAll, setInviteAll] = useState(true);
  const [inviteLocations, setInviteLocations] = useState<string[]>([]);
  const [editing, setEditing] = useState<Member | null>(null);
  const [transferTo, setTransferTo] = useState<Member | null>(null);
  const [notice, setNotice] = useState('');
  // Shown inside the invite box, which would otherwise cover the page's own error.
  const [inviteError, setInviteError] = useState('');
  const [sending, setSending] = useState(false);
  // The pending invitation being sent again or revoked, so its buttons can't be clicked twice.
  const [busyInvitation, setBusyInvitation] = useState<string | null>(null);

  if (!members) return <CircularProgress />;

  const run = async (action: () => Promise<unknown>) => {
    setError('');
    setNotice('');
    try {
      await action();
      await refresh();
      return true;
    } catch (err) {
      setError((err as Error).message);
      return false;
    }
  };

  const openInvite = () => {
    setInviteError('');
    setInviting(true);
  };

  const invite = async () => {
    setSending(true);
    setInviteError('');
    try {
      const res = await api.post<{ emailSent: boolean }>(wsPath(workspaceId, '/invitations'), {
        email,
        role: inviteRole,
        scopeAllLocations: inviteAll,
        locationIds: inviteLocations,
      });
      setError(
        res.emailSent
          ? ''
          : `Invitation created, but the email to ${email} didn't send. Use Send again under Pending invitations.`,
      );
      setNotice(res.emailSent ? `Invitation sent to ${email}.` : '');
      setInviting(false);
      setEmail('');
      setInviteLocations([]);
      await refresh();
    } catch (err) {
      // Such as an invitation already waiting for this person, which says what to do instead.
      setInviteError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  const onInvitation = async (id: string, action: () => Promise<unknown>) => {
    setBusyInvitation(id);
    try {
      await run(action);
    } finally {
      setBusyInvitation(null);
    }
  };

  // A new link goes out and the earlier one stops working, since only a hash of it is kept.
  const sendAgain = (invitation: Invitation) =>
    onInvitation(invitation.id, async () => {
      const res = await api.post<{ emailSent: boolean }>(
        wsPath(workspaceId, `/invitations/${invitation.id}/resend`),
      );
      if (res.emailSent) {
        setNotice(
          `Invitation sent to ${invitation.email} again. The earlier link no longer works.`,
        );
      } else {
        setError(
          `The email to ${invitation.email} didn't send, and the earlier link no longer works. Try Send again in a minute.`,
        );
      }
    });

  const saveEdit = async () => {
    if (!editing) return;
    const ok = await run(() =>
      api.patch(wsPath(workspaceId, `/members/${editing.id}`), {
        role: editing.role === 'owner' ? undefined : editing.role,
        scopeAllLocations: editing.scopeAllLocations,
        locationIds: editing.locationIds,
      }),
    );
    if (ok) {
      setEditing(null);
      await reload();
    }
  };

  const describeAccess = (member: Pick<Member, 'role' | 'scopeAllLocations' | 'locationIds'>) => {
    if (member.role !== 'member' || member.scopeAllLocations) return 'All locations';
    if (member.locationIds.length === 0) return 'No locations yet';
    return member.locationIds.map((id) => titles.get(id) ?? 'Unknown location').join(', ');
  };

  // Each member and each invitation still waiting takes one of the plan's places, as the API
  // counts them. Counted here from the lists on screen, so it moves as soon as they do.
  const waiting = (invitations ?? []).filter((invitation) => !invitation.declinedAt).length;
  const people = members.length + waiting;
  const allowed = limits?.users ?? null;
  const full = allowed !== null && people >= allowed;
  const planName = limits?.plan ? PLANS[limits.plan].name : null;
  const bigger = full ? smallestPlanFor(people + 1) : null;

  return (
    <Stack spacing={3}>
      {error && <Alert severity="error">{error}</Alert>}
      {isAdmin && full && planName && (
        <Alert
          severity="info"
          action={
            isOwner && bigger ? (
              <Button
                color="inherit"
                size="small"
                component={RouterLink}
                to="/settings?tab=billing"
                sx={{ whiteSpace: 'nowrap' }}
              >
                See plans
              </Button>
            ) : undefined
          }
        >
          {limits?.trial ? 'The free trial' : `The ${planName} plan`} includes{' '}
          {allowed === 1 ? 'one user' : `up to ${allowed} people`}, counting invitations still
          waiting.{' '}
          {bigger
            ? isOwner
              ? `Move to ${PLANS[bigger].name} to invite more.`
              : `Ask the workspace owner to move to ${PLANS[bigger].name} to invite more.`
            : `Write to ${SALES_EMAIL} about a Custom plan for a bigger team.`}
        </Alert>
      )}
      {notice && (
        <Alert severity="success">
          {notice}
          <OutboxLink label="See the invitation" />
        </Alert>
      )}

      <Box>
        <Stack direction="row" alignItems="center" sx={{ mb: 1.5 }}>
          <SectionTitle sx={{ flex: 1 }}>Team</SectionTitle>
          {isAdmin && allowed !== null && (
            <Typography variant="caption" color="text.secondary" sx={{ mr: 1.5 }}>
              {/* A team bigger than its plan, after a move to a smaller one, keeps everyone. */}
              {people > allowed
                ? `${people} people, ${allowed} on this plan`
                : `${people} of ${allowed} ${allowed === 1 ? 'user' : 'users'}`}
            </Typography>
          )}
          {isAdmin && (
            <Button size="small" variant="contained" onClick={openInvite} disabled={full}>
              Invite someone
            </Button>
          )}
        </Stack>
        <Stack spacing={1.5}>
          {members.map((member) => (
            <Card key={member.id}>
              <CardContent>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={2}
                  alignItems={{ sm: 'center' }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography variant="subtitle2" noWrap>
                        {member.name ?? member.email}
                        {member.isYou ? ' (you)' : ''}
                      </Typography>
                      <Chip size="small" label={member.role} sx={{ textTransform: 'capitalize' }} />
                    </Stack>
                    <Typography variant="caption" color="text.secondary" component="div">
                      {member.email}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" component="div">
                      {describeAccess(member)}
                    </Typography>
                  </Box>
                  {isAdmin && member.role !== 'owner' && (
                    <Button onClick={() => setEditing(member)}>Change access</Button>
                  )}
                  {/* Handing over ownership needs a real membership, which support access lacks. */}
                  {isOwner && !member.isYou && !workspace?.support && (
                    <Button onClick={() => setTransferTo(member)}>Make owner</Button>
                  )}
                  {isAdmin && member.role !== 'owner' && !member.isYou && (
                    <Button
                      color="error"
                      onClick={() =>
                        void run(() => api.delete(wsPath(workspaceId, `/members/${member.id}`)))
                      }
                    >
                      Remove
                    </Button>
                  )}
                </Stack>
              </CardContent>
            </Card>
          ))}
        </Stack>
      </Box>

      {isAdmin && !!invitations?.length && (
        <Box>
          <SectionTitle sx={{ mb: 1.5 }}>Invitations</SectionTitle>
          <Stack spacing={1.5}>
            {invitations.map((invitation) => (
              <Card key={invitation.id}>
                <CardContent>
                  <Stack direction="row" spacing={2} alignItems="center">
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="subtitle2" noWrap>
                        {invitation.email}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" component="div">
                        {invitation.role === 'admin' ? 'Admin' : 'Member'} ·{' '}
                        {describeAccess(invitation)}
                      </Typography>
                    </Box>
                    {/* Turned down from the link. Inviting them again replaces it. */}
                    {invitation.declinedAt ? (
                      <Chip
                        size="small"
                        label={`Declined ${timeAgo(invitation.declinedAt)}`}
                        title="They turned this invitation down. You can invite them again."
                      />
                    ) : (
                      <Button
                        disabled={busyInvitation === invitation.id}
                        onClick={() => void sendAgain(invitation)}
                      >
                        Send again
                      </Button>
                    )}
                    <Button
                      color="error"
                      disabled={busyInvitation === invitation.id}
                      onClick={() =>
                        void onInvitation(invitation.id, () =>
                          api.delete(wsPath(workspaceId, `/invitations/${invitation.id}`)),
                        )
                      }
                    >
                      {invitation.declinedAt ? 'Remove' : 'Revoke'}
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            ))}
          </Stack>
        </Box>
      )}

      {!isOwner && (
        <Box>
          <Button
            color="error"
            onClick={() =>
              void run(() => api.post(wsPath(workspaceId, '/leave'))).then(async (ok) => {
                if (ok) await reload();
              })
            }
          >
            Leave this workspace
          </Button>
        </Box>
      )}

      <Dialog open={inviting} onClose={() => setInviting(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Invite someone</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {inviteError && <Alert severity="error">{inviteError}</Alert>}
            <TextField
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              fullWidth
              autoFocus
            />
            <AccessFields
              role={inviteRole}
              setRole={setInviteRole}
              scopeAll={inviteAll}
              setScopeAll={setInviteAll}
              locationIds={inviteLocations}
              setLocationIds={setInviteLocations}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setInviting(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={
              sending ||
              !email.trim() ||
              (inviteRole === 'member' && !inviteAll && !inviteLocations.length)
            }
            onClick={() => void invite()}
          >
            Send invitation
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!editing} onClose={() => setEditing(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Change access for {editing?.name ?? editing?.email}</DialogTitle>
        <DialogContent>
          {editing && editing.role !== 'owner' && (
            <Box sx={{ mt: 1 }}>
              <AccessFields
                role={editing.role}
                setRole={(next) => setEditing({ ...editing, role: next })}
                scopeAll={editing.scopeAllLocations}
                setScopeAll={(next) => setEditing({ ...editing, scopeAllLocations: next })}
                locationIds={editing.locationIds}
                setLocationIds={(next) => setEditing({ ...editing, locationIds: next })}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditing(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={
              !!editing &&
              editing.role === 'member' &&
              !editing.scopeAllLocations &&
              !editing.locationIds.length
            }
            onClick={() => void saveEdit()}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!transferTo} onClose={() => setTransferTo(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Make {transferTo?.name ?? transferTo?.email} the owner?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Each workspace has one owner, so you&apos;ll become an admin ({session?.user.email}).
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTransferTo(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() =>
              void run(() =>
                api.post(wsPath(workspaceId, '/transfer-ownership'), { memberId: transferTo!.id }),
              ).then(async (ok) => {
                setTransferTo(null);
                if (ok) await reload();
              })
            }
          >
            Transfer ownership
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
