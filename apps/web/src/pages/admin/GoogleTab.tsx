import type { AdminConnection } from '@replypilot/shared';
import { useAdminConnections } from '../../api/admin';
import AdminTable, { type Column } from './AdminTable';
import { Clamp, ConnectionTag, day, Muted, time, WorkspaceLink } from './bits';

// Every Google account connected to any workspace, and whether Google still accepts it.
export default function GoogleTab({ onOpenWorkspace }: { onOpenWorkspace: (id: string) => void }) {
  const { data, error, isLoading } = useAdminConnections();
  const columns: Column<AdminConnection>[] = [
    {
      key: 'email',
      label: 'Google account',
      minWidth: 220,
      nowrap: true,
      sort: (c) => c.googleEmail,
      render: (c) => c.googleEmail ?? <Muted>Unknown</Muted>,
    },
    {
      key: 'workspace',
      label: 'Workspace',
      sort: (c) => c.workspace.name.toLowerCase(),
      render: (c) => <WorkspaceLink workspace={c.workspace} onOpen={onOpenWorkspace} />,
    },
    {
      key: 'status',
      label: 'Status',
      sort: (c) => (c.sample ? 'sample' : c.status),
      render: (c) => <ConnectionTag status={c.status} sample={c.sample} />,
    },
    {
      key: 'profiles',
      label: 'Profiles',
      align: 'right',
      sort: (c) => c.activeLocationCount,
      render: (c) => (
        <>
          {c.activeLocationCount} active
          <Muted>of {c.locationCount} found</Muted>
        </>
      ),
    },
    {
      key: 'error',
      label: 'Google API problem',
      minWidth: 220,
      render: (c) => <Clamp text={c.apiError} />,
    },
    {
      key: 'by',
      label: 'Connected by',
      nowrap: true,
      sort: (c) => c.connectedBy,
      render: (c) => c.connectedBy ?? '—',
    },
    {
      key: 'created',
      label: 'Connected',
      nowrap: true,
      sort: (c) => time(c.createdAt),
      render: (c) => day(c.createdAt),
    },
  ];
  return (
    <AdminTable
      rows={data?.rows}
      total={data?.total}
      columns={columns}
      rowKey={(c) => c.id}
      searchText={(c) =>
        [c.googleEmail, c.workspace.name, c.connectedBy, c.sample ? 'sample' : c.status].join(' ')
      }
      loading={isLoading}
      error={error}
      empty="No Google accounts connected yet."
    />
  );
}
