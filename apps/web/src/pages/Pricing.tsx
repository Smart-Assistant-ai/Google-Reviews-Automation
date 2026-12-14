import { Box, Container } from '@mui/material';
import { alpha } from '@mui/material/styles';
import PublicLayout from '../components/PublicLayout';
import ClosingCta from '../components/landing/ClosingCta';
import Faq, { FAQS } from '../components/landing/Faq';
import Reveal from '../components/landing/Reveal';
import SectionHeading from '../components/landing/SectionHeading';
import PricingSection from '../components/pricing/PricingSection';

// The plans on a page of their own, with the questions people ask about paying. It is built ahead of time like the home page, so it reads without JavaScript.
export default function Pricing() {
  return (
    <PublicLayout>
      <Box
        component="section"
        sx={(theme) => ({
          // Reaches up behind the header, which is clear until the page scrolls.
          mt: -10,
          pt: { xs: 15, md: 18 },
          pb: { xs: 7, md: 10 },
          background: `linear-gradient(180deg, ${alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.14 : 0.09)}, transparent)`,
        })}
      >
        <Container maxWidth="lg">
          <PricingSection level="h1" />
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
