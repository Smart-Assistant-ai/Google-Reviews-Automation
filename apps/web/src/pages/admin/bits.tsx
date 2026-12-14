import {
  PLANS,
  type AdminAccountStatus,
  type AdminPlan,
  type BillingState,
} from '@replypilot/shared';
import { Chip, Link, Typography, type ChipProps } from '@mui/material';
import type { ReactNode } from 'react';
import { timeAgo } from '../../components/format';

// Small pieces the admin tabs share.

export const ago = (iso: string | null) => (iso ? timeAgo(iso) : '—');
export const day = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';
// Sorting by a date compares its time, and a missing one sorts last.
export const time = (iso: string | null) => (iso ? Date.parse(iso) : null);

export function Muted({ children }: { children: ReactNode }) {
  return (
    <Typography variant="caption" color="text.secondary" component="div">
      {children}
    </Typography>
  );
}

// Text that could be long, cut to a few lines. The whole text shows on hover.
export function Clamp({ text, lines = 2 }: { text: string | null; lines?: number }) {
  if (!text) return <Muted>—</Muted>;
  return (
    <Typography
      variant="body2"
      title={text}
      sx={{
        display: '-webkit-box',
        WebkitLineClamp: lines,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
        maxWidth: 420,
      }}
    >
      {text}
    </Typography>
  );
}

export function Tag({ label, color = 'default' }: { label: string; color?: ChipProps['color'] }) {
  return (
    <Chip
      size="small"
      label={label}
      color={color}
      variant={color === 'default' ? 'outlined' : 'filled'}
      sx={{ mr: 0.5, mb: 0.25 }}
    />
  );
}

export function AccountStatus({ status }: { status: AdminAccountStatus }) {
  if (status === 'active') return null;
  return <Tag label={status === 'deleted' ? 'Deleted' : 'Suspended'} color="error" />;
}

const PLAN: Record<BillingState, { label: string; color: ChipProps['color'] }> = {
  free: { label: 'Free (billing off)', color: 'default' },
  trial: { label: 'Trial', color: 'info' },
  active: { label: 'Paying', color: 'success' },
  past_due: { label: 'Past due', color: 'warning' },
  lapsed: { label: 'Lapsed', color: 'error' },
  staff: { label: 'Staff', color: 'secondary' },
};

export const planLabel = (state: BillingState) => PLAN[state].label;

export function PlanTag({ plan }: { plan: AdminPlan }) {
  const { label, color } = PLAN[plan.state];
  const tier = plan.tier ? `${PLANS[plan.tier].name} ` : '';
  const extra =
    plan.state === 'trial' && plan.trialEndsAt
      ? `ends ${day(plan.trialEndsAt)}`
      : plan.interval
        ? `${tier}${plan.interval}${plan.quantity ? ` × ${plan.quantity}` : ''}${plan.cancelAtPeriodEnd ? ', cancelling' : ''}`
        : null;
  return (
    <>
      <Tag label={label} color={color} />
      {extra && <Muted>{extra}</Muted>}
    </>
  );
}

export function ConnectionTag({
  status,
  sample,
}: {
  status: 'healthy' | 'needs_reconnect';
  sample: boolean;
}) {
  if (sample) return <Tag label="Sample data" />;
  return status === 'needs_reconnect' ? (
    <Tag label="Needs reconnect" color="warning" />
  ) : (
    <Tag label="Healthy" color="success" />
  );
}

// A workspace's name that opens its details panel, from any tab.
export function WorkspaceLink({
  workspace,
  onOpen,
}: {
  workspace: { id: string; name: string };
  onOpen: (id: string) => void;
}) {
  return (
    <Link
      component="button"
      type="button"
      variant="body2"
      underline="hover"
      sx={{ textAlign: 'left' }}
      onClick={(event) => {
        event.stopPropagation();
        onOpen(workspace.id);
      }}
    >
      {workspace.name}
    </Link>
  );
}
