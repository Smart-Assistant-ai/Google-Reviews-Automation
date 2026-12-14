import { APP_NAME } from '@replypilot/shared';
import type { PlanDetails, PortalFlow } from '@replypilot/shared';
import AccountBalanceRoundedIcon from '@mui/icons-material/AccountBalanceRounded';
import CreditCardRoundedIcon from '@mui/icons-material/CreditCardRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import { Box, Button, Card, CardContent, Chip, Skeleton, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { SectionTitle } from '../../../components/Page';
import { cardExpiry, expiryText, paymentMethodName, walletName } from './format';

// The card Stripe charges for the plan. Cards are added and changed on Stripe's own page, so the
// numbers never pass through ReplyPilot; only the brand, last four digits and expiry are shown.
export default function PaymentMethodCard({
  details,
  loading,
  failed,
  onRetry,
  busy,
  onPortal,
}: {
  details: PlanDetails | undefined;
  loading: boolean;
  // Stripe couldn't be asked, so whether there is a card isn't known.
  failed: boolean;
  onRetry: () => void;
  busy: boolean;
  onPortal: (flow?: PortalFlow) => void;
}) {
  const method = details?.paymentMethod ?? null;
  const unknown = failed && !details;
  const expiry = method ? cardExpiry(method) : null;
  const wallet = method ? walletName(method) : null;
  const bank = method?.type === 'us_bank_account' || method?.type === 'sepa_debit';
  const Icon = bank ? AccountBalanceRoundedIcon : CreditCardRoundedIcon;

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ height: '100%' }}>
        <Stack spacing={2} sx={{ height: '100%' }}>
          <SectionTitle>Payment method</SectionTitle>
          {loading ? (
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Skeleton variant="rounded" width={44} height={44} />
              <Box sx={{ flex: 1 }}>
                <Skeleton width="70%" />
                <Skeleton width="40%" />
              </Box>
            </Stack>
          ) : method ? (
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box
                aria-hidden
                sx={(theme) => ({
                  width: 44,
                  height: 44,
                  flexShrink: 0,
                  borderRadius: 1.5,
                  display: 'grid',
                  placeItems: 'center',
                  color: 'primary.main',
                  bgcolor: alpha(theme.palette.primary.main, 0.1),
                })}
              >
                <Icon />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography fontWeight={600} noWrap title={paymentMethodName(method)}>
                  {paymentMethodName(method)}
                </Typography>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  {expiryText(method) && (
                    <Typography
                      variant="body2"
                      color={expiry === 'expired' ? 'error.main' : 'text.secondary'}
                    >
                      {expiry === 'expired' ? 'Expired' : 'Expires'} {expiryText(method)}
                    </Typography>
                  )}
                  {wallet && (
                    <Typography variant="body2" color="text.secondary">
                      · {wallet}
                    </Typography>
                  )}
                  {expiry === 'soon' && <Chip size="small" color="warning" label="Expires soon" />}
                  {expiry === 'expired' && (
                    <Chip size="small" color="error" label="Update needed" />
                  )}
                </Stack>
              </Box>
            </Stack>
          ) : unknown ? (
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="body2" color="text.secondary">
                Your card couldn&apos;t be loaded just now.
              </Typography>
              <Button size="small" onClick={onRetry}>
                Try again
              </Button>
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No card on file yet. Add one so the plan renews without a hitch.
            </Typography>
          )}

          <Box sx={{ flex: 1 }} />
          <Stack
            direction="row"
            spacing={1}
            flexWrap="wrap"
            useFlexGap
            // Hidden until the card is known, so the wrong button doesn't show for a moment.
            sx={{ visibility: loading ? 'hidden' : 'visible' }}
          >
            <Button
              variant={expiry === 'expired' || (!method && !unknown) ? 'contained' : 'outlined'}
              size="small"
              disabled={busy || loading}
              onClick={() => onPortal('payment_method')}
            >
              {method || unknown ? 'Update card' : 'Add a card'}
            </Button>
            {(method || unknown) && (
              <Button size="small" disabled={busy} onClick={() => onPortal()}>
                All payment methods
              </Button>
            )}
          </Stack>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <LockRoundedIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
            <Typography variant="caption" color="text.secondary">
              Card details are kept by Stripe and never reach {APP_NAME}.
            </Typography>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}
