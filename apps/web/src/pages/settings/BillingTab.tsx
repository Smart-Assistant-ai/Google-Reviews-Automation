import {
  PLANS,
  dollars,
  type BillingInterval,
  type BillingStatus,
  type CancelReason,
  type ChangePlanInput,
  type PlanDetails,
  type PortalFlow,
  type SelfServePlan,
} from '@replypilot/shared';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Grid,
  Snackbar,
  Stack,
  Typography,
} from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../../api/client';
import {
  useBilling,
  useBillingDetails,
  useInvoices,
  useWorkspaceId,
  wsPath,
} from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import {
  billingZoneName,
  setBillingTimeZone,
  useBillingTimeZone,
} from '../../components/billingZone';
import { plural } from '../../components/format';
import { usePageRestored } from '../../components/pageRestored';
import { SectionTitle } from '../../components/Page';
import BillingHelp, { HELP_ID } from './billing/BillingHelp';
import BillingHistory from './billing/BillingHistory';
import CancelPlanDialog from './billing/CancelPlanDialog';
import ChangePlanDialog, { type PlanChange } from './billing/ChangePlanDialog';
import { longDate } from './billing/format';
import PaymentMethodCard from './billing/PaymentMethodCard';
import PlanCard, { LIVE, cancelDate } from './billing/PlanCard';
import PlanChoice from './billing/PlanChoice';

// Plans Stripe has finished with. Nothing on them can be paid or changed any more.
const ENDED = ['canceled', 'incomplete_expired'];

