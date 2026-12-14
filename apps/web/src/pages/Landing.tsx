import { PLANS, PRICING, dollars } from '@replypilot/shared';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Link,
  Stack,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { alpha, type Theme } from '@mui/material/styles';
import { useEffect, type MouseEvent } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { useAuthConfig } from '../api/hooks';
import PublicLayout from '../components/PublicLayout';
import ClosingCta from '../components/landing/ClosingCta';
import Faq, { FAQS } from '../components/landing/Faq';
import FeatureGrid from '../components/landing/FeatureGrid';
import HeroWindow from '../components/landing/HeroWindow';
import IconTile from '../components/landing/IconTile';
import PainPoints from '../components/landing/PainPoints';
import Reveal from '../components/landing/Reveal';
import SectionHeading from '../components/landing/SectionHeading';
import SignUpButton from '../components/landing/SignUpButton';
import Steps from '../components/landing/Steps';
import { EASE_OUT, enter, REDUCED_MOTION } from '../components/landing/motion';
import PricingSection from '../components/pricing/PricingSection';

// The public home page. Google's verification reads it to learn what the app does, so it says
// plainly what ReplyPilot does with a connected Business Profile and links the privacy policy.
const STEPS = [
  {
    title: 'Connect Google',
    body: 'Sign in with the Google account that manages your Business Profile and pick your locations.',
  },
  {
    title: 'Get a draft for every review',
    body: "AI writes each reply in your voice and the customer's language.",
  },
  {
    title: 'Approve and post',
    body: 'Edit it if you like, then post it to Google in one click.',
  },
];

// Who it is for: any business with a Google Business Profile.
const BUSINESSES = [
  'Restaurants',
  'Salons',
  'Clinics',
  'Home services',
  'Auto repair',
  'Shops',
  'Gyms',
  'Law firms',
];

// A band of soft colour behind every other section, so each one reads as a section of its own.
const band = {
  bgcolor: (theme: Theme) =>
    alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.07 : 0.045),
};

// Lands just below the header that stays at the top.
const SECTION = { py: { xs: 8, md: 12 }, scrollMarginTop: 64 };

// A link such as /#pricing, followed from another page, lands on its section once the page is
// drawn. The browser does this by itself only for a page it loaded.
function useScrollToHash() {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  }, [hash]);
}

