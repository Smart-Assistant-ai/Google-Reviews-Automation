import { PRICING, type BillingInterval } from '@replypilot/shared';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import {
  Box,
  IconButton,
  InputBase,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useState } from 'react';

export const MAX_LOCATIONS = 100;

// Monthly or yearly. The yearly side says what it saves, as most pricing pages do.
export function IntervalSwitch({
  value,
  onChange,
}: {
  value: BillingInterval;
  onChange: (interval: BillingInterval) => void;
}) {
  const free = 12 - PRICING.yearlyMonths;
  return (
    <ToggleButtonGroup
      exclusive
      value={value}
      onChange={(_event, next: BillingInterval | null) => next && onChange(next)}
      aria-label="Billing period"
      sx={(theme) => ({
        p: 0.5,
        gap: 0.5,
        borderRadius: 999,
        bgcolor: alpha(theme.palette.text.primary, 0.05),
        '& .MuiToggleButtonGroup-grouped': {
          border: 0,
          borderRadius: '999px !important',
          px: 2,
          py: 0.75,
          textTransform: 'none',
          fontWeight: 600,
          color: 'text.secondary',
          '&.Mui-selected': {
            bgcolor: 'background.paper',
            color: 'text.primary',
            boxShadow: `0 1px 3px ${alpha(theme.palette.common.black, 0.15)}`,
            '&:hover': { bgcolor: 'background.paper' },
          },
        },
      })}
    >
      <ToggleButton value="month">Monthly</ToggleButton>
      <ToggleButton value="year">
        Yearly
        <Box
          component="span"
          sx={(theme) => ({
            ml: 1,
            px: 0.75,
            py: 0.125,
            borderRadius: 999,
            fontSize: '0.72rem',
            fontWeight: 700,
            color: 'primary.main',
            bgcolor: alpha(theme.palette.primary.main, 0.12),
          })}
        >
          {free} months free
        </Box>
      </ToggleButton>
    </ToggleButtonGroup>
  );
}

// How many locations the prices are worked out for, from 1 to MAX_LOCATIONS.
export function LocationStepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (locations: number) => void;
}) {
  const set = (next: number) =>
    onChange(Math.min(MAX_LOCATIONS, Math.max(1, Math.floor(next) || 1)));
  // The field can be emptied on the way to another number. The prices keep the last one until then.
  const [empty, setEmpty] = useState(false);
  const type = (text: string) => {
    const digits = text.replace(/\D/g, '');
    setEmpty(!digits);
    if (digits) set(Number(digits));
  };
  return (
    <Stack direction="row" alignItems="center" spacing={1.5}>
      <Typography variant="body2" color="text.secondary" component="label" htmlFor="locations">
        Locations
      </Typography>
      <Stack
        direction="row"
        alignItems="center"
        sx={{ border: 1, borderColor: 'divider', borderRadius: 999, bgcolor: 'background.paper' }}
      >
        <IconButton
          size="small"
          aria-label="One location fewer"
          disabled={value <= 1}
          onClick={() => set(value - 1)}
        >
          <RemoveRoundedIcon fontSize="small" />
        </IconButton>
        <InputBase
          id="locations"
          value={empty ? '' : value}
          onChange={(event) => type(event.target.value)}
          onBlur={() => setEmpty(false)}
          inputProps={{
            inputMode: 'numeric',
            'aria-label': 'Number of locations',
            style: { textAlign: 'center', width: 36, fontWeight: 700 },
          }}
        />
        <IconButton
          size="small"
          aria-label="One location more"
          disabled={value >= MAX_LOCATIONS}
          onClick={() => set(value + 1)}
        >
          <AddRoundedIcon fontSize="small" />
        </IconButton>
      </Stack>
    </Stack>
  );
}
