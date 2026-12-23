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
import {
  amountSize,
  planAdds,
  planFacts,
  previousPlan,
  salesLink,
  type ShownPlan,
} from './catalog';
import SoonTag from './SoonTag';

// The large figure at the top of a card. Its size goes by the width of the box around it, which has
// to be a size container.
function Amount({ children }: { children: string }) {
  return (
    <Typography
      component="p"
      variant="h3"
      sx={{
        fontSize: amountSize(children),
        fontWeight: 800,
        lineHeight: 1,
        letterSpacing: '-0.035em',
      }}
    >
      {children}
    </Typography>
  );
}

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
    <Box sx={{ containerType: 'inline-size' }}>
      {/* A total for many locations is long, so "/month" may drop under it in a narrow card. */}
      <Stack direction="row" alignItems="baseline" useFlexGap flexWrap="wrap" columnGap={0.5}>
        <Amount>{dollars(planCost(plan, locations, interval) ?? 0)}</Amount>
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
function Facts({ plan, interval }: { plan: ShownPlan; interval: BillingInterval }) {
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
      {planFacts(plan, interval).map((fact) => (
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

function Features({ plan, emails }: { plan: ShownPlan; emails: boolean }) {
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

// The frame every plan's card shares: its name, an optional label, and who it is for.
function PlanCard({
  plan,
  marked = false,
  label = null,
  children,
}: {
  plan: ShownPlan;
  marked?: boolean;
  label?: string | null;
  children: ReactNode;
}) {
  return (
    <Box
      component="article"
      aria-label={`${PLANS[plan].name} plan`}
      sx={(theme) => ({
        // Five parts, on rows shared with the cards beside it, so prices, buttons and lists line up
        // even where one card's text takes more lines.
        display: 'grid',
        gridRow: 'span 5',
        gridTemplateRows: 'subgrid',
        alignContent: 'start',
        rowGap: 2.5,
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
      {children}
    </Box>
  );
}

// The plan agreed by email, laid out like the priced ones. It isn't sold through Stripe, so it has no
// price to show, and its button writes to sales instead of starting a trial or a checkout.
function EnterpriseCard({ interval, emails }: { interval: BillingInterval; emails: boolean }) {
  return (
    <PlanCard plan="enterprise">
      <Box sx={{ containerType: 'inline-size' }}>
        <Amount>Custom</Amount>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          A price agreed with you
        </Typography>
      </Box>
      <Facts plan="enterprise" interval={interval} />
      <Button fullWidth size="large" variant="outlined" href={salesLink('enterprise')}>
        Contact us
      </Button>
      <Features plan="enterprise" emails={emails} />
    </PlanCard>
  );
}

// Every plan side by side, Enterprise last. `action` gives each priced card its button, and `badge`
// a label by its name: on the public pages every one starts a trial and the popular plan is marked.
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
    // public pages: one, two or all four to a row, so no plan is left alone on the last one.
    <Box sx={{ containerType: 'inline-size' }}>
      <Box
        sx={{
          display: 'grid',
          gap: { xs: 2, lg: 2.5 },
          '@container (min-width: 560px)': {
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          },
          '@container (min-width: 1040px)': {
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          },
        }}
      >
        {SELF_SERVE_PLANS.map((plan) => {
          const marked = plan === highlight;
          const label = badge(plan);
          return (
            <PlanCard key={plan} plan={plan} marked={marked} label={label}>
              <Price plan={plan} interval={interval} locations={locations} />
              <Facts plan={plan} interval={interval} />
              <Box>
                {action(plan)}
                {note?.(plan)}
              </Box>
              <Features plan={plan} emails={emails} />
            </PlanCard>
          );
        })}
        <EnterpriseCard interval={interval} emails={emails} />
      </Box>
    </Box>
  );
}