export default function Landing() {
  const emails = useAuthConfig().data?.emails === true;
  const reduced = useMediaQuery(REDUCED_MOTION, { noSsr: true });
  useScrollToHash();
  // Glides down to a section rather than jumping, unless the visitor prefers less motion. The
  // link still works as a plain jump if this never runs.
  const glideTo = (id: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  };
  const from = dollars(PLANS.basic.rates!.month.first);
  return (
    <PublicLayout>
      <Box
        component="section"
        sx={(theme) => ({
          // Reaches up behind the header, which is clear until the page scrolls.
          mt: -10,
          pt: { xs: 15, md: 19 },
          pb: { xs: 7, md: 10 },
          background: `linear-gradient(180deg, ${alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.14 : 0.09)}, transparent)`,
        })}
      >
        <Container
          maxWidth="lg"
          sx={{
            display: 'grid',
            alignItems: 'center',
            gap: { xs: 6, md: 7 },
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 5fr) minmax(0, 7fr)' },
          }}
        >
          <Box>
            <Typography
              variant="h1"
              sx={{
                fontSize: { xs: '2.5rem', sm: '3.25rem', md: '3.5rem' },
                lineHeight: 1.05,
                letterSpacing: '-0.03em',
                textWrap: 'balance',
                ...enter(),
              }}
            >
              Answer{' '}
              <Box component="span" sx={{ color: 'primary.main' }}>
                every Google review
              </Box>
              , in minutes
            </Typography>
            <Typography
              color="text.secondary"
              sx={{ mt: 2.5, fontSize: '1.125rem', lineHeight: 1.6, ...enter(80) }}
            >
              ReplyPilot brings the reviews from your Google Business Profile into one inbox and
              drafts a reply to each one with AI. Nothing is posted without your approval.
            </Typography>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              sx={{ mt: 4, ...enter(160) }}
            >
              <SignUpButton />
              {/* Log in stays in the header, which is always on screen. */}
              <Button variant="outlined" size="large" href="#pricing" onClick={glideTo('pricing')}>
                See pricing
              </Button>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2, ...enter(240) }}>
              {PRICING.trialDays} days free, no card needed. Then from {from} a month.
            </Typography>
          </Box>
          <Box sx={{ minWidth: 0, ...enter(200) }}>
            <HeroWindow />
          </Box>
        </Container>
      </Box>

      <Box
        component="section"
        aria-label="Who it is for"
        sx={{ py: 3, borderBlock: 1, borderColor: 'divider' }}
      >
        <Container maxWidth="lg">
          <Stack
            component="ul"
            direction="row"
            useFlexGap
            flexWrap="wrap"
            justifyContent={{ xs: 'center', md: 'space-between' }}
            spacing={2}
            columnGap={3}
            sx={{ listStyle: 'none', p: 0, m: 0, color: 'text.secondary', fontWeight: 600 }}
          >
            {BUSINESSES.map((business) => (
              <li key={business}>{business}</li>
            ))}
          </Stack>
        </Container>
      </Box>

      <Container maxWidth="lg" component="section" sx={SECTION}>
        <Reveal>
          <SectionHeading eyebrow="Sound familiar?" title="Reviews pile up. Time doesn't." />
        </Reveal>
        <PainPoints />
      </Container>

      <Box id="how-it-works" component="section" sx={[SECTION, band]}>
        <Container maxWidth="lg">
          <Reveal>
            <SectionHeading eyebrow="How it works" title="Up and running in three steps" />
          </Reveal>
          <Steps steps={STEPS} />
        </Container>
      </Box>

      <Container id="features" maxWidth="lg" component="section" sx={SECTION}>
        <Reveal>
          <SectionHeading eyebrow="Features" title="Everything you need to keep up with reviews" />
        </Reveal>
        <FeatureGrid emails={emails} />
      </Container>

      <Box id="pricing" component="section" sx={[SECTION, band]}>
        <Container maxWidth="lg">
          <PricingSection />
        </Container>
      </Box>

      <Container id="faq" maxWidth="lg" component="section" sx={SECTION}>
        <Reveal>
          <SectionHeading eyebrow="Questions" title="Good to know before you start" />
        </Reveal>
        <Box sx={{ mt: { xs: 3, md: 5 } }}>
          <Faq items={FAQS} />
        </Box>

        <Reveal sx={{ mt: { xs: 6, md: 8 } }}>
          <Card sx={{ borderRadius: '14px' }}>
            <CardContent sx={{ p: { xs: 3, md: 4 } }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 2, sm: 3 }}>
                <IconTile>
                  <LockRoundedIcon />
                </IconTile>
                <Box>
                  {/* Google's verification reads this, so keep the wording exact. */}
                  <Typography variant="h6" component="h2">
                    What ReplyPilot does with your Google data
                  </Typography>
                  <Typography color="text.secondary" sx={{ mt: 1 }}>
                    When you connect, Google asks you to let ReplyPilot manage your Business
                    Profile. We use that permission only to list the profiles and locations you
                    manage, read their reviews, and post, edit or delete the replies you approve. We
                    don&apos;t sell your data, use it for advertising, or use it to train AI models.
                    The AI in ReplyPilot only writes the text of replies. It never creates or edits
                    images. You can disconnect at any time in Settings or from your Google Account.
                  </Typography>
                  <Link
                    component={RouterLink}
                    to="/privacy"
                    underline="hover"
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 0.5,
                      mt: 1.5,
                      fontWeight: 600,
                      '& svg': { fontSize: 18, transition: `transform 200ms ${EASE_OUT}` },
                      '&:hover svg': { transform: 'translateX(3px)' },
                    }}
                  >
                    Read our privacy policy
                    <ArrowForwardRoundedIcon />
                  </Link>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </Reveal>
      </Container>

      <ClosingCta />
    </PublicLayout>
  );
}