export default function BillingTab() {
  const workspaceId = useWorkspaceId();
  const { workspace } = useAuth();
  const { data: billing, isLoading, isError, refetch } = useBilling();
  // Dates on the tab are drawn again if Stripe's zone arrives after the plan does.
  useBillingTimeZone();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [switching, setSwitching] = useState<PlanChange | null>(null);

  // Back from Stripe's checkout or portal: read the result now rather than waiting for Stripe's
  // webhook, so a new plan, a switch to yearly or a cancellation shows straight away.
  const sessionId = params.get('checkout');
  const fromPortal = params.get('from') === 'portal';
  const returning = sessionId ?? (fromPortal ? 'portal' : null);

  // The card, next charge and invoices come from Stripe, and only once there is a customer there.
  const hasPlan = !!billing?.plan && !returning;
  const details = useBillingDetails(hasPlan);
  const invoices = useInvoices(hasPlan);

  // What Stripe shows besides the plan, asked for again after anything that may have changed it.
  // A failed read keeps what was shown; only Refresh, which says it worked, needs to hear of it.
  const reloadFromStripe = useCallback(
    (throwOnError = false) =>
      Promise.all([
        queryClient.invalidateQueries(
          { queryKey: ['billing', workspaceId, 'details'] },
          { throwOnError },
        ),
        queryClient.invalidateQueries(
          { queryKey: ['billing', workspaceId, 'invoices'] },
          { throwOnError },
        ),
      ]),
    [queryClient, workspaceId],
  );

  // A cancellation made or taken back here, shown on Stripe's copy of the plan straight away
  // rather than once it has been read again, which may fail.
  const showCancelled = (cancelled: boolean, endsAt: string | null | undefined) =>
    queryClient.setQueryData<PlanDetails>(['billing', workspaceId, 'details'], (old) =>
      old?.subscription
        ? {
            ...old,
            subscription: {
              ...old.subscription,
              cancelAt: cancelled ? (endsAt ?? old.subscription.periodEnd) : null,
            },
            upcoming: cancelled ? null : old.upcoming,
          }
        : old,
    );

  const confirmed = useRef<string | null>(null);
  useEffect(() => {
    if (!returning || !workspaceId || confirmed.current === returning) return;
    confirmed.current = returning;
    const request = sessionId
      ? api.post<BillingStatus>(wsPath(workspaceId, '/billing/checkout/confirm'), { sessionId })
      : api.post<BillingStatus>(wsPath(workspaceId, '/billing/refresh'));
    request
      .then((status) => {
        setBillingTimeZone(status.timeZone);
        queryClient.setQueryData(['billing', workspaceId], status);
        void reloadFromStripe();
        if (sessionId) setNotice('Thanks! Your plan is set up.');
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setParams({ tab: 'billing' }, { replace: true }));
  }, [returning, sessionId, workspaceId, queryClient, setParams, reloadFromStripe]);

  // Back from Stripe with the browser's Back button: the browser can show this page as it was left,
  // buttons still greyed out from the click that went to Stripe. Make them usable again, and ask for
  // the plan afresh in case something changed on Stripe's page.
  usePageRestored(() => {
    setBusy(false);
    void queryClient.invalidateQueries({ queryKey: ['billing', workspaceId] });
  });

  // Checkout and the portal are Stripe's own pages, so card details never touch ReplyPilot.
  const go = async (path: string, body?: object) => {
    setBusy(true);
    setError('');
    try {
      const { url } = await api.post<{ url: string }>(wsPath(workspaceId, path), body);
      window.location.assign(url);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  const openPortal = (flow?: PortalFlow) => void go('/billing/portal', flow ? { flow } : {});
  const choose = (plan: SelfServePlan, interval: BillingInterval) =>
    void go('/billing/checkout', { plan, interval });

  // A live plan moving to another plan or billing period, once the owner has confirmed it.
  const switchPlan = async (change: ChangePlanInput) => {
    try {
      const status = await api.post<BillingStatus>(wsPath(workspaceId, '/billing/plan'), change);
      setBillingTimeZone(status.timeZone);
      queryClient.setQueryData(['billing', workspaceId], status);
      void reloadFromStripe();
      setSwitching(null);
      const period = change.interval === 'year' ? 'yearly' : 'monthly';
      setNotice(`You're now on ${PLANS[change.plan].name}, paid ${period}.`);
      return null;
    } catch (err) {
      // The dialog stays open on the new price, with the reason, for the owner to confirm again.
      if (err instanceof ApiError && err.code === 'locations_changed') await refetch();
      return (err as Error).message;
    }
  };

  // Our copy of the plan, then everything else, read afresh from Stripe.
  const refresh = async () => {
    setRefreshing(true);
    setError('');
    try {
      const status = await api.post<BillingStatus>(wsPath(workspaceId, '/billing/refresh'));
      setBillingTimeZone(status.timeZone);
      queryClient.setQueryData(['billing', workspaceId], status);
      await reloadFromStripe(true);
      setNotice('Billing information is up to date.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRefreshing(false);
    }
  };

  const cancel = async (why: { reason?: CancelReason; comment?: string }) => {
    try {
      const status = await api.post<BillingStatus>(wsPath(workspaceId, '/billing/cancel'), why);
      setBillingTimeZone(status.timeZone);
      queryClient.setQueryData(['billing', workspaceId], status);
      showCancelled(true, status.plan?.renewsAt);
      void reloadFromStripe();
      setCancelling(false);
      const ends = status.plan?.renewsAt;
      setNotice(
        ends ? `Your plan is cancelled. It ends on ${longDate(ends)}.` : 'Your plan is cancelled.',
      );
      return null;
    } catch (err) {
      return (err as Error).message;
    }
  };

  const resume = async () => {
    setBusy(true);
    setError('');
    try {
      const status = await api.post<BillingStatus>(wsPath(workspaceId, '/billing/resume'));
      setBillingTimeZone(status.timeZone);
      queryClient.setQueryData(['billing', workspaceId], status);
      showCancelled(false, null);
      void reloadFromStripe();
      const renews = status.plan?.renewsAt;
      setNotice(
        renews
          ? `Your plan is back on. It renews on ${longDate(renews)}.`
          : 'Your plan is back on.',
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (isError && !billing && !returning) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => void refetch()}>
            Try again
          </Button>
        }
      >
        Your plan couldn&apos;t be loaded just now.
      </Alert>
    );
  }

  if (isLoading || !billing || returning) {
    return (
      <Box sx={{ py: 6, textAlign: 'center' }}>
        <CircularProgress size={28} />
      </Box>
    );
  }

  const plan = billing.plan;
  const live = !!plan && LIVE.includes(plan.status);
  // The card matters while Stripe may still charge it: a live plan, or one on hold for a failed
  // payment that a new card could settle.
  const showCard = !!plan && !ENDED.includes(plan.status);
  const payNowUrl = details.data?.payNowUrl ?? null;
  const pastDue = billing.state === 'past_due' || !!payNowUrl;
  const ends = cancelDate(billing, details.data);
  const trialing = (details.data?.subscription?.status ?? plan?.status) === 'trialing';
  const tier = plan?.tier ?? null;
  // A live plan can move to another while it is paid up and renewing. An enterprise deal is changed by
  // talking to us, not here.
  const canChoose = live ? !pastDue && !ends && tier !== 'enterprise' : billing.state !== 'staff';
  const rates = tier ? PLANS[tier].rates : null;
  const priceLine = () => {
    if (live && tier && rates) {
      const { month, year } = rates;
      const band =
        month.cutoff && month.beyond
          ? `, up to ${month.cutoff}, then ${dollars(month.beyond)} each`
          : '';
      return `${PLANS[tier].name}: ${dollars(month.first)} a month for the first location and ${dollars(month.extra)} for each more one${band}. Yearly, ${dollars(year.first)} and ${dollars(year.extra)}.`;
    }
    if (live && tier === 'enterprise')
      return `${PLANS.enterprise.name}: the price agreed with ReplyPilot.`;
    return 'Each plan has a price for the first location and a lower one for each more. The plans above show what yours would cost.';
  };

  return (
    <Stack spacing={3}>
      {error && (
        <Alert severity="error" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {pastDue && (
        <Alert
          severity="error"
          action={
            <Stack
              direction="row"
              spacing={1}
              sx={{ '& .MuiButton-root': { whiteSpace: 'nowrap' } }}
            >
              {payNowUrl && (
                <Button
                  color="inherit"
                  size="small"
                  variant="outlined"
                  href={payNowUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Pay now
                </Button>
              )}
              <Button color="inherit" size="small" onClick={() => openPortal('payment_method')}>
                Update card
              </Button>
            </Stack>
          }
        >
          The last payment didn&apos;t go through. Stripe will try again over the next few days, and
          drafting carries on meanwhile.{' '}
          <Box
            component="button"
            type="button"
            onClick={() => document.getElementById(HELP_ID)?.scrollIntoView({ behavior: 'smooth' })}
            sx={{
              p: 0,
              border: 0,
              background: 'none',
              color: 'inherit',
              font: 'inherit',
              textDecoration: 'underline',
              cursor: 'pointer',
            }}
          >
            Why payments fail
          </Box>
        </Alert>
      )}

      {/* A Stack's spacing would undo the grid's negative margins, so the grid gets a box. */}
      <Box>
        <Grid container spacing={2} alignItems="stretch">
          <Grid item xs={12} md={showCard ? 7 : 12}>
            <PlanCard
              billing={billing}
              details={details.data}
              detailsLoading={hasPlan && details.isLoading}
              detailsFailed={details.isError && !details.data}
              onRetryDetails={() => void details.refetch()}
              updatedAt={details.dataUpdatedAt}
              refreshing={refreshing}
              onRefresh={() => void refresh()}
              busy={busy}
              onPortal={openPortal}
              onSwitch={(next, interval) => setSwitching({ plan: next, interval })}
              onCancel={() => setCancelling(true)}
              onResume={() => void resume()}
            />
          </Grid>
          {showCard && (
            <Grid item xs={12} md={5}>
              <PaymentMethodCard
                details={details.data}
                loading={details.isLoading}
                failed={details.isError}
                onRetry={() => void details.refetch()}
                busy={busy}
                onPortal={openPortal}
              />
            </Grid>
          )}
        </Grid>
      </Box>

      {canChoose && (
        <PlanChoice
          billing={billing}
          busy={busy}
          onChoose={choose}
          onSwitch={(next, interval) => setSwitching({ plan: next, interval })}
        />
      )}

      {plan && (
        <BillingHistory
          // A fresh page and filters for each workspace.
          key={workspaceId}
          data={invoices.data}
          loading={invoices.isLoading}
          failed={invoices.isError}
          onRetry={() => void invoices.refetch()}
          workspaceName={workspace?.name ?? ''}
        />
      )}

      <Stack spacing={1}>
        <SectionTitle>How the price works</SectionTitle>
        {[
          priceLine(),
          `You're charged for the ${plural(billing.locations, 'location')} connected now. Adding or removing one changes the price straight away (within minutes if Stripe can't be reached just then), prorated to the day.`,
          'Paying yearly gets you two months free. Cards are handled by Stripe, and you can cancel any time.',
          // Said, since an owner far from the Stripe account's zone may see a day before their own.
          ...(billingZoneName()
            ? [
                `Dates on this page are in ${billingZoneName()}, the same as on Stripe's invoices and receipts.`,
              ]
            : []),
        ].map((line) => (
          <Stack key={line} direction="row" spacing={1} alignItems="flex-start">
            <CheckRoundedIcon fontSize="small" color="primary" sx={{ mt: 0.25 }} />
            <Typography variant="body2" color="text.secondary">
              {line}
            </Typography>
          </Stack>
        ))}
      </Stack>

      <BillingHelp />

      {/* Priced for the locations connected now, which is what the switch charges for. */}
      <ChangePlanDialog
        change={switching}
        current={{ plan: tier, interval: plan?.interval ?? null }}
        locations={Math.max(1, billing.locations)}
        trialEndsAt={
          trialing ? (details.data?.subscription?.trialEndsAt ?? plan?.renewsAt ?? null) : null
        }
        onClose={() => setSwitching(null)}
        onConfirm={switchPlan}
      />

      <CancelPlanDialog
        open={cancelling}
        endsAt={ends ?? details.data?.subscription?.periodEnd ?? plan?.renewsAt ?? null}
        trialing={trialing}
        pastDue={pastDue}
        onClose={() => setCancelling(false)}
        onConfirm={cancel}
      />

      <Snackbar
        open={!!notice}
        autoHideDuration={5000}
        onClose={() => setNotice('')}
        message={notice}
      />
    </Stack>
  );
}
