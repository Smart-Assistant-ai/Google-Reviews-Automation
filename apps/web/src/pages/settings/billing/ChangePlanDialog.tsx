import {
  PLANS,
  dollars,
  planCost,
  type BillingInterval,
  type ChangePlanInput,
  type PlanId,
  type SelfServePlan,
} from '@replypilot/shared';
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { plural } from '../../../components/format';
import { longDate } from './format';

export interface PlanChange {
  plan: SelfServePlan;
  interval: BillingInterval;
}

const yearly = (interval: BillingInterval) => (interval === 'year' ? 'yearly' : 'monthly');

// What the owner loses by moving to a smaller plan, said before they confirm.
function losses(from: PlanId | null, to: SelfServePlan): string[] {
  if (!from) return [];
  const before = PLANS[from];
  const after = PLANS[to];
  const lost: string[] = [];
  if (before.voicePerLocation && !after.voicePerLocation) {
    lost.push(
      'One reply voice is used for every location. Voices set for single locations are kept for if you move back.',
    );
  }
  if (before.sentiment && !after.sentiment) lost.push('Sentiment and topics are hidden.');
  if (before.activityLog && !after.activityLog) lost.push('The activity log is hidden.');
  if (before.reportDownloads && !after.reportDownloads) {
    lost.push('Dashboard reports can no longer be downloaded.');
  }
  return lost;
}

// Asks before a live plan moves to another plan or billing period, saying what it will cost and
// when. The change itself is made by the server, which checks the plan fits the team first.
export default function ChangePlanDialog({
  change,
  current,
  locations,
  trialEndsAt,
  onClose,
  onConfirm,
}: {
  change: PlanChange | null;
  current: { plan: PlanId | null; interval: BillingInterval | null };
  locations: number;
  // The end of the free trial the plan is in, if it is.
  trialEndsAt: string | null;
  onClose: () => void;
  // Gives back an error to show, or nothing once it worked. The locations are the ones the price
  // here was worked out for.
  onConfirm: (change: ChangePlanInput) => Promise<string | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (change) setError('');
  }, [change]);

  if (!change) return <Dialog open={false} />;
  const { plan, interval } = change;
  const total = planCost(plan, locations, interval);
  const periodChanges = current.interval !== interval;
  const lost = losses(current.plan, plan);
  const when = trialEndsAt
    ? `You're in the free trial, so nothing is charged until it ends on ${longDate(trialEndsAt)}.`
    : periodChanges
      ? `Stripe charges the ${yearly(interval)} price today, less what is left of the time already paid.`
      : 'The difference is added to, or taken off, your next invoice, prorated to the day.';

  const confirm = async () => {
    setBusy(true);
    setError('');
    const failed = await onConfirm({ ...change, locations });
    setBusy(false);
    if (failed) setError(failed);
  };

  return (
    <Dialog open onClose={busy ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>
        Switch to {PLANS[plan].name}, {yearly(interval)}?
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {total !== null && (
            <Typography>
              <strong>
                {dollars(total)} a {interval}
              </strong>{' '}
              for your {plural(locations, 'location')}.
            </Typography>
          )}
          <Typography variant="body2" color="text.secondary">
            {when}
          </Typography>
          {lost.length > 0 && (
            <Alert severity="info" variant="outlined">
              {lost.join(' ')}
            </Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy}>
          Keep my plan
        </Button>
        <Button
          variant="contained"
          onClick={() => void confirm()}
          disabled={busy}
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          Switch plan
        </Button>
      </DialogActions>
    </Dialog>
  );
}
