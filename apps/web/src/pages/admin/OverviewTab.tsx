import { APP_NAME } from '@replypilot/shared';
import type { AdminAttention, AdminOverview } from '@replypilot/shared';
import {
  Alert,
  Box,
  Card,
  CardContent,
  CircularProgress,
  Grid,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';
import { useAdminOverview } from '../../api/admin';
import Kpi from '../../components/Kpi';
import { SectionTitle } from '../../components/Page';
import { ago, Muted, planLabel, Tag, WorkspaceLink } from './bits';

const KIND: Record<AdminAttention['kind'], { label: string; color: 'warning' | 'error' }> = {
  reconnect: { label: 'Reconnect', color: 'warning' },
  access_lost: { label: 'Access lost', color: 'warning' },
  sync_error: { label: 'Sync error', color: 'error' },
  google_api: { label: 'Google API', color: 'error' },
  job_error: { label: 'Job failed', color: 'error' },
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card variant="outlined" sx={{ height: '100%' }}>
      <CardContent>
        <SectionTitle sx={{ mb: 1.5 }}>{title}</SectionTitle>
        {children}
      </CardContent>
    </Card>
  );
}

function Tiles({ data }: { data: AdminOverview }) {
  const { users, workspaces, connections, locations, reviews, replies } = data;
  const tiles = [
    {
      label: 'Users',
      value: users.total,
      hint: `+${users.new7d} this week · ${users.active7d} active this week`,
    },
    { label: 'Workspaces', value: workspaces.total, hint: `+${workspaces.new7d} this week` },
    {
      label: 'Google accounts',
      value: connections.total,
      hint: `${connections.needsReconnect} need reconnecting · ${connections.sample} sample`,
    },
    {
      label: 'Active Business Profiles',
      value: locations.active,
      hint: `${locations.accessLost} lost access · ${locations.available} not chosen`,
    },
    {
      label: 'Reviews',
      value: reviews.total,
      hint: `${reviews.last7d} in 7 days · ${reviews.last30d} in 30 days`,
    },
    {
      label: 'Average rating',
      value: reviews.averageRating,
      suffix: '★',
      hint: 'Across every review',
    },
    {
      label: 'Awaiting a reply',
      value: reviews.awaitingReply,
      hint: 'Reviews with no posted reply',
    },
    {
      label: 'Replies posted',
      value: replies.posted,
      hint: `${replies.postedThroughApp} posted through ${APP_NAME}`,
    },
    {
      label: 'AI drafts written',
      value: replies.aiDrafted,
      hint: `${replies.drafts} waiting · ${replies.rejected} rejected · ${replies.failed} failed`,
    },
  ];
  return (
    <Grid container spacing={2}>
      {tiles.map((tile) => (
        <Grid item xs={12} sm={6} md={4} lg={4} key={tile.label}>
          <Kpi {...tile} />
        </Grid>
      ))}
    </Grid>
  );
}

function Attention({
  items,
  onOpenWorkspace,
}: {
  items: AdminAttention[];
  onOpenWorkspace: (id: string) => void;
}) {
  if (items.length === 0) {
    return <Alert severity="success">Nothing needs attention right now.</Alert>;
  }
  return (
    <Stack spacing={1.5}>
      {items.map((item, index) => (
        <Stack key={index} direction="row" spacing={1.5} alignItems="flex-start">
          <Box sx={{ minWidth: 110 }}>
            <Tag label={KIND[item.kind].label} color={KIND[item.kind].color} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {item.title}
            </Typography>
            {item.detail && <Muted>{item.detail}</Muted>}
            <Muted>
              {item.workspace && (
                <>
                  <WorkspaceLink workspace={item.workspace} onOpen={onOpenWorkspace} />
                  {' · '}
                </>
              )}
              {ago(item.since)}
            </Muted>
          </Box>
        </Stack>
      ))}
    </Stack>
  );
}

function Jobs({ jobs }: { jobs: AdminOverview['jobs'] }) {
  if (jobs.length === 0) return <Muted>No background job has run on this server yet.</Muted>;
  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Job</TableCell>
          <TableCell>Last finished</TableCell>
          <TableCell>Result</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {jobs.map((job) => {
          const running =
            job.lastStartedAt !== null &&
            (job.lastFinishedAt === null || job.lastStartedAt > job.lastFinishedAt);
          return (
            <TableRow key={job.name}>
              <TableCell>{job.name}</TableCell>
              <TableCell>{running ? 'Running now' : ago(job.lastFinishedAt)}</TableCell>
              <TableCell>
                {job.lastError ? (
                  <>
                    <Tag label="Failed" color="error" />
                    <Muted>{job.lastError}</Muted>
                  </>
                ) : (
                  <Tag label="OK" color="success" />
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

function Settings({ data }: { data: AdminOverview }) {
  const { settings, workspaces } = data;
  const rows: [string, string][] = [
    ['Environment', settings.environment],
    ['Google data', settings.googleData],
    ['Posting to Google', settings.postingToGoogle ? 'on' : 'off'],
    ['Sign in with Google', settings.googleSignIn],
    ['Sign-up', settings.signupMode],
    ['Email', settings.email],
    ['Billing', settings.billing],
    ['AI drafting', settings.aiDrafting],
  ];
  const plans = Object.entries(workspaces.plans)
    .filter(([, count]) => count > 0)
    .map(([state, count]) => `${planLabel(state as keyof typeof workspaces.plans)}: ${count}`);
  return (
    <Stack spacing={0.75}>
      {rows.map(([label, value]) => (
        <Stack key={label} direction="row" justifyContent="space-between" spacing={2}>
          <Typography variant="body2" color="text.secondary">
            {label}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 600, textAlign: 'right' }}>
            {value}
          </Typography>
        </Stack>
      ))}
      <Stack direction="row" justifyContent="space-between" spacing={2}>
        <Typography variant="body2" color="text.secondary">
          Workspace plans
        </Typography>
        <Typography variant="body2" sx={{ fontWeight: 600, textAlign: 'right' }}>
          {plans.join(' · ') || '—'}
        </Typography>
      </Stack>
    </Stack>
  );
}

export default function OverviewTab({
  onOpenWorkspace,
}: {
  onOpenWorkspace: (id: string) => void;
}) {
  const { data, error, isLoading } = useAdminOverview();
  if (isLoading) return <CircularProgress />;
  if (error || !data) return <Alert severity="error">{error?.message ?? 'Could not load'}</Alert>;
  return (
    // A Box, not a Stack: a Stack zeroes its children's margins, which would undo the grids'
    // negative margins and push the cards out of line with the rest of the page.
    <Box>
      <Tiles data={data} />
      <Grid container spacing={2} sx={{ mt: 1 }}>
        <Grid item xs={12} lg={7}>
          <Section title={`Needs attention (${data.attention.length})`}>
            <Attention items={data.attention} onOpenWorkspace={onOpenWorkspace} />
          </Section>
        </Grid>
        <Grid item xs={12} lg={5}>
          <Stack spacing={2}>
            <Section title="This server">
              <Settings data={data} />
            </Section>
            <Section title="Background jobs">
              <Jobs jobs={data.jobs} />
            </Section>
          </Stack>
        </Grid>
      </Grid>
    </Box>
  );
}
