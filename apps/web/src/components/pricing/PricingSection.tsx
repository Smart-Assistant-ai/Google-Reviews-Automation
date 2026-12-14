import { PRICING, type BillingInterval } from '@replypilot/shared';
import { Box, Stack, Typography } from '@mui/material';
import { useState } from 'react';
import { useAuthConfig } from '../../api/hooks';
import Reveal from '../landing/Reveal';
import SectionHeading from '../landing/SectionHeading';
import EnterpriseBar from './EnterpriseBar';
import PlanCards from './PlanCards';
import { IntervalSwitch, LocationStepper } from './PricingControls';

// The plans for visitors: monthly or yearly, a location count, the priced plans, and the one
// agreed by email under them.
export default function PricingSection({ level = 'h2' }: { level?: 'h1' | 'h2' }) {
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
          Try everything free for {PRICING.trialDays} days. No card needed, cancel any time.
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
      <Box sx={{ mt: { xs: 2, lg: 2.5 } }}>
        <EnterpriseBar />
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 3, textAlign: 'center' }}>
        Prices in US dollars. Add or remove a location any time, prorated to the day.
      </Typography>
    </>
  );
}
