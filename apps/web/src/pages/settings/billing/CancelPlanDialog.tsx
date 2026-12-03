import type { CancelReason } from '@replypilot/shared';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { longDate } from './format';

const REASONS: { value: CancelReason; label: string }[] = [
  { value: 'too_expensive', label: 'It costs too much' },
  { value: 'unused', label: "I don't use it enough" },
  { value: 'missing_features', label: "It's missing something I need" },
  { value: 'low_quality', label: "The drafts aren't good enough" },
  { value: 'too_complex', label: "It's hard to use" },
  { value: 'switched_service', label: "I'm moving to another tool" },
  { value: 'customer_service', label: "I didn't get the help I needed" },
  { value: 'other', label: 'Something else' },
];

const COMMENT_MAX = 500;

export default function CancelPlanDialog({
  open,
  endsAt,
  trialing,
  pastDue,
  onClose,
  onConfirm,
}: {
  open: boolean;
  // When the plan would stop: the end of the period paid for, or of the free trial.
  endsAt: string | null;
  trialing: boolean;
  // A payment for this period failed. Cancelling stops renewals, not what is already owed.
  pastDue: boolean;
  onClose: () => void;
  // Resolves to an error message, or nothing once the plan is cancelled.
  onConfirm: (why: { reason?: CancelReason; comment?: string }) => Promise<string | null>;
}) {
  const [reason, setReason] = useState<CancelReason | ''>('');
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Each opening starts afresh.
  useEffect(() => {
    if (!open) return;
    setReason('');
    setComment('');
    setError('');
  }, [open]);

  const confirm = async () => {
    setSaving(true);
    setError('');
    const failed = await onConfirm({
      reason: reason || undefined,
      comment: comment.trim() || undefined,
    });
    setSaving(false);
    if (failed) setError(failed);
  };

  const until = endsAt ? longDate(endsAt) : 'the end of the current period';
  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Cancel your plan?</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            {trialing
              ? `Your free trial carries on until ${until}, and you won't be charged.`
              : pastDue
                ? `Your plan stays active until ${until} and won't renew. The payment that didn't go through is for time already used, so it stays due.`
                : `Your plan stays active until ${until}, and you won't be charged again.`}{' '}
            After that, replies can&apos;t be drafted or posted. Your reviews, replies and settings
            all stay, and you can choose a plan again whenever you like.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Changed your mind? Until then, Keep my plan on this page undoes it.
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            select
            label="What's the main reason? (optional)"
            value={reason}
            onChange={(event) => setReason(event.target.value as CancelReason | '')}
            fullWidth
          >
            <MenuItem value="">
              <em>Rather not say</em>
            </MenuItem>
            {REASONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Anything we could do better? (optional)"
            value={comment}
            onChange={(event) => setComment(event.target.value.slice(0, COMMENT_MAX))}
            multiline
            minRows={2}
            fullWidth
            helperText={
              comment.length > COMMENT_MAX - 100 ? `${comment.length}/${COMMENT_MAX}` : ' '
            }
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Keep my plan
        </Button>
        <Button color="error" variant="contained" onClick={() => void confirm()} disabled={saving}>
          {saving ? 'Cancelling…' : 'Cancel plan'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
