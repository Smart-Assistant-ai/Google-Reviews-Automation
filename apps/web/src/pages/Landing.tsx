import { PLANS, dollars } from '@replypilot/shared';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import InboxRoundedIcon from '@mui/icons-material/InboxRounded';
import InsightsRoundedIcon from '@mui/icons-material/InsightsRounded';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import RecordVoiceOverRoundedIcon from '@mui/icons-material/RecordVoiceOverRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import SentimentSatisfiedAltRoundedIcon from '@mui/icons-material/SentimentSatisfiedAltRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import TranslateRoundedIcon from '@mui/icons-material/TranslateRounded';
import {
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Grid,
  Link,
  Stack,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useEffect, type MouseEvent, type ReactNode } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { useAuthConfig } from '../api/hooks';
import { brand } from '../theme';
import PublicLayout from '../components/PublicLayout';
import ClosingCta from '../components/landing/ClosingCta';
import Faq, { FAQS } from '../components/landing/Faq';
import FloatingNote from '../components/landing/FloatingNote';
import HeroDemo from '../components/landing/HeroDemo';
import HeroGlow from '../components/landing/HeroGlow';
import PainPoints from '../components/landing/PainPoints';
import Reveal from '../components/landing/Reveal';
import SectionHeading from '../components/landing/SectionHeading';
import SignUpButton from '../components/landing/SignUpButton';
import Steps from '../components/landing/Steps';
import {
  EASE_OUT,
  enter,
  noMotion,
  ping,
  REDUCED_MOTION,
  shimmer,
} from '../components/landing/motion';
import PricingSection from '../components/pricing/PricingSection';

// The public home page. Google's verification reads it to learn what the app does, so it says
// plainly what ReplyPilot does with a connected Business Profile and links the privacy policy.
const STEPS = [
  {
    title: 'Connect your Business Profile',
    body: 'Sign in with the Google account that owns or manages your profile, then choose which locations ReplyPilot looks after.',
  },
  {
    title: 'Get a draft for every review',
    body: "Each new review gets a reply drafted by AI in your business's voice and in the reviewer's language. Make it shorter, warmer or more formal with one click.",
  },
  {
    title: 'Approve and post',
    body: 'Edit the draft if you like, then post it to Google. ReplyPilot shows when Google publishes it, or why Google turned it down.',
  },
];

// Promises the rest of the page backs up, repeated under the hero buttons.
const PROMISES = [
  'Free for 14 days, no card needed',
  'You approve every reply',
  "Replies in the reviewer's language",
];

// Everything here works today. Planned work is in COMING, and on the plans.
const FEATURES: { icon: ReactNode; title: string; body: string; needsEmail?: boolean }[] = [
  {
    icon: <InboxRoundedIcon />,
    title: 'One inbox for every location',
    body: 'Every review from every location in one place, sorted by what still needs a reply.',
  },
  {
    icon: <AutoAwesomeRoundedIcon />,
    title: 'A draft for every review',
    body: 'Each new review gets a reply written by AI, ready for you to check. Nothing is posted until you approve it.',
  },
  {
    icon: <RecordVoiceOverRoundedIcon />,
    title: 'Sounds like you',
    body: 'Set your tone, sign-off and the words to use or avoid, for every location or each one.',
  },
  {
    icon: <TranslateRoundedIcon />,
    title: "In the reviewer's language",
    body: 'A review in Spanish gets a reply in Spanish. Or choose to always reply in English.',
  },
  {
    icon: <EditNoteRoundedIcon />,
    title: 'Rewrite in one click',
    body: 'Make a draft shorter, more apologetic or more formal, ask for a fresh one, or edit it yourself.',
  },
  {
    icon: <SendRoundedIcon />,
    title: 'Post to Google in one click',
    body: 'See when Google publishes your reply, or why it turned it down, without leaving the inbox.',
  },
  {
    icon: <InsightsRoundedIcon />,
    title: 'Ratings and response times',
    body: 'Your average rating over time, reviews per week, response rate and how fast you reply.',
  },
  {
    icon: <SentimentSatisfiedAltRoundedIcon />,
    title: 'What customers talk about',
    body: 'The topics that come up most, and whether people are happy or unhappy about them.',
  },
  {
    icon: <GroupsRoundedIcon />,
    title: 'Work as a team',
    body: 'Invite managers and staff, give each the locations they look after, and see who did what.',
    // Invitations go out by email.
    needsEmail: true,
  },
];

