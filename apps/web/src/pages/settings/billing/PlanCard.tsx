import {
  APP_NAME,
  PLANS,
  SELF_SERVE_PLANS,
  TRIAL_HOLD_MIN_HOURS,
  dollars,
  planCost,
  yearlySaving,
  type BillingInterval,
  type BillingStatus,
  type PlanDetails,
  type PortalFlow,
  type SelfServePlan,
} from '@replypilot/shared';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Collapse,
  Divider,
  IconButton,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
  type ChipProps,
} from '@mui/material';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { daysUntil, plural, timeAgo } from '../../../components/format';
import { SectionTitle } from '../../../components/Page';
import { billingDateTime } from '../../../components/billingZone';
import { longDate, money, shortDate } from './format';
import PlanBenefits from './PlanBenefits';

// Stripe statuses that give access, and ones Stripe holds open without them doing so, mostly plans
// whose payments failed for good. Choosing a new plan closes the old one once the new one starts.
export const LIVE = ['active', 'trialing', 'past_due'];
const STALLED = ['unpaid', 'paused', 'incomplete'];

// Stripe can't hold the first charge for a trial ending sooner than the server's limit. The page
// stops promising the hold a little before that, to allow for the owner's clock being off and the
// time spent reading before choosing. Choosing in between still gets the hold, which Stripe's page
// shows as nothing due today.
const HOLD_SHOWN_MS = TRIAL_HOLD_MIN_HOURS * 3_600_000 + 15 * 60_000;

// Draws again once the time `at` passes, so wording that depends on the clock doesn't go stale in
// a tab left open. A time that passed between drawing and this running still gets its redraw, at
// once.
function useRedrawAt(at: number | null) {
  const [, redraw] = useState(0);
  useEffect(() => {
    if (at === null) return;
    const wait = Math.min(Math.max(0, at - Date.now()), 2 ** 31 - 1);
    const timer = setTimeout(() => redraw((n) => n + 1), wait);
    return () => clearTimeout(timer);
  }, [at]);
}

// When a cancelled plan stops: from Stripe when it has answered, else from our copy.
export function cancelDate(billing: BillingStatus, details: PlanDetails | undefined) {
  const sub = details?.subscription;
  if (sub) return sub.cancelAt;
  return billing.plan?.cancelAtPeriodEnd ? billing.plan.renewsAt : null;
}

function statusChip(
  billing: BillingStatus,
  details: PlanDetails | undefined,
): { label: string; color: ChipProps['color'] } | null {
  const status = details?.subscription?.status ?? billing.plan?.status ?? '';
  const ends = cancelDate(billing, details);
  if (LIVE.includes(status)) {
    if (ends) return { label: `Ends ${shortDate(ends)}`, color: 'warning' };
    if (status === 'past_due') return { label: 'Payment failed', color: 'error' };
    if (status === 'trialing') return { label: 'Free trial', color: 'primary' };
    return { label: 'Active', color: 'success' };
  }
  if (billing.state === 'trial') return { label: 'Free trial', color: 'primary' };
  if (billing.state === 'staff') return { label: 'Staff workspace', color: 'secondary' };
  if (STALLED.includes(status)) return { label: 'On hold', color: 'error' };
  if (billing.state === 'lapsed') {
    return { label: billing.plan ? 'Ended' : 'Trial ended', color: 'default' };
  }
  return null;
}

// What the workspace has without a live plan: the trial, or why drafting has stopped.
function NoPlan({ billing, details }: { billing: BillingStatus; details?: PlanDetails }) {
  const { plan, state } = billing;
  const holdEnds =
    state === 'trial' && billing.trialEndsAt
      ? Date.parse(billing.trialEndsAt) - HOLD_SHOWN_MS
      : null;
  useRedrawAt(holdEnds);
  if (state === 'trial' && billing.trialEndsAt) {
    const left = daysUntil(billing.trialEndsAt);
    const holds = holdEnds !== null && Date.now() < holdEnds;
    return (
      <Typography>
        Free trial: {left < 1 ? 'less than a day' : plural(left, 'day')} left, until{' '}
        {longDate(billing.trialEndsAt)}.{' '}
        {/* The exception is said here, before a plan is chosen, not only in the help below. */}
        {holds
          ? `Choose a plan before ${billingDateTime(new Date(holdEnds).toISOString(), {
              day: 'numeric',
              month: 'long',
              hour: 'numeric',
              minute: '2-digit',
              timeZoneName: 'short',
            })} and nothing is charged until the trial ends. In the trial's last two days, a plan chosen starts, and is charged, at once.`
          : 'With the trial this close to its end, a plan chosen now starts, and is charged, today.'}
      </Typography>
    );
  }
  if (state === 'staff') {
    return <Typography>Owned by {APP_NAME} staff, so it never needs a plan.</Typography>;
  }
  const stalled = plan && STALLED.includes(plan.status);
  const ended = details?.subscription?.endedAt;
  return (
    <Alert severity="warning">
      {ended && !stalled ? `Your plan ended on ${longDate(ended)}. ` : ''}
      {stalled
        ? "Your plan is on hold in Stripe, usually because its payments didn't go through, so"
        : ended
          ? 'Until a new one starts,'
          : 'This workspace has no active plan, so'}{' '}
      replies can&apos;t be drafted or posted. Your reviews, replies and settings are all still
      here. Choose a plan below to carry on
      {stalled ? '; the old one is closed when the new one starts' : ''}.
    </Alert>
  );
}

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: 'minmax(120px, auto) 1fr' },
        columnGap: 3,
        rowGap: { xs: 0.25, sm: 1.25 },
      }}
    >
      {rows.map(([label, value]) => (
        <Fragment key={label}>
          <Typography
            component="dt"
            variant="body2"
            color="text.secondary"
            sx={{ mt: { xs: 1, sm: 0 } }}
          >
            {label}
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, fontWeight: 500 }}>
            {value}
          </Typography>
        </Fragment>
      ))}
    </Box>
  );
}

