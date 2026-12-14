import {
  PLANS,
  POPULAR_PLAN,
  SELF_SERVE_PLANS,
  dollars,
  planCost,
  yearlySaving,
  type BillingInterval,
  type SelfServePlan,
} from '@replypilot/shared';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import { Box, Button, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { plural } from '../format';
import { planAdds, previousPlan } from './catalog';
import SoonTag from './SoonTag';

// The total for the locations chosen, with what paying yearly would cost or saves.
function Price({
  plan,
  interval,
  locations,
}: {
  plan: SelfServePlan;
  interval: BillingInterval;
  locations: number;
}) {
  const saving = (
    <Box component="span" sx={{ color: 'primary.main', fontWeight: 700 }}>
      save {dollars(yearlySaving(plan, locations))}
    </Box>
  );
  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={0.5}>
        <Typography
          component="p"
          variant="h3"
          sx={{ fontSize: '2.75rem', fontWeight: 800, lineHeight: 1, letterSpacing: '-0.035em' }}
        >
          {dollars(planCost(plan, locations, interval) ?? 0)}
        </Typography>
        <Typography color="text.secondary">/{interval}</Typography>
      </Stack>
      {locations > 1 && (
        <Typography variant="body2" sx={{ mt: 1, mb: -0.75, fontWeight: 600 }}>
          For {plural(locations, 'location')}
        </Typography>
      )}
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        {interval === 'year' ? (
          <>Two months free, {saving}</>
        ) : (
          <>
            or {dollars(planCost(plan, locations, 'year') ?? 0)}/year, {saving}
          </>
        )}
      </Typography>
    </Box>
  );
}

// The two limits people compare plans by, side by side.
function Facts({ plan, interval }: { plan: SelfServePlan; interval: BillingInterval }) {
  const extra = PLANS[plan].rates?.[interval].extra ?? 0;
  const { users } = PLANS[plan];
  const facts = [
    { value: users === 1 ? '1' : `Up to ${users}`, label: users === 1 ? 'User' : 'Users' },
    {
      value: `+${dollars(extra)}/${interval === 'year' ? 'yr' : 'mo'}`,
      label: 'Each extra location',
    },
  ];
  return (
    <Box
      sx={(theme) => ({
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 1.5,
        px: 1.75,
        py: 1.5,
        borderRadius: '10px',
        bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.12 : 0.06),
      })}
    >
      {facts.map((fact) => (
        <Box key={fact.label}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {fact.value}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            {fact.label}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function Features({ plan, emails }: { plan: SelfServePlan; emails: boolean }) {
  const before = previousPlan(plan);
  return (
    <Box>
      <Typography variant="body2" component="h4" sx={{ fontWeight: 700, mb: 1.5 }}>
        {before ? `Everything in ${PLANS[before].name}, plus:` : 'What you get:'}
      </Typography>
      <Stack component="ul" spacing={1.25} sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {planAdds(plan, emails).map(({ text, soon }) => (
          <Stack component="li" key={text} direction="row" spacing={1.25} alignItems="center">
            {soon ? (
              <ScheduleRoundedIcon sx={{ fontSize: 18, color: 'text.disabled' }} />
            ) : (
              <CheckRoundedIcon sx={{ fontSize: 18, color: 'primary.main' }} />
            )}
            {/* In a narrow card the tag drops under the words rather than squeezing them. */}
            <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" columnGap={1.25}>
              <Typography variant="body2" color={soon ? 'text.secondary' : 'text.primary'}>
                {text}
              </Typography>
              {soon && <SoonTag />}
            </Stack>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}

// Every priced plan starts with the free trial.
function TrialButton({ plan }: { plan: SelfServePlan }) {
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

// The priced plans side by side. `action` gives each card its button, and `badge` a label by its
// name: on the public pages every plan starts a trial and the popular plan is marked.
export default function PlanCards({
  interval,
  locations,
  emails,
  highlight = POPULAR_PLAN,
  badge = (plan) => (plan === POPULAR_PLAN ? 'Most popular' : null),
  action = (plan) => <TrialButton plan={plan} />,
  note,
}: {
  interval: BillingInterval;
  locations: number;
  emails: boolean;
  highlight?: SelfServePlan | null;
  badge?: (plan: SelfServePlan) => string | null;
  action?: (plan: SelfServePlan) => ReactNode;
  // A line under the button, such as why a plan can't be chosen.
  note?: (plan: SelfServePlan) => ReactNode;
}) {
  return (
    // Sized by the space there is rather than by the screen, as Settings is narrower than the
    // public pages. Where only two fit a row, the last plan fills a row of its own.
    <Box sx={{ containerType: 'inline-size' }}>
      <Box
        sx={{
          display: 'grid',
          gap: { xs: 2, lg: 2.5 },
          '@container (min-width: 560px)': {
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            '& > :last-child': { gridColumn: '1 / -1' },
          },
          '@container (min-width: 820px)': {
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            '& > :last-child': { gridColumn: 'auto' },
          },
        }}
      >
        {SELF_SERVE_PLANS.map((plan) => {
          const marked = plan === highlight;
          const label = badge(plan);
          return (
            <Box
              key={plan}
              component="article"
              aria-label={`${PLANS[plan].name} plan`}
              sx={(theme) => ({
                display: 'flex',
                flexDirection: 'column',
                gap: 2.5,
                p: 3,
                borderRadius: '14px',
                border: 1,
                borderColor: marked ? 'primary.main' : 'divider',
                bgcolor: 'background.paper',
                // The second ring thickens the border without moving what is inside the card.
                boxShadow: marked
                  ? `0 0 0 1px ${theme.palette.primary.main}, 0 24px 48px -12px ${alpha(theme.palette.common.black, theme.palette.mode === 'dark' ? 0.5 : 0.16)}`
                  : `0 1px 2px ${alpha(theme.palette.common.black, 0.04)}`,
              })}
            >
              <Box>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={1}
                  sx={{ minHeight: 28 }}
                >
                  <Typography variant="h6" component="h3" sx={{ fontWeight: 800 }}>
                    {PLANS[plan].name}
                  </Typography>
                  {label && (
                    <Box
                      component="span"
                      sx={{
                        px: 1.25,
                        py: 0.375,
                        borderRadius: '6px',
                        bgcolor: marked ? 'primary.main' : 'action.hover',
                        color: marked ? 'primary.contrastText' : 'text.secondary',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {label}
                    </Box>
                  )}
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {PLANS[plan].forWho}
                </Typography>
              </Box>
              <Price plan={plan} interval={interval} locations={locations} />
              <Facts plan={plan} interval={interval} />
              <Box>
                {action(plan)}
                {note?.(plan)}
              </Box>
              <Features plan={plan} emails={emails} />
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
