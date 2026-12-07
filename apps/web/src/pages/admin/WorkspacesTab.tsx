import type { AdminWorkspace } from '@replypilot/shared';
import { useAdminWorkspaces } from '../../api/admin';
import AdminTable, { type Column } from './AdminTable';
import { AccountStatus, ago, day, Muted, PlanTag, Tag, time } from './bits';

const columns: Column<AdminWorkspace>[] = [
  {
    key: 'name',
    label: 'Workspace',
    minWidth: 180,
    maxWidth: 260,
    sort: (w) => w.name.toLowerCase(),
    render: (w) => (
      <>
        <strong>{w.name}</strong> <AccountStatus status={w.status} />
      </>
    ),
  },
  {
    key: 'owner',
    label: 'Owner',
    nowrap: true,
    sort: (w) => w.owner?.email ?? null,
    render: (w) =>
      w.owner ? (
        <>
          {w.owner.email}
          {w.owner.name && <Muted>{w.owner.name}</Muted>}
        </>
      ) : (
        <Muted>No owner</Muted>
      ),
  },
  {
    key: 'members',
    label: 'Members',
    align: 'right',
    sort: (w) => w.memberCount,
    render: (w) => w.memberCount,
  },
  {
    key: 'plan',
    label: 'Plan',
    minWidth: 130,
    sort: (w) => w.plan.state,
    // A deleted workspace has no plan left, whatever its old trial date says.
    render: (w) => (w.status === 'deleted' ? <Muted>—</Muted> : <PlanTag plan={w.plan} />),
  },
  {
    key: 'google',
    label: 'Google accounts',
    align: 'right',
    sort: (w) => w.connectionCount,
    render: (w) => (
      <>
        {w.connectionCount}
        {w.reconnectNeeded > 0 && (
          <div>
            <Tag label={`${w.reconnectNeeded} to reconnect`} color="warning" />
          </div>
        )}
      </>
    ),
  },
  {
    key: 'profiles',
    label: 'Active profiles',
    align: 'right',
    sort: (w) => w.activeLocationCount,
    render: (w) => w.activeLocationCount,
  },
  {
    key: 'reviews',
    label: 'Reviews',
    align: 'right',
    sort: (w) => w.reviewCount,
    render: (w) => w.reviewCount,
  },
  {
    key: 'posted',
    label: 'Replies posted',
    align: 'right',
    sort: (w) => w.postedReplyCount,
    render: (w) => w.postedReplyCount,
  },
  {
    key: 'synced',
    label: 'Last sync',
    nowrap: true,
    sort: (w) => time(w.lastSyncedAt),
    render: (w) => ago(w.lastSyncedAt),
  },
  {
    key: 'created',
    label: 'Created',
    nowrap: true,
    sort: (w) => time(w.createdAt),
    render: (w) => day(w.createdAt),
  },
];

export default function WorkspacesTab({
  onOpenWorkspace,
}: {
  onOpenWorkspace: (id: string) => void;
}) {
  const { data, error, isLoading } = useAdminWorkspaces();
  return (
    <AdminTable
      rows={data?.rows}
      total={data?.total}
      columns={columns}
      rowKey={(w) => w.id}
      searchText={(w) => [w.name, w.owner?.email, w.owner?.name, w.plan.state, w.status].join(' ')}
      onRowClick={(w) => onOpenWorkspace(w.id)}
      loading={isLoading}
      error={error}
      empty="No workspaces yet."
    />
  );
}