function discountText(discount: NonNullable<PlanDetails['discount']>): string {
  const off =
    discount.percentOff !== null
      ? `${discount.percentOff}% off`
      : discount.amountOff !== null && discount.currency
        ? `${money(discount.amountOff, discount.currency)} off`
        : 'Discount';
  const name = discount.name ? `${discount.name}: ` : '';
  return `${name}${off}${discount.endsAt ? ` until ${longDate(discount.endsAt)}` : ''}`;
}

// The plan Stripe is charging for, when it started, what comes next and how to change it.
const selfServe = (plan: string | null): plan is SelfServePlan =>
  (SELF_SERVE_PLANS as readonly string[]).includes(plan ?? '');

function LivePlan({
  billing,
  details,
  loading,
  busy,
  onPortal,
  onSwitch,
  onCancel,
  onResume,
}: {
  billing: BillingStatus;
  details: PlanDetails | undefined;
  loading: boolean;
  busy: boolean;
  onPortal: (flow?: PortalFlow) => void;
  onSwitch: (plan: SelfServePlan, interval: BillingInterval) => void;
  onCancel: () => void;
  onResume: () => void;
}) {
  const [showIncluded, setShowIncluded] = useState(false);
  const plan = billing.plan!;
  // A plan Stripe hasn't named yet is shown as the early one, which every older plan is.
  const tier = plan.tier ?? 'early';
  const sub = details?.subscription;
  const interval = sub?.interval ?? plan.interval;
  const quantity = sub?.quantity ?? plan.quantity ?? billing.locations;
  const status = sub?.status ?? plan.status;
  const ends = cancelDate(billing, details);
  const trialing = status === 'trialing';
  const other = interval === 'year' ? 'month' : 'year';
  const saving = yearlySaving(tier, quantity);
  const price = interval ? planCost(tier, quantity, interval) : null;

  const rows: [string, ReactNode][] = [];
  if (sub) {
    rows.push(['Started', longDate(sub.startedAt)]);
    if (trialing && sub.trialEndsAt) {
      rows.push(['Free trial ends', longDate(sub.trialEndsAt)]);
    } else if (sub.periodStart && sub.periodEnd) {
      rows.push(['Current period', `${shortDate(sub.periodStart)} – ${shortDate(sub.periodEnd)}`]);
    }
  }
  const upcoming = details?.upcoming;
  if (upcoming) {
    const when = upcoming.date ? ` on ${longDate(upcoming.date)}` : '';
    // Stripe's figure includes credit for locations removed, or the cost of ones added, since the
    // last invoice, so it can differ from the plan's own price.
    const listCents = price;
    const adjusted =
      listCents !== null && !details?.discount && !trialing && upcoming.amount !== listCents;
    rows.push([
      trialing ? 'First payment' : 'Next payment',
      <>
        {money(upcoming.amount, upcoming.currency)}
        {when}
        {adjusted && (
          <Typography component="span" variant="body2" color="text.secondary">
            {' '}
            (after changes since the last invoice)
          </Typography>
        )}
      </>,
    ]);
  } else if (ends) {
    rows.push(['Next payment', `None. The plan ends on ${longDate(ends)}`]);
  } else if (!details && plan.renewsAt) {
    rows.push([trialing ? 'First payment' : 'Renews', longDate(plan.renewsAt)]);
  }
  if (details?.discount) rows.push(['Discount', discountText(details.discount)]);
  if (details?.billingEmail) rows.push(['Receipts go to', details.billingEmail]);

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h6" component="p" fontWeight={700}>
          {PLANS[tier].name}
          <Typography component="span" variant="h6" color="text.secondary" fontWeight={400}>
            {' · '}
            {interval === 'year' ? 'yearly' : 'monthly'}
            {' · '}
            {plural(quantity, 'location')}
          </Typography>
        </Typography>
        {interval && (
          <Typography variant="body2" color="text.secondary">
            {price === null
              ? `The price agreed with ${APP_NAME}`
              : `${dollars(price)} a ${interval}${details?.discount ? ' before the discount' : ''}`}
          </Typography>
        )}
      </Box>

      {ends && (
        <Alert
          severity="warning"
          action={
            <Button
              color="inherit"
              size="small"
              disabled={busy}
              onClick={onResume}
              sx={{ whiteSpace: 'nowrap' }}
            >
              Keep my plan
            </Button>
          }
        >
          {sub?.canceledAt ? `Cancelled on ${shortDate(sub.canceledAt)}. ` : 'Cancelled. '}
          {trialing ? 'The free trial' : 'The plan'} runs until {longDate(ends)}, then drafting and
          posting stop and nothing more is charged.
        </Alert>
      )}

      {loading ? (
        <Stack spacing={1}>
          {[0, 1, 2].map((n) => (
            <Skeleton key={n} width={`${70 - n * 12}%`} />
          ))}
        </Stack>
      ) : (
        rows.length > 0 && <Facts rows={rows} />
      )}

      <Divider />
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
        {!ends && status !== 'past_due' && interval && selfServe(tier) && (
          <Button variant="outlined" disabled={busy} onClick={() => onSwitch(tier, other)}>
            Switch to {other === 'year' ? 'yearly' : 'monthly'}
            {other === 'year' && saving > 0 && (
              <Chip
                size="small"
                color="primary"
                label={`Save ${dollars(saving)}`}
                sx={{ ml: 1, height: 20, pointerEvents: 'none' }}
              />
            )}
          </Button>
        )}
        <Button
          disabled={busy}
          onClick={() => onPortal()}
          endIcon={<OpenInNewRoundedIcon fontSize="small" />}
        >
          Manage on Stripe
        </Button>
      </Stack>

      <Box>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Button
            size="small"
            onClick={() => setShowIncluded((shown) => !shown)}
            aria-expanded={showIncluded}
            endIcon={
              <ExpandMoreRoundedIcon
                sx={{
                  transition: 'transform 150ms',
                  transform: showIncluded ? 'rotate(180deg)' : 'none',
                }}
              />
            }
            sx={{ ml: -1 }}
          >
            What&apos;s included
          </Button>
          {!ends && (
            <Button size="small" color="error" disabled={busy} onClick={onCancel} sx={{ mr: -1 }}>
              Cancel plan
            </Button>
          )}
        </Stack>
        <Collapse in={showIncluded} unmountOnExit>
          <Box sx={{ pt: 2 }}>
            <PlanBenefits plan={tier} />
          </Box>
        </Collapse>
      </Box>
    </Stack>
  );
}

