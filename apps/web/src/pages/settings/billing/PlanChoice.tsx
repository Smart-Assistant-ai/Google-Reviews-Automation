import {
  CHECKOUT_OPEN_MINUTES,
  PLANS,
  POPULAR_PLAN,
  SALES_EMAIL,
  SELF_SERVE_PLANS,
  type BillingInterval,
  type BillingStatus,
  type SelfServePlan,
} from '@replypilot/shared';
import { Box, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { useAuthConfig } from '../../../api/hooks';
import { plural } from '../../../components/format';
import { SectionTitle } from '../../../components/Page';
import PlanCards from '../../../components/pricing/PlanCards';
import { IntervalSwitch } from '../../../components/pricing/PricingControls';
import type { ShownPlan } from '../../../components/pricing/catalog';

const yearly = (interval: BillingInterval) => (interval === 'year' ? 'yearly' : 'monthly');

// The plans to choose from, priced for the workspace's own locations. Without a live plan a choice
// opens Stripe's checkout; with one, it asks to switch. A plan with fewer places than the people
// already in the workspace can't be chosen until some are removed.
export default function PlanChoice({
  billing,
  busy,
  onChoose,
  onSwitch,
}: {
  billing: BillingStatus;
  busy: boolean;
  onChoose: (plan: SelfServePlan, interval: BillingInterval) => void;
  onSwitch: (plan: SelfServePlan, interval: BillingInterval) => void;
}) {
  const emails = useAuthConfig().data?.emails === true;
  const plan = billing.plan;
  const live = billing.state === 'active' || billing.state === 'past_due';
  const current = live ? (plan?.tier ?? null) : null;
  const currentInterval = live ? (plan?.interval ?? null) : null;
  const [period, setPeriod] = useState<BillingInterval>(currentInterval ?? 'month');
  const people = billing.limits.usersInWorkspace;
  const locations = Math.max(1, billing.locations);
  const fits = (id: ShownPlan) => (PLANS[id].users ?? Infinity) >= people;

  const action = (id: ShownPlan) => {
    if (id === 'enterprise') {
      return (
        <Button
          fullWidth
          variant="outlined"
          href={`mailto:${SALES_EMAIL}?subject=${encodeURIComponent('ReplyPilot Enterprise plan')}`}
        >
          Contact us
        </Button>
      );
    }
    const name = PLANS[id].name;
    if (id === current && period === currentInterval) {
      return (
        <Button fullWidth variant="outlined" disabled>
          Your plan
        </Button>
      );
    }
    if (!fits(id)) {
      return (
        <Button fullWidth variant="outlined" disabled>
          Too small for your team
        </Button>
      );
    }
    const label = !live
      ? `Choose ${name}`
      : id === current
        ? `Switch to ${yearly(period)}`
        : `Switch to ${name}`;
    return (
      <Button
        fullWidth
        variant={(live ? id === current : id === POPULAR_PLAN) ? 'contained' : 'outlined'}
        disabled={busy}
        onClick={() => (live ? onSwitch(id, period) : onChoose(id, period))}
      >
        {label}
      </Button>
    );
  };

  const note = (id: ShownPlan) => {
    const users = PLANS[id].users;
    if (id === 'enterprise' || users === null || fits(id)) return null;
    return (
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        {name(id)} is for {users === 1 ? 'one user' : `up to ${users} people`}. This workspace has{' '}
        {people}, counting invitations still waiting. Remove some under Team first.
      </Typography>
    );
  };

  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        justifyContent="space-between"
      >
        <Box>
          <SectionTitle>{live ? 'Change plan' : 'Choose a plan'}</SectionTitle>
          <Typography variant="body2" color="text.secondary">
            Prices for your {plural(locations, 'location')}.
            {current === 'early' &&
              ` You're on the early price, which stays until you switch. Switching moves you to the new plans' prices.`}
          </Typography>
        </Box>
        <IntervalSwitch value={period} onChange={setPeriod} />
      </Stack>
      <PlanCards
        interval={period}
        locations={locations}
        emails={emails}
        plans={SELF_SERVE_PLANS.slice()}
        // Settings is narrower than the public pages, so three plans fit a row only on wide screens.
        columns={{ xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }}
        highlight={current === 'early' ? null : (current ?? POPULAR_PLAN)}
        badge={(id) =>
          id === current ? 'Your plan' : !current && id === POPULAR_PLAN ? 'Most popular' : null
        }
        action={action}
        note={note}
      />
      <Card variant="outlined">
        <CardContent
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: { xs: 'flex-start', sm: 'center' },
            gap: 2,
            '&:last-child': { pb: 2 },
          }}
        >
          <Box sx={{ flex: 1 }}>
            <Typography variant="subtitle1" component="h3">
              {PLANS.enterprise.name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {PLANS.enterprise.forWho} Your own price, contract and invoices, users to fit your
              team, and a dedicated account manager.
            </Typography>
          </Box>
          <Box sx={{ flexShrink: 0 }}>{action('enterprise')}</Box>
        </CardContent>
      </Card>
      {!live && (
        <Typography variant="caption" color="text.secondary">
          You pay on Stripe&apos;s secure page, which stays open for {CHECKOUT_OPEN_MINUTES}{' '}
          minutes. If it times out, come back and choose a plan again.
        </Typography>
      )}
    </Stack>
  );
}

const name = (id: ShownPlan) => PLANS[id].name;
