import type { AdminReview } from '@replypilot/shared';
import { useAdminReviews } from '../../api/admin';
import Stars from '../../components/Stars';
import AdminTable, { type Column } from './AdminTable';
import { ago, Clamp, Muted, Tag, time, WorkspaceLink } from './bits';

type ReplyState = NonNullable<AdminReview['reply']>['state'];

const STATE: Record<
  ReplyState,
  { label: string; color: 'default' | 'primary' | 'success' | 'warning' | 'error' }
> = {
  drafting: { label: 'Drafting', color: 'default' },
  draft: { label: 'Draft ready', color: 'primary' },
  posting: { label: 'Posting', color: 'default' },
  pending_google: { label: 'Google reviewing', color: 'warning' },
  live: { label: 'Live', color: 'success' },
  rejected: { label: 'Rejected', color: 'error' },
  failed: { label: 'Failed', color: 'error' },
};

const SOURCE = { ai: 'AI', human: 'Person', google: 'Already on Google' } as const;

// The newest reviews across every workspace, with what happened to each reply.
export default function ReviewsTab({ onOpenWorkspace }: { onOpenWorkspace: (id: string) => void }) {
  const { data, error, isLoading } = useAdminReviews();
  const columns: Column<AdminReview>[] = [
    {
      key: 'date',
      label: 'Posted',
      nowrap: true,
      sort: (r) => time(r.createTime),
      render: (r) => ago(r.createTime),
    },
    {
      key: 'stars',
      label: 'Stars',
      sort: (r) => r.starRating,
      render: (r) => <Stars value={r.starRating} size={14} />,
    },
    {
      key: 'review',
      label: 'Review',
      minWidth: 280,
      render: (r) => (
        <>
          <Clamp text={r.comment} />
          <Muted>{r.reviewerName ?? 'Anonymous'}</Muted>
        </>
      ),
    },
    {
      key: 'where',
      label: 'Profile',
      sort: (r) => r.location.title.toLowerCase(),
      render: (r) => (
        <>
          {r.location.title}
          <div>
            <WorkspaceLink workspace={r.workspace} onOpen={onOpenWorkspace} />
          </div>
        </>
      ),
    },
    {
      key: 'status',
      label: 'Reply',
      sort: (r) => r.reply?.state ?? null,
      render: (r) =>
        r.reply ? (
          <>
            <Tag label={STATE[r.reply.state].label} color={STATE[r.reply.state].color} />
            <Muted>
              {SOURCE[r.reply.source]}
              {r.reply.postedAt ? ` · ${ago(r.reply.postedAt)}` : ''}
            </Muted>
          </>
        ) : (
          <Muted>No reply</Muted>
        ),
    },
    {
      key: 'text',
      label: 'Reply text',
      minWidth: 260,
      render: (r) => <Clamp text={r.reply?.text || null} />,
    },
  ];
  return (
    <AdminTable
      rows={data?.rows}
      total={data?.total}
      columns={columns}
      rowKey={(r) => r.id}
      searchText={(r) =>
        [
          r.comment,
          r.reviewerName,
          r.location.title,
          r.workspace.name,
          r.reply?.text,
          r.reply?.state,
        ].join(' ')
      }
      loading={isLoading}
      error={error}
      empty="No reviews yet."
    />
  );
}