export default function PlanCard({
  billing,
  details,
  detailsLoading,
  detailsFailed,
  onRetryDetails,
  updatedAt,
  refreshing,
  onRefresh,
  busy,
  onPortal,
  onSwitch,
  onCancel,
  onResume,
}: {
  billing: BillingStatus;
  details: PlanDetails | undefined;
  detailsLoading: boolean;
  detailsFailed: boolean;
  onRetryDetails: () => void;
  // When the plan was last read from Stripe, in milliseconds.
  updatedAt: number;
  refreshing: boolean;
  onRefresh: () => void;
  busy: boolean;
  onPortal: (flow?: PortalFlow) => void;
  onSwitch: (plan: SelfServePlan, interval: BillingInterval) => void;
  onCancel: () => void;
  onResume: () => void;
}) {
  const live = billing.plan && LIVE.includes(billing.plan.status);
  const chip = statusChip(billing, details);
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Stack spacing={2}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ minHeight: 34 }}>
            <SectionTitle>Your plan</SectionTitle>
            {chip && <Chip size="small" color={chip.color} label={chip.label} />}
            <Box sx={{ flex: 1 }} />
            {updatedAt > 0 && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: { xs: 'none', sm: 'block' } }}
              >
                Updated {timeAgo(new Date(updatedAt).toISOString())}
              </Typography>
            )}
            <Tooltip title="Get the latest from Stripe">
              <span>
                <IconButton
                  size="small"
                  onClick={onRefresh}
                  disabled={refreshing || busy}
                  aria-label="Refresh billing information"
                >
                  {refreshing ? (
                    <CircularProgress size={18} />
                  ) : (
                    <RefreshRoundedIcon fontSize="small" />
                  )}
                </IconButton>
              </span>
            </Tooltip>
          </Stack>

          {detailsFailed && (
            <Alert
              severity="info"
              action={
                <Button color="inherit" size="small" onClick={onRetryDetails}>
                  Try again
                </Button>
              }
            >
              The latest details couldn&apos;t be loaded from Stripe just now.
            </Alert>
          )}

          {live ? (
            <LivePlan
              billing={billing}
              details={details}
              loading={detailsLoading}
              busy={busy}
              onPortal={onPortal}
              onSwitch={onSwitch}
              onCancel={onCancel}
              onResume={onResume}
            />
          ) : (
            <NoPlan billing={billing} details={details} />
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