// Being built now, and shown as such on the plans.
const COMING = [
  'Auto-post by star rating',
  'Review requests by email and SMS',
  'Review link and QR code',
  'Monthly AI summary',
];

// Who it is for: any business with a Google Business Profile.
const BUSINESSES = [
  'Restaurants and cafés',
  'Salons and spas',
  'Dental and medical clinics',
  'Home services',
  'Auto repair',
  'Shops',
  'Gyms and studios',
  'Law and accounting firms',
];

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
  const features = FEATURES.filter((feature) => emails || !feature.needsEmail);
  const reduced = useMediaQuery(REDUCED_MOTION, { noSsr: true });
  useScrollToHash();
  // Glides down to a section rather than jumping, unless the visitor prefers less motion. The
  // link still works as a plain jump if this never runs.
  const glideTo = (id: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  };
  const from = dollars(PLANS.small_business.rates!.month.first);
  return (
    <PublicLayout>
      {/* The glow may spill up behind the header, but is cut off at the sides and the bottom so it
          never makes the page scroll sideways or tints the next section. */}
      <Box
        component="section"
        sx={{ position: 'relative', overflowX: 'clip', clipPath: 'inset(-240px 0 0 0)' }}
      >
        <HeroGlow />
        <Container maxWidth="lg" sx={{ position: 'relative', zIndex: 1, py: { xs: 6, md: 10 } }}>
          <Grid container spacing={6} alignItems="center">
            <Grid item xs={12} md={7}>
              <Box
                sx={(theme) => ({
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 1.25,
                  mb: 2.5,
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 999,
                  border: 1,
                  borderColor: alpha(theme.palette.primary.main, 0.3),
                  bgcolor: alpha(theme.palette.primary.main, 0.08),
                  color: 'primary.main',
                  typography: 'body2',
                  fontWeight: 600,
                  ...enter(),
                })}
              >
                <Box
                  aria-hidden
                  sx={{
                    position: 'relative',
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    bgcolor: 'currentColor',
                    '&::after': {
                      content: '""',
                      position: 'absolute',
                      inset: 0,
                      borderRadius: '50%',
                      bgcolor: 'currentColor',
                      animation: `${ping} 2s cubic-bezier(0, 0, 0.2, 1) infinite`,
                    },
                    [noMotion]: { '&::after': { animation: 'none', opacity: 0 } },
                  }}
                />
                AI replies for Google reviews · from {from} a month
              </Box>
              <Typography
                variant="h3"
                component="h1"
                sx={{
                  fontWeight: 700,
                  fontSize: { xs: '2.4rem', sm: '3rem', md: '3.6rem' },
                  lineHeight: 1.08,
                  textWrap: 'balance',
                  letterSpacing: '-0.03em',
                  ...enter(80),
                }}
              >
                Answer{' '}
                <Box
                  component="span"
                  sx={(theme) => {
                    // Greens only: amber would be too faint against the light background.
                    const stops =
                      theme.palette.mode === 'dark'
                        ? [brand.light, '#9BE7D2', brand.light]
                        : [brand.dark, brand.main, '#1BA98C', brand.main, brand.dark];
                    return {
                      backgroundImage: `linear-gradient(90deg, ${stops.join(', ')})`,
                      backgroundSize: '200% auto',
                      backgroundClip: 'text',
                      WebkitBackgroundClip: 'text',
                      color: 'transparent',
                      WebkitTextFillColor: 'transparent',
                      animation: `${shimmer} 8s linear infinite`,
                      [noMotion]: { animation: 'none' },
                    };
                  }}
                >
                  every Google review
                </Box>
                , in minutes
              </Typography>
              <Typography
                variant="h6"
                color="text.secondary"
                sx={{ mt: 2, fontWeight: 400, ...enter(160) }}
              >
                ReplyPilot brings the reviews from your Google Business Profile into one inbox and
                drafts a reply to each one with AI. You check the draft and post it to Google.
                Nothing is posted without your approval.
              </Typography>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
                sx={{ mt: 4, ...enter(240) }}
              >
                <SignUpButton />
                {/* Log in stays in the header, which is always on screen. */}
                <Button
                  variant="outlined"
                  size="large"
                  href="#pricing"
                  onClick={glideTo('pricing')}
                  endIcon={<KeyboardArrowDownRoundedIcon />}
                  sx={{
                    '& .MuiButton-endIcon': { transition: `transform 200ms ${EASE_OUT}` },
                    '&:hover .MuiButton-endIcon': { transform: 'translateY(3px)' },
                  }}
                >
                  See plans and prices
                </Button>
              </Stack>
              <Stack
                component="ul"
                direction={{ xs: 'column', sm: 'row' }}
                spacing={{ xs: 1, sm: 2.5 }}
                useFlexGap
                flexWrap="wrap"
                sx={{ listStyle: 'none', p: 0, m: 0, mt: 3, ...enter(320) }}
              >
                {PROMISES.map((promise) => (
                  <Stack
                    component="li"
                    key={promise}
                    direction="row"
                    spacing={0.75}
                    alignItems="center"
                  >
                    <CheckRoundedIcon sx={{ fontSize: 18, color: 'primary.main' }} />
                    <Typography variant="body2" color="text.secondary">
                      {promise}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Grid>
            <Grid item xs={12} md={5}>
              <Box sx={{ position: 'relative', ...enter(300) }}>
                {/* A second card peeking out behind, so the sample reads as one of many. */}
                <Box
                  aria-hidden
                  sx={{
                    display: { xs: 'none', md: 'block' },
                    position: 'absolute',
                    inset: 0,
                    borderRadius: '20px',
                    border: 1,
                    borderColor: 'divider',
                    bgcolor: 'background.paper',
                    opacity: 0.6,
                    transform: 'rotate(4deg) translate(14px, 10px)',
                  }}
                />
                <Box sx={{ position: 'relative' }}>
                  <HeroDemo />
                </Box>
                <FloatingNote icon={<RecordVoiceOverRoundedIcon />} sx={{ top: -24, left: -36 }}>
                  Written in your voice
                </FloatingNote>
                <FloatingNote
                  icon={<StorefrontRoundedIcon />}
                  delay={-3}
                  sx={{ bottom: -26, right: -16 }}
                >
                  One inbox for every location
                </FloatingNote>
              </Box>
            </Grid>
          </Grid>
        </Container>
      </Box>

      <Container maxWidth="lg" component="section" aria-label="Who it is for" sx={{ pb: 2 }}>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ textAlign: 'center', fontWeight: 600 }}
        >
          Made for any business with a Google Business Profile
        </Typography>
        <Stack
          component="ul"
          direction="row"
          useFlexGap
          flexWrap="wrap"
          justifyContent="center"
          spacing={1}
          sx={{ listStyle: 'none', p: 0, m: 0, mt: 2 }}
        >
          {BUSINESSES.map((business) => (
            <Box
              component="li"
              key={business}
              sx={{
                px: 1.5,
                py: 0.5,
                borderRadius: 999,
                border: 1,
                borderColor: 'divider',
                typography: 'body2',
                color: 'text.secondary',
              }}
            >
              {business}
            </Box>
          ))}
        </Stack>
      </Container>

      <Container maxWidth="lg" component="section" sx={{ py: { xs: 7, md: 10 } }}>
        <Reveal>
          <SectionHeading eyebrow="Sound familiar?" title="Reviews pile up. Time doesn't.">
            Most owners know they should reply to every review. Here is how ReplyPilot gets it done.
          </SectionHeading>
        </Reveal>
        <PainPoints />
      </Container>

      <Box
        id="how-it-works"
        component="section"
        sx={(theme) => ({
          // Lands just below the header that stays at the top.
          scrollMarginTop: 72,
          py: { xs: 7, md: 10 },
          borderBlock: 1,
          borderColor: 'divider',
          background: `linear-gradient(180deg, ${alpha(theme.palette.primary.main, 0.02)}, ${alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.08 : 0.06)})`,
        })}
      >
        <Container maxWidth="lg">
          <Reveal>
            <SectionHeading
              eyebrow="How it works"
              title="From new review to posted reply in three steps"
            />
          </Reveal>
          <Steps steps={STEPS} />
        </Container>
      </Box>

      <Container
        id="features"
        maxWidth="lg"
        component="section"
        sx={{ py: { xs: 7, md: 10 }, scrollMarginTop: 72 }}
      >
        <Reveal>
          <SectionHeading eyebrow="Features" title="Everything you need to keep up with reviews" />
        </Reveal>
        <Grid container spacing={3} sx={{ mt: { xs: 2, md: 4 } }}>
          {features.map((feature, i) => (
            <Grid item xs={12} sm={6} md={4} key={feature.title}>
              <Reveal delay={(i % 3) * 100} sx={{ height: '100%' }}>
                {/* Lifts on hover, and its icon fills with the brand colour. */}
                <Card
                  sx={(theme) => ({
                    height: '100%',
                    p: 3,
                    borderRadius: '16px',
                    transition: `transform 250ms ${EASE_OUT}, box-shadow 250ms ease, border-color 250ms ease`,
                    '&:hover': {
                      transform: 'translateY(-4px)',
                      borderColor: alpha(theme.palette.primary.main, 0.4),
                      boxShadow: `0 18px 40px ${alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.18 : 0.12)}`,
                    },
                    '&:hover .feature-icon': {
                      transform: 'scale(1.08) rotate(-6deg)',
                      bgcolor: 'primary.main',
                      color: 'primary.contrastText',
                    },
                    [noMotion]: {
                      '&:hover': { transform: 'none' },
                      '&:hover .feature-icon': { transform: 'none' },
                    },
                  })}
                >
                  <Box
                    className="feature-icon"
                    sx={(theme) => ({
                      width: 48,
                      height: 48,
                      borderRadius: '12px',
                      display: 'grid',
                      placeItems: 'center',
                      color: 'primary.main',
                      bgcolor: alpha(theme.palette.primary.main, 0.1),
                      transition: `transform 250ms ${EASE_OUT}, background-color 250ms ease, color 250ms ease`,
                    })}
                  >
                    {feature.icon}
                  </Box>
                  <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600, mt: 2 }}>
                    {feature.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    {feature.body}
                  </Typography>
                </Card>
              </Reveal>
            </Grid>
          ))}
        </Grid>
        <Stack
          direction="row"
          useFlexGap
          flexWrap="wrap"
          justifyContent="center"
          alignItems="center"
          spacing={1}
          sx={{ mt: 4 }}
        >
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, mr: 0.5 }}>
            Coming soon:
          </Typography>
          {COMING.map((item) => (
            <Box
              key={item}
              sx={(theme) => ({
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.75,
                px: 1.25,
                py: 0.5,
                borderRadius: 999,
                border: '1px dashed',
                borderColor: alpha(theme.palette.primary.main, 0.4),
                typography: 'body2',
                color: 'text.secondary',
              })}
            >
              <ScheduleRoundedIcon sx={{ fontSize: 15, color: 'primary.main' }} />
              {item}
            </Box>
          ))}
        </Stack>
      </Container>

      <Box
        id="pricing"
        component="section"
        sx={(theme) => ({
          scrollMarginTop: 72,
          py: { xs: 7, md: 10 },
          borderBlock: 1,
          borderColor: 'divider',
          background: `linear-gradient(180deg, ${alpha(theme.palette.primary.main, 0.02)}, ${alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.08 : 0.05)})`,
        })}
      >
        <Container maxWidth="lg">
          <PricingSection />
        </Container>
      </Box>

      <Container
        id="faq"
        maxWidth="lg"
        component="section"
        sx={{ py: { xs: 7, md: 10 }, scrollMarginTop: 72 }}
      >
        <Reveal>
          <SectionHeading eyebrow="Questions" title="Good to know before you start" />
        </Reveal>
        <Box sx={{ mt: { xs: 3, md: 5 } }}>
          <Faq items={FAQS} />
        </Box>

        <Reveal sx={{ mt: { xs: 6, md: 8 } }}>
          <Card
            sx={(theme) => ({
              borderRadius: '16px',
              backgroundImage: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.1 : 0.06)}, transparent 55%)`,
            })}
          >
            <CardContent sx={{ p: { xs: 3, md: 4 } }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 2, sm: 3 }}>
                <Box
                  sx={(theme) => ({
                    flexShrink: 0,
                    width: 52,
                    height: 52,
                    borderRadius: '14px',
                    display: 'grid',
                    placeItems: 'center',
                    color: 'primary.main',
                    bgcolor: alpha(theme.palette.primary.main, 0.12),
                  })}
                >
                  <LockRoundedIcon />
                </Box>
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
