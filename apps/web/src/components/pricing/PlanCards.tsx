import {
  PLANS,
  POPULAR_PLAN,
  SALES_EMAIL,
  dollars,
  planCost,
  yearlySaving,
  type BillingInterval,
} from '@replypilot/shared';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import { Box, Button, Chip, Collapse, Divider, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useState, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { plural } from '../format';
import { cardLines, PREVIOUS, SHOWN_PLANS, type ShownPlan } from './catalog';

// The price a card shows: the total for the locations chosen, and how it is made up.
function Price({
  plan,
  interval,
  locations,
}: {
  plan: ShownPlan;
  interval: BillingInterval;
  locations: number;
}) {
  const total = planCost(plan, locations, interval);
  const rate = PLANS[plan].rates?.[interval];
  if (total === null || !rate) {
    return (
      <Box>
        <Typography component="p" sx={{ fontSize: '2.25rem', fontWeight: 800, lineHeight: 1.1 }}>
          Let&apos;s talk
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
          A price for your locations, your team and your terms.
        </Typography>
      </Box>
    );
  }
  const per = interval === 'year' ? 'year' : 'month';
  const saving = yearlySaving(plan, locations);
  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={0.5}>
        <Typography
          component="p"
          sx={{ fontSize: '2.25rem', fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.02em' }}
        >
          {dollars(total)}
        </Typography>
        <Typography color="text.secondary">/ {per}</Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
        {locations === 1
          ? `For 1 location. Each more location ${dollars(rate.extra)} a ${per}.`
          : `For ${plural(locations, 'location')}: ${dollars(rate.first)} for the first, ${dollars(rate.extra)} for each more.`}
      </Typography>
      {interval === 'year' && saving > 0 && (
        <Typography variant="body2" sx={{ mt: 0.5, color: 'primary.main', fontWeight: 600 }}>
          Save {dollars(saving)} a year
        </Typography>
      )}
    </Box>
  );
}

// The lines a card lists, and the ones coming soon behind a drop-down.
function Lines({ plan, emails }: { plan: ShownPlan; emails: boolean }) {
  const [open, setOpen] = useState(false);
  const { included, soon } = cardLines(plan, emails);
  const before = PREVIOUS[plan];
  return (
    <Stack spacing={1.25} sx={{ flex: 1 }}>
      <Typography variant="overline" color="text.secondary" component="h4" sx={{ lineHeight: 1.5 }}>
        {before ? `Everything in ${PLANS[before].name}, plus` : 'Includes'}
      </Typography>
      <Stack component="ul" spacing={1} sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {included.map((text) => (
          <Stack component="li" key={text} direction="row" spacing={1} alignItems="flex-start">
            <CheckRoundedIcon sx={{ fontSize: 18, mt: '2px', color: 'primary.main' }} />
            <Typography variant="body2">{text}</Typography>
          </Stack>
        ))}
      </Stack>
      {soon.length > 0 && (
        <Box sx={{ pt: 0.5 }}>
          <Button
            size="small"
            onClick={() => setOpen((shown) => !shown)}
            aria-expanded={open}
            endIcon={
              <ExpandMoreRoundedIcon
                sx={{ transition: 'transform 150ms', transform: open ? 'rotate(180deg)' : 'none' }}
              />
            }
            sx={{ ml: -1, color: 'text.secondary' }}
          >
            Coming soon ({soon.length})
          </Button>
          {/* Kept in the page while closed, so search engines and readers without JavaScript
              still see what is planned. */}
          <Collapse in={open}>
            <Stack component="ul" spacing={1} sx={{ listStyle: 'none', m: 0, p: 0, pt: 1 }}>
              {soon.map((text) => (
                <Stack
                  component="li"
                  key={text}
                  direction="row"
                  spacing={1}
                  alignItems="flex-start"
                >
                  <ScheduleRoundedIcon sx={{ fontSize: 16, mt: '3px', color: 'text.disabled' }} />
                  <Typography variant="body2" color="text.secondary">
                    {text}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Collapse>
        </Box>
      )}
    </Stack>
  );
}

// Every plan starts with the free trial. Enterprise starts with an email.
export function PublicAction({ plan }: { plan: ShownPlan }) {
  if (plan === 'enterprise') {
    return (
      <Button
        fullWidth
        variant="outlined"
        size="large"
        href={`mailto:${SALES_EMAIL}?subject=${encodeURIComponent('ReplyPilot Enterprise plan')}`}
      >
        Contact us
      </Button>
    );
  }
  return (
    <Button
      fullWidth
      size="large"
      variant={plan === POPULAR_PLAN ? 'contained' : 'outlined'}
      component={RouterLink}
      to="/signup"
    >
      Start free trial
    </Button>
  );
}

// The four plans side by side. `action` gives each card its button, and `badge` a chip by its
// name; on the public pages every plan starts a trial and the popular plan is marked. A narrower
// page, such as Settings, can show fewer plans and set its own columns.
export default function PlanCards({
  interval,
  locations,
  emails,
  plans = SHOWN_PLANS,
  columns = { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
  highlight = POPULAR_PLAN,
  badge,
  action = (plan) => <PublicAction plan={plan} />,
  note,
}: {
  interval: BillingInterval;
  locations: number;
  emails: boolean;
  plans?: ShownPlan[];
  // Grid columns at each screen size.
  columns?: Partial<Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', string>>;
  highlight?: ShownPlan | null;
  badge?: (plan: ShownPlan) => string | null;
  action?: (plan: ShownPlan) => ReactNode;
  // A line under the button, such as why a plan can't be chosen.
  note?: (plan: ShownPlan) => ReactNode;
}) {
  const chip = badge ?? ((plan: ShownPlan) => (plan === POPULAR_PLAN ? 'Most popular' : null));
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2.5,
        alignItems: 'stretch',
        gridTemplateColumns: columns,
      }}
    >
      {plans.map((plan) => {
        const marked = plan === highlight;
        const label = chip(plan);
        return (
          <Box
            key={plan}
            component="article"
            aria-label={`${PLANS[plan].name} plan`}
            sx={(theme) => ({
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              p: 3,
              borderRadius: '18px',
              border: marked ? 2 : 1,
              borderColor: marked ? 'primary.main' : 'divider',
              bgcolor: 'background.paper',
              boxShadow: marked
                ? `0 20px 48px ${alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.22 : 0.14)}`
                : 'none',
            })}
          >
            <Stack direction="row" alignItems="center" spacing={1} sx={{ minHeight: 28 }}>
              <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
                {PLANS[plan].name}
              </Typography>
              {label && (
                <Chip
                  size="small"
                  label={label}
                  color={marked ? 'primary' : 'default'}
                  sx={{ fontWeight: 600 }}
                />
              )}
            </Stack>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mt: -1, minHeight: { sm: 60 } }}
            >
              {PLANS[plan].forWho}
            </Typography>
            <Price plan={plan} interval={interval} locations={locations} />
            <Box>
              {action(plan)}
              {note?.(plan)}
            </Box>
            <Divider />
            <Lines plan={plan} emails={emails} />
          </Box>
        );
      })}
    </Box>
  );
}
