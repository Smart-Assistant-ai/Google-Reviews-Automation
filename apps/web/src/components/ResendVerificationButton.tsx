import { VERIFY_RESEND_SECONDS } from '@replypilot/shared';
import { Box, Button, Typography, type ButtonProps } from '@mui/material';
import { useEffect, useState } from 'react';
import { ApiError, api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { countdown } from './format';

// When this person may ask for another confirmation email, kept in the browser so a reload still
// shows the wait. The server decides, so a wait lost here is only a button that answers "too soon".
const keyFor = (userId: string) => `rp_verify_resend_until:${userId}`;

function storedUntil(userId: string): number {
  try {
    return Number(localStorage.getItem(keyFor(userId))) || 0;
  } catch {
    return 0;
  }
}

function storeUntil(userId: string, until: number) {
  try {
    localStorage.setItem(keyFor(userId), String(until));
  } catch {
    // Remembering is optional.
  }
}

// Sends the confirmation email again. It says "Sent" once it has, then counts down until the next
// one may be asked for, so it can't be clicked over and over. The wait comes from the server: a
// minute after each email, longer after five in an hour.
export default function ResendVerificationButton(props: Omit<ButtonProps, 'onClick'>) {
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [until, setUntil] = useState(() => (userId ? storedUntil(userId) : 0));
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState('');

  const left = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    if (left === 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [left]);
  // "Sent" shows for a moment, then the countdown takes over.
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(() => setSent(false), 3000);
    return () => clearTimeout(timer);
  }, [sent]);

  const wait = (seconds: number) => {
    const next = Date.now() + seconds * 1000;
    setUntil(next);
    setNow(Date.now());
    storeUntil(userId, next);
  };

  const send = async () => {
    setBusy(true);
    setFailed('');
    try {
      const res = await api.post<{ retryAfter: number }>('/auth/resend-verification');
      setSent(true);
      wait(res.retryAfter || VERIFY_RESEND_SECONDS);
    } catch (err) {
      const retryAfter = err instanceof ApiError ? Number(err.details?.retryAfter) : NaN;
      if (retryAfter > 0) wait(retryAfter);
      else setFailed((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const label = busy
    ? 'Sending…'
    : sent
      ? 'Sent'
      : left > 0
        ? `Send again in ${countdown(left)}`
        : failed
          ? 'Try again'
          : 'Send again';

  // Why it failed shows under the button, where touch and keyboard users can read it too.
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        verticalAlign: 'middle',
      }}
    >
      <Button
        size="small"
        {...props}
        disabled={busy || sent || left > 0 || props.disabled}
        onClick={() => void send()}
        sx={[{ whiteSpace: 'nowrap' }, ...(Array.isArray(props.sx) ? props.sx : [props.sx])]}
      >
        {label}
      </Button>
      {failed && !busy && (
        <Typography
          component="span"
          role="alert"
          variant="caption"
          sx={{ maxWidth: 240, textAlign: 'center', fontWeight: 500 }}
        >
          {failed}
        </Typography>
      )}
    </Box>
  );
}
