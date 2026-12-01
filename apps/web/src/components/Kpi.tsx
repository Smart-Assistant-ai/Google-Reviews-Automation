import TrendingDownRoundedIcon from '@mui/icons-material/TrendingDownRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import { Card, CardContent, Stack, Typography } from '@mui/material';

// One number with its label, and either its change or a short hint underneath.
export interface KpiProps {
  label: string;
  value: number | null;
  suffix?: string;
  delta?: number | null;
  hint?: string;
}

export default function Kpi({ label, value, suffix, delta, hint }: KpiProps) {
  const up = (delta ?? 0) > 0;
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
        <Stack direction="row" alignItems="baseline" spacing={0.5} sx={{ mt: 1 }}>
          <Typography variant="h4">{value ?? '—'}</Typography>
          {suffix && value !== null && <Typography color="text.secondary">{suffix}</Typography>}
        </Stack>
        {delta !== undefined && delta !== null && delta !== 0 ? (
          <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.5 }}>
            {up ? (
              <TrendingUpRoundedIcon fontSize="small" color="success" />
            ) : (
              <TrendingDownRoundedIcon fontSize="small" color="error" />
            )}
            <Typography variant="caption" color={up ? 'success.main' : 'error.main'}>
              {up ? '+' : ''}
              {delta} vs previous period
            </Typography>
          </Stack>
        ) : (
          <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.5 }}>
            {hint || ' '}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}
