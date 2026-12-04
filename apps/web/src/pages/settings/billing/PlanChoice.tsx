import {
  CHECKOUT_OPEN_MINUTES,
  PRICING,
  planTotal,
  type BillingInterval,
} from '@replypilot/shared';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import { Box, Button, Card, CardContent, Chip, Grid, Stack, Typography } from '@mui/material';
import { plural } from '../../../components/format';
import { SectionTitle } from '../../../components/Page';
import PlanBenefits from './PlanBenefits';

function Choice({
  interval,
  locations,
  busy,
  onChoose,
}: {
  interval: BillingInterval;
  locations: number;
  busy: boolean;
  onChoose: () => void;
}) {
  const total = planTotal(locations, interval);
  const saved = planTotal(locations, 'month') * 12 - planTotal(locations, 'year');
  const yearly = interval === 'year';
  const points = yearly
    ? [
        `${12 - PRICING.yearlyMonths} months free: $${saved} less than paying monthly`,
        'Paid once a year',
      ]
    : ['Paid month by month', 'Switch to yearly any time'];
  return (
    <Card
      variant="outlined"
      sx={{
        height: '100%',
        borderColor: yearly ? 'primary.main' : 'divider',
        borderWidth: yearly ? 2 : 1,
      }}
    >
      <CardContent sx={{ height: '100%' }}>
        <Stack spacing={1.5} alignItems="flex-start" sx={{ height: '100%' }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="subtitle1" fontWeight={600}>
              {yearly ? 'Yearly' : 'Monthly'}
            </Typography>
            {yearly && <Chip size="small" color="primary" label={`Save $${saved}`} />}
          </Stack>
          <Typography variant="h4" component="p" fontWeight={700}>
            ${total}
            <Typography component="span" color="text.secondary">
              {' '}
              / {interval}
            </Typography>
          </Typography>
          <Typography variant="body2" color="text.secondary">
            For {plural(Math.max(1, locations), 'location')}
          </Typography>
          <Stack spacing={0.75} sx={{ flex: 1 }}>
            {points.map((point) => (
              <Stack key={point} direction="row" spacing={1} alignItems="flex-start">
                <CheckRoundedIcon sx={{ fontSize: 18, mt: '2px', color: 'primary.main' }} />
                <Typography variant="body2">{point}</Typography>
              </Stack>
            ))}
          </Stack>
          <Button
            variant={yearly ? 'contained' : 'outlined'}
            disabled={busy}
            onClick={onChoose}
            fullWidth
          >
            Choose {yearly ? 'yearly' : 'monthly'}
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}

// The two plans, side by side, and what both include.
export default function PlanChoice({
  locations,
  busy,
  onChoose,
}: {
  locations: number;
  busy: boolean;
  onChoose: (interval: BillingInterval) => void;
}) {
  return (
    <Stack spacing={2}>
      <SectionTitle>Choose a plan</SectionTitle>
      <Box>
        <Grid container spacing={2}>
          {(['month', 'year'] as const).map((interval) => (
            <Grid item xs={12} sm={6} key={interval}>
              <Choice
                interval={interval}
                locations={locations}
                busy={busy}
                onChoose={() => onChoose(interval)}
              />
            </Grid>
          ))}
        </Grid>
      </Box>
      <Typography variant="caption" color="text.secondary">
        You pay on Stripe&apos;s secure page, which stays open for {CHECKOUT_OPEN_MINUTES} minutes.
        If it times out, come back and choose a plan again.
      </Typography>
      <Card>
        <CardContent>
          <PlanBenefits />
        </CardContent>
      </Card>
    </Stack>
  );
}
