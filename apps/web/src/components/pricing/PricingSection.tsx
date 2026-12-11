import { PRICING, type BillingInterval } from '@replypilot/shared';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import { Box, Link, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useAuthConfig } from '../../api/hooks';
import Reveal from '../landing/Reveal';
import SectionHeading from '../landing/SectionHeading';
import CompareTable from './CompareTable';
import PlanCards from './PlanCards';
import { IntervalSwitch, LocationStepper } from './PricingControls';

// The plans for visitors: monthly or yearly, a location count, the four cards and, on the pricing
// page, the full comparison. The home page links to that comparison instead.
export default function PricingSection({
  level = 'h2',
  compare = false,
}: {
  level?: 'h1' | 'h2';
  compare?: boolean;
}) {
  const emails = useAuthConfig().data?.emails === true;
  const [period, setPeriod] = useState<BillingInterval>('month');
  const [locations, setLocations] = useState(1);
  return (
    <>
      <Reveal>
        <SectionHeading
          eyebrow="Pricing"
          title="Simple pricing that grows with your business"
          level={level}
        >
          Every plan starts with a {PRICING.trialDays}-day free trial of every feature. No card
          needed, and you can cancel any time.
        </SectionHeading>
      </Reveal>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={{ xs: 2, sm: 3 }}
        justifyContent="center"
        alignItems="center"
        sx={{ mt: { xs: 4, md: 5 }, mb: { xs: 3, md: 4 } }}
      >
        <IntervalSwitch value={period} onChange={setPeriod} />
        <LocationStepper value={locations} onChange={setLocations} />
      </Stack>
      <PlanCards interval={period} locations={locations} emails={emails} />
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1.5}
        justifyContent="center"
        alignItems="center"
        sx={{ mt: 3, textAlign: 'center' }}
      >
        <Typography variant="body2" color="text.secondary">
          Prices in US dollars. Add or remove a location any time; the price changes the same day,
          prorated.
        </Typography>
        {!compare && (
          <Link
            component={RouterLink}
            to="/pricing#compare"
            underline="hover"
            variant="body2"
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontWeight: 600 }}
          >
            Compare every feature
            <ArrowForwardRoundedIcon sx={{ fontSize: 16 }} />
          </Link>
        )}
      </Stack>
      {compare && (
        <Box id="compare" sx={{ mt: { xs: 7, md: 10 }, scrollMarginTop: 88 }}>
          <Reveal>
            <SectionHeading eyebrow="Compare plans" title="Every feature, plan by plan">
              Lines marked coming soon are being built now. Everything else works today.
            </SectionHeading>
          </Reveal>
          <Box sx={{ mt: 4 }}>
            <CompareTable interval={period} emails={emails} />
          </Box>
        </Box>
      )}
    </>
  );
}
