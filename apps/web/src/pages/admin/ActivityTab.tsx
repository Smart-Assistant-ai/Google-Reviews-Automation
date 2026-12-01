import type { AdminActivity } from '@replypilot/shared';
import { useAdminActivity } from '../../api/admin';
import AdminTable, { type Column } from './AdminTable';
import { ago, Clamp, day, Muted, time, WorkspaceLink } from './bits';

// The audit details as short "key: value" pairs, so the table stays one line per entry.
const describe = (meta: Record<string, unknown>) =>
  Object.entries(meta)
    .map(
      ([key, value]) =>
        `${key}: ${typeof value === 'object' ? JSON.stringify(value) : String(value)}`,
    )
    .join(' · ') || null;

// The newest audit entries across every workspace, including super admin changes.
export default function ActivityTab({
  onOpenWorkspace,
}: {
  onOpenWorkspace: (id: string) => void;
}) {
  const { data, error, isLoading } = useAdminActivity();
  const columns: Column<AdminActivity>[] = [
    {
      key: 'when',
      label: 'When',
      nowrap: true,
      sort: (a) => time(a.createdAt),
      render: (a) => (
        <>
          {ago(a.createdAt)}
          <Muted>{day(a.createdAt)}</Muted>
        </>
      ),
    },
    {
      key: 'action',
      label: 'What',
      sort: (a) => a.action,
      render: (a) => <strong>{a.action}</strong>,
    },
    {
      key: 'who',
      label: 'Who',
      nowrap: true,
      sort: (a) => a.actor,
      // No person: a background job, or a change made with a script on the server.
      render: (a) => a.actor ?? <Muted>System</Muted>,
    },
    {
      key: 'workspace',
      label: 'Workspace',
      sort: (a) => a.workspace?.name.toLowerCase() ?? null,
      render: (a) =>
        a.workspace ? (
          <WorkspaceLink workspace={a.workspace} onOpen={onOpenWorkspace} />
        ) : (
          <Muted>—</Muted>
        ),
    },
    {
      key: 'details',
      label: 'Details',
      minWidth: 260,
      render: (a) => <Clamp text={describe(a.meta)} />,
    },
  ];
  return (
    <AdminTable
      rows={data?.rows}
      total={data?.total}
      columns={columns}
      rowKey={(a) => a.id}
      searchText={(a) =>
        [a.action, a.actor, a.workspace?.name, a.targetType, describe(a.meta)].join(' ')
      }
      loading={isLoading}
      error={error}
      empty="Nothing has happened yet."
    />
  );
}
