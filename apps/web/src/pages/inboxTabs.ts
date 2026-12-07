import type { ReviewStatus, ReviewTab } from '@replypilot/shared';

// The tab a review is listed under, by the same rule as the server's lists: replies on their way
// to Google or on it are Posted, old reviews nobody answered are Backlog, the rest wait in To reply.
export function tabOf(status: ReviewStatus): Exclude<ReviewTab, 'all'> {
  if (status === 'posting' || status === 'pending' || status === 'live') return 'posted';
  if (status === 'backlog') return 'backlog';
  return 'todo';
}
