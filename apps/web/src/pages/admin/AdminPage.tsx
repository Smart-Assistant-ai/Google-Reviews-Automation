import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import {
  Box,
  Button,
  Chip,
  IconButton,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ComponentType } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import Logo from '../../components/Logo';
import ActivityTab from './ActivityTab';
import GoogleTab from './GoogleTab';
import OverviewTab from './OverviewTab';
import ProfilesTab from './ProfilesTab';
import ReviewsTab from './ReviewsTab';
import UsersTab from './UsersTab';
import WorkspaceDrawer from './WorkspaceDrawer';
import WorkspacesTab from './WorkspacesTab';

type TabProps = { onOpenWorkspace: (id: string) => void };

const TABS: { key: string; label: string; Component: ComponentType<TabProps> }[] = [
  { key: 'overview', label: 'Overview', Component: OverviewTab },
  { key: 'workspaces', label: 'Workspaces', Component: WorkspacesTab },
  { key: 'users', label: 'Users', Component: UsersTab },
  { key: 'profiles', label: 'Business Profiles', Component: ProfilesTab },
  { key: 'google', label: 'Google accounts', Component: GoogleTab },
  { key: 'reviews', label: 'Reviews', Component: ReviewsTab },
  { key: 'activity', label: 'Activity', Component: ActivityTab },
];

// The hidden super admin page: everything ReplyPilot holds, across every workspace, read-only.
// It sits outside the normal app shell so it works without a workspace of your own. The route
// only renders for super admins (see App.tsx), and the API refuses everyone else regardless.
export default function AdminPage() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const loading = useIsFetching({ queryKey: ['admin'] }) > 0;
  // The tab and the open workspace live in the URL, so a refresh keeps them and they can be shared.
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.key === params.get('tab')) ?? TABS[0]!;
  const [workspaceId, setWorkspaceId] = useState<string | null>(params.get('workspace'));

  useEffect(() => {
    document.title = `Admin · ${tab.label} · ReplyPilot`;
    return () => {
      document.title = 'ReplyPilot';
    };
  }, [tab.label]);

  const update = (next: { tab?: string; workspace?: string | null }) => {
    const merged = new URLSearchParams(params);
    if (next.tab) merged.set('tab', next.tab);
    if (next.workspace) merged.set('workspace', next.workspace);
    if (next.workspace === null) merged.delete('workspace');
    setParams(merged, { replace: true });
  };
  const openWorkspace = (id: string) => {
    setWorkspaceId(id);
    update({ workspace: id });
  };

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default' }}>
      <Stack
        direction="row"
        alignItems="center"
        spacing={2}
        sx={{
          px: { xs: 2, md: 4 },
          py: 1.5,
          borderBottom: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Logo size={24} />
        <Chip size="small" color="secondary" label="Super admin" />
        <Box sx={{ flex: 1 }} />
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ display: { xs: 'none', sm: 'block' } }}
        >
          {session?.user.email}
        </Typography>
        <Tooltip title="Reload every tab">
          <span>
            <IconButton
              onClick={() => void queryClient.invalidateQueries({ queryKey: ['admin'] })}
              disabled={loading}
              aria-label="Reload"
            >
              <RefreshRoundedIcon />
            </IconButton>
          </span>
        </Tooltip>
        <Button component={RouterLink} to="/inbox" startIcon={<ArrowBackRoundedIcon />}>
          Back to app
        </Button>
      </Stack>
      <Box sx={{ px: { xs: 2, md: 4 }, pb: 6 }}>
        <Tabs
          value={tab.key}
          onChange={(_, key: string) => update({ tab: key })}
          variant="scrollable"
          sx={{ my: 2, borderBottom: 1, borderColor: 'divider' }}
        >
          {TABS.map((t) => (
            <Tab key={t.key} value={t.key} label={t.label} />
          ))}
        </Tabs>
        <tab.Component onOpenWorkspace={openWorkspace} />
      </Box>
      <WorkspaceDrawer
        id={workspaceId}
        onClose={() => {
          setWorkspaceId(null);
          update({ workspace: null });
        }}
      />
    </Box>
  );
}
