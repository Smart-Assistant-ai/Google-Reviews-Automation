import { Box, Container } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import PublicLayout from '../components/PublicLayout';
import ClosingCta from '../components/landing/ClosingCta';
import Faq, { FAQS } from '../components/landing/Faq';
import Reveal from '../components/landing/Reveal';
import SectionHeading from '../components/landing/SectionHeading';
import PricingSection from '../components/pricing/PricingSection';

// The plans on a page of their own, with every feature compared and the questions people ask about
// paying. It is built ahead of time like the home page, so it reads without JavaScript.
export default function Pricing() {
  const { hash } = useLocation();
  // /pricing#compare, followed from the home page, lands on the table.
  useEffect(() => {
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [hash]);
  return (
    <PublicLayout>
      <Box
        component="section"
        sx={(theme) => ({
          py: { xs: 6, md: 9 },
          background: `linear-gradient(180deg, ${alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.1 : 0.06)}, transparent 420px)`,
        })}
      >
        <Container maxWidth="lg">
          <PricingSection level="h1" compare />
        </Container>
      </Box>
      <Container component="section" maxWidth="lg" sx={{ pb: { xs: 7, md: 10 } }}>
        <Reveal>
          <SectionHeading eyebrow="Questions" title="About plans and paying" />
        </Reveal>
        <Box sx={{ mt: { xs: 3, md: 5 } }}>
          <Faq items={FAQS.filter((item) => item.pricing)} />
        </Box>
      </Container>
      <ClosingCta />
    </PublicLayout>
  );
}
