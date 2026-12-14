import { APP_NAME } from '@replypilot/shared';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import { Chip, IconButton, Tooltip } from '@mui/material';
import { useIsFetching, useQueryClient } from '@tanstack/react-query';
import { useState, type ComponentType } from 'react';
import { useSearchParams } from 'react-router-dom';
import Page, { PageTabs } from '../../components/Page';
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

// The hidden super admin page: everything ReplyPilot holds, across every workspace. It sits in the
// normal app layout, like Settings. The route only renders for super admins (see App.tsx), and the
// API refuses everyone else regardless.
export default function AdminPage() {
  const queryClient = useQueryClient();
  const loading = useIsFetching({ queryKey: ['admin'] }) > 0;
  // The tab and the open workspace live in the URL, so a refresh keeps them and they can be shared.
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.key === params.get('tab')) ?? TABS[0]!;
  const [workspaceId, setWorkspaceId] = useState<string | null>(params.get('workspace'));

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
    <Page
      title="Admin"
      subtitle={`Every workspace, person and Business Profile on this server. Only ${APP_NAME} staff can see this page.`}
      actions={
        <>
          <Chip size="small" color="secondary" variant="outlined" label="Staff only" />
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
        </>
      }
    >
      <PageTabs tabs={TABS} value={tab.key} onChange={(key) => update({ tab: key })} />
      <tab.Component onOpenWorkspace={openWorkspace} />
      <WorkspaceDrawer
        id={workspaceId}
        onClose={() => {
          setWorkspaceId(null);
          update({ workspace: null });
        }}
      />
    </Page>
  );
}
