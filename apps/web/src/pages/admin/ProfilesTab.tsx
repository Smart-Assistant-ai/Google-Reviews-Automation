import type { AdminLocation } from '@replypilot/shared';
import { useAdminLocations } from '../../api/admin';
import AdminTable, { type Column } from './AdminTable';
import { ago, Clamp, ConnectionTag, Muted, Tag, time, WorkspaceLink } from './bits';

const STATUS = {
  active: { label: 'Active', color: 'success' },
  available: { label: 'Not chosen', color: 'default' },
  access_lost: { label: 'Access lost', color: 'warning' },
} as const;

// Every Business Profile any workspace has found on Google, chosen or not.
export default function ProfilesTab({
  onOpenWorkspace,
}: {
  onOpenWorkspace: (id: string) => void;
}) {
  const { data, error, isLoading } = useAdminLocations();
  const columns: Column<AdminLocation>[] = [
    {
      key: 'title',
      label: 'Business Profile',
      minWidth: 200,
      maxWidth: 280,
      sort: (l) => l.title.toLowerCase(),
      render: (l) => (
        <>
          <strong>{l.title}</strong>
          {l.address && <Muted>{l.address}</Muted>}
        </>
      ),
    },
    {
      key: 'workspace',
      label: 'Workspace',
      sort: (l) => l.workspace.name.toLowerCase(),
      render: (l) => <WorkspaceLink workspace={l.workspace} onOpen={onOpenWorkspace} />,
    },
    {
      key: 'status',
      label: 'Status',
      sort: (l) => l.status,
      render: (l) => <Tag label={STATUS[l.status].label} color={STATUS[l.status].color} />,
    },
    {
      key: 'google',
      label: 'Google account',
      sort: (l) => l.googleEmail,
      render: (l) => (
        <>
          {l.googleEmail ?? '—'}
          <div>
            <ConnectionTag status={l.connectionStatus} sample={l.sample} />
          </div>
        </>
      ),
    },
    {
      key: 'reviews',
      label: 'Reviews',
      align: 'right',
      sort: (l) => l.reviewCount,
      render: (l) => l.reviewCount,
    },
    {
      key: 'rating',
      label: 'Avg ★',
      align: 'right',
      sort: (l) => l.averageRating,
      render: (l) => l.averageRating ?? '—',
    },
    {
      key: 'awaiting',
      label: 'Awaiting reply',
      align: 'right',
      sort: (l) => l.awaitingReply,
      render: (l) => l.awaitingReply,
    },
    {
      key: 'synced',
      label: 'Last synced',
      nowrap: true,
      sort: (l) => time(l.lastSyncedAt),
      render: (l) => ago(l.lastSyncedAt),
    },
    {
      key: 'error',
      label: 'Last sync error',
      minWidth: 200,
      render: (l) => <Clamp text={l.lastSyncError} />,
    },
  ];
  return (
    <AdminTable
      rows={data?.rows}
      total={data?.total}
      columns={columns}
      rowKey={(l) => l.id}
      searchText={(l) =>
        [l.title, l.address, l.workspace.name, l.googleEmail, STATUS[l.status].label].join(' ')
      }
      loading={isLoading}
      error={error}
      empty="No Business Profiles yet."
    />
  );
}
