import type { AdminUser } from '@replypilot/shared';
import { useAdminUsers } from '../../api/admin';
import AdminTable, { type Column } from './AdminTable';
import { AccountStatus, ago, day, Muted, Tag, time, WorkspaceLink } from './bits';

export default function UsersTab({ onOpenWorkspace }: { onOpenWorkspace: (id: string) => void }) {
  const { data, error, isLoading } = useAdminUsers();
  const columns: Column<AdminUser>[] = [
    {
      key: 'email',
      label: 'User',
      minWidth: 220,
      nowrap: true,
      sort: (u) => u.email,
      render: (u) => (
        <>
          {u.email} {u.superAdmin && <Tag label="Super admin" color="secondary" />}
          <AccountStatus status={u.status} />
          {u.name && <Muted>{u.name}</Muted>}
        </>
      ),
    },
    {
      key: 'signIn',
      label: 'Signs in with',
      render: (u) =>
        u.signIn.length
          ? u.signIn.map((p) => <Tag key={p} label={p === 'google' ? 'Google' : 'Password'} />)
          : '—',
    },
    {
      key: 'verified',
      label: 'Email confirmed',
      sort: (u) => (u.emailVerified ? 1 : 0),
      render: (u) => (u.emailVerified ? 'Yes' : <Muted>No</Muted>),
    },
    {
      key: 'workspaces',
      label: 'Workspaces',
      minWidth: 200,
      sort: (u) => u.workspaces.length,
      render: (u) =>
        u.workspaces.length ? (
          u.workspaces.map((w) => (
            <div key={w.id}>
              <WorkspaceLink workspace={w} onOpen={onOpenWorkspace} /> <Muted>{w.role}</Muted>
            </div>
          ))
        ) : (
          <Muted>None</Muted>
        ),
    },
    {
      key: 'joined',
      label: 'Joined',
      nowrap: true,
      sort: (u) => time(u.createdAt),
      render: (u) => day(u.createdAt),
    },
    {
      key: 'login',
      label: 'Last login',
      nowrap: true,
      sort: (u) => time(u.lastLoginAt),
      render: (u) => ago(u.lastLoginAt),
    },
    {
      key: 'seen',
      label: 'Last active',
      nowrap: true,
      sort: (u) => time(u.lastSeenAt),
      render: (u) => ago(u.lastSeenAt),
    },
  ];
  return (
    <AdminTable
      rows={data?.rows}
      total={data?.total}
      columns={columns}
      rowKey={(u) => u.id}
      searchText={(u) => [u.email, u.name, u.status, ...u.workspaces.map((w) => w.name)].join(' ')}
      loading={isLoading}
      error={error}
      empty="No users yet."
    />
  );
}
