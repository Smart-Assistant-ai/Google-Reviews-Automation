import { APP_NAME } from '@replypilot/shared';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import LoginRoundedIcon from '@mui/icons-material/LoginRounded';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  Drawer,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminWorkspace } from '../../api/admin';
import { useAuth } from '../../auth/AuthContext';
import { AccountStatus, ago, ConnectionTag, day, Muted, PlanTag, Tag } from './bits';

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box>
      <Typography variant="overline" color="text.secondary">
        {title}
      </Typography>
      <Stack spacing={1.25} sx={{ mt: 0.5 }}>
        {children}
      </Stack>
    </Box>
  );
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Stack direction="row" justifyContent="space-between" spacing={2}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" component="div" sx={{ textAlign: 'right' }}>
        {value}
      </Typography>
    </Stack>
  );
}

// Everything about one workspace: its plan, members, Google accounts and Business Profiles.
export default function WorkspaceDrawer({
  id,
  onClose,
}: {
  id: string | null;
  onClose: () => void;
}) {
  const { data, error, isLoading } = useAdminWorkspace(id);
  const { session, openWorkspace } = useAuth();
  const navigate = useNavigate();
  const member = session?.workspaces.some((w) => w.id === id) ?? false;
  return (
    <Drawer
      anchor="right"
      open={id !== null}
      onClose={onClose}
      PaperProps={{ sx: { width: 520, maxWidth: '100%' } }}
    >
      <Stack direction="row" alignItems="center" sx={{ p: 2, pb: 1 }}>
        <Typography variant="h6" sx={{ flex: 1 }} noWrap>
          {data?.workspace.name ?? 'Workspace'}
        </Typography>
        <IconButton onClick={onClose} aria-label="Close">
          <CloseRoundedIcon />
        </IconButton>
      </Stack>
      <Divider />
      <Box sx={{ p: 2, overflowY: 'auto' }}>
        {isLoading && <CircularProgress />}
        {error && <Alert severity="error">{error.message}</Alert>}
        {data && (
          <Stack spacing={3}>
            {data.workspace.status === 'active' && (
              <Stack spacing={1} alignItems="flex-start">
                <Button
                  variant="contained"
                  startIcon={<LoginRoundedIcon />}
                  onClick={() => {
                    openWorkspace({ id: data.workspace.id, name: data.workspace.name });
                    navigate('/inbox');
                  }}
                >
                  Open workspace
                </Button>
                <Muted>
                  {member
                    ? 'You are a member here, so it opens with your own role.'
                    : `Opens with the owner's access. Replies you post go live on their Google profile. They see your changes as ${APP_NAME} support, or by your name if you were a member here before.`}
                </Muted>
              </Stack>
            )}
            <Block title="Workspace">
              <Fact
                label="Status"
                value={
                  data.workspace.status === 'active' ? (
                    'Active'
                  ) : (
                    <AccountStatus status={data.workspace.status} />
                  )
                }
              />
              <Fact label="Created" value={day(data.workspace.createdAt)} />
              <Fact label="Plan" value={<PlanTag plan={data.workspace.plan} />} />
              {data.workspace.plan.currentPeriodEnd && (
                <Fact label="Paid until" value={day(data.workspace.plan.currentPeriodEnd)} />
              )}
              {data.stripeCustomerId && (
                <Fact label="Stripe customer" value={data.stripeCustomerId} />
              )}
              <Fact label="Reviews" value={data.workspace.reviewCount} />
              <Fact label="Replies posted" value={data.workspace.postedReplyCount} />
              <Fact label="Last sync" value={ago(data.workspace.lastSyncedAt)} />
            </Block>

            <Block title={`Members (${data.members.length})`}>
              {data.members.map((m) => (
                <Stack key={m.userId} direction="row" justifyContent="space-between" spacing={2}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" noWrap>
                      {m.email}
                    </Typography>
                    <Muted>
                      {m.name ? `${m.name} · ` : ''}joined {day(m.joinedAt)} · last login{' '}
                      {ago(m.lastLoginAt)}
                    </Muted>
                  </Box>
                  <Box sx={{ flexShrink: 0 }}>
                    <Tag label={m.role} color={m.role === 'owner' ? 'primary' : 'default'} />
                    {!m.allLocations && <Muted>some profiles</Muted>}
                  </Box>
                </Stack>
              ))}
            </Block>

            <Block title={`Google accounts (${data.connections.length})`}>
              {data.connections.length === 0 && <Muted>None connected.</Muted>}
              {data.connections.map((c) => (
                <Box key={c.id}>
                  <Stack direction="row" justifyContent="space-between" spacing={2}>
                    <Typography variant="body2" noWrap>
                      {c.googleEmail ?? 'Unknown account'}
                    </Typography>
                    <ConnectionTag status={c.status} sample={c.sample} />
                  </Stack>
                  <Muted>
                    {c.activeLocationCount} of {c.locationCount} profiles active · connected{' '}
                    {day(c.createdAt)}
                    {c.connectedBy ? ` by ${c.connectedBy}` : ''}
                  </Muted>
                  {c.apiError && <Muted>{c.apiError}</Muted>}
                </Box>
              ))}
            </Block>

            <Block title={`Business Profiles (${data.locations.length})`}>
              {data.locations.length === 0 && <Muted>None found on Google yet.</Muted>}
              {data.locations.map((l) => (
                <Box key={l.id}>
                  <Stack direction="row" justifyContent="space-between" spacing={2}>
                    <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                      {l.title}
                    </Typography>
                    <Tag
                      label={
                        l.status === 'access_lost'
                          ? 'Access lost'
                          : l.status === 'active'
                            ? 'Active'
                            : 'Not chosen'
                      }
                      color={
                        l.status === 'access_lost'
                          ? 'warning'
                          : l.status === 'active'
                            ? 'success'
                            : 'default'
                      }
                    />
                  </Stack>
                  <Muted>
                    {l.address ? `${l.address} · ` : ''}
                    {l.reviewCount} reviews
                    {l.averageRating !== null ? ` · ${l.averageRating}★` : ''} · {l.awaitingReply}{' '}
                    awaiting a reply · synced {ago(l.lastSyncedAt)}
                  </Muted>
                  {l.lastSyncError && <Muted>Last error: {l.lastSyncError}</Muted>}
                </Box>
              ))}
            </Block>
          </Stack>
        )}
      </Box>
    </Drawer>
  );
}
