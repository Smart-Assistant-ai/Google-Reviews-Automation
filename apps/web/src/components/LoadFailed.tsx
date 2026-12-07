import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import { Button, Stack, Typography } from '@mui/material';

// Shown in place of a page's content when it couldn't be loaded. Retries are off, so without this
// a failed load showed its spinner for good.
export default function LoadFailed({
  what,
  error,
  onRetry,
  retrying,
}: {
  what: string;
  error: Error | null;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <Stack
      role="alert"
      alignItems="center"
      justifyContent="center"
      spacing={1.5}
      sx={{ p: 6, color: 'text.secondary', textAlign: 'center' }}
    >
      <ErrorOutlineRoundedIcon sx={{ fontSize: 36 }} />
      <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
        Couldn&apos;t load {what}
      </Typography>
      {error?.message && <Typography variant="body2">{error.message}</Typography>}
      <Button size="small" variant="outlined" onClick={onRetry} disabled={retrying}>
        Try again
      </Button>
    </Stack>
  );
}
