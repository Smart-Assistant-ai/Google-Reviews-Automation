import { APP_NAME } from '@replypilot/shared';
import {
  Box,
  Button,
  Container,
  Divider,
  Link,
  Stack,
  Typography,
  useScrollTrigger,
} from '@mui/material';
import { alpha, ThemeProvider, useTheme } from '@mui/material/styles';
import { useEffect, useMemo, type MouseEvent, type ReactNode } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { COMPANY, CONTACT_EMAIL } from '../legal';
import { PAGE_TITLES } from '../pageTitles';
import ColorModeButton from '../theme/ColorModeButton';
import { buildPublicTheme } from '../theme/publicTheme';
import BackToTop from './BackToTop';
import Logo from './Logo';
import PublicMenu, { type Current, type NavItem } from './PublicMenu';
import { useActiveSection } from './useActiveSection';
import { usePageScroll } from './usePageScroll';

// Sections of the home page, and the pricing page, linked from the header on wider screens and
// from the menu on phones.
const NAV: NavItem[] = [
  { label: 'Features', to: '/#features', section: 'features' },
  { label: 'Pricing', to: '/pricing', section: 'pricing', page: '/pricing' },
  { label: 'Questions', to: '/#faq', section: 'faq' },
];
const SECTIONS = NAV.map((item) => item.section);

// The pages anyone can read without an account: the home page, pricing, the privacy policy and the
// terms. They share a look of their own, set here for everything inside.
export default function PublicLayout({ children }: { children: ReactNode }) {
  const app = useTheme();
  const theme = useMemo(() => buildPublicTheme(app), [app]);
  return (
    <ThemeProvider theme={theme}>
      <Frame>{children}</Frame>
    </ThemeProvider>
  );
}

// Moves keyboard focus past the header to the page itself, without changing the address.
function skipToContent(event: MouseEvent) {
  event.preventDefault();
  const main = document.getElementById('main');
  main?.focus({ preventScroll: true });
  main?.scrollIntoView();
}

// The header, the page and the footer.
function Frame({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = PAGE_TITLES[pathname] ?? APP_NAME;
  }, [pathname]);
  usePageScroll();
  const scrolled = useScrollTrigger({ disableHysteresis: true, threshold: 8 });
  // The header marks where you are: the page, or on the home page the section on screen.
  const section = useActiveSection(SECTIONS, pathname === '/');
  const current = (item: NavItem): Current => {
    if (item.page === pathname) return 'page';
    return pathname === '/' && item.section === section ? 'location' : undefined;
  };
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.default',
        color: 'text.primary',
      }}
    >
      {/* The first thing the Tab key reaches, and hidden until then, so people using a keyboard
          can go straight to the page rather than through every link in the header. */}
      <Box
        component="a"
        href="#main"
        onClick={skipToContent}
        sx={(theme) => ({
          position: 'fixed',
          left: 16,
          top: 12,
          zIndex: theme.zIndex.tooltip,
          px: 2,
          py: 1,
          borderRadius: 2,
          bgcolor: 'background.paper',
          color: 'text.primary',
          fontWeight: 600,
          textDecoration: 'none',
          boxShadow: theme.shadows[4],
          transform: 'translateY(-200%)',
          '&:focus': { transform: 'none' },
        })}
      >
        Skip to content
      </Box>
      {/* Stays at the top. Clear while the page is at the top, then frosted with a line under it
          once something scrolls beneath. */}
      <Box
        component="header"
        sx={(theme) => ({
          position: 'sticky',
          top: 0,
          zIndex: theme.zIndex.appBar,
          borderBottom: 1,
          borderColor: scrolled ? 'divider' : 'transparent',
          bgcolor: scrolled ? alpha(theme.palette.background.default, 0.82) : 'transparent',
          backdropFilter: scrolled ? 'saturate(180%) blur(14px)' : 'none',
          transition: 'background-color 200ms ease, border-color 200ms ease',
        })}
      >
        <Container
          maxWidth="lg"
          sx={{ py: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Link
            component={RouterLink}
            to="/"
            underline="none"
            color="inherit"
            aria-label={`${APP_NAME} home`}
            // A little smaller on a phone, where the name shares the line with two buttons, and
            // smaller again on the narrowest ones.
            sx={{
              minWidth: 0,
              '& h6': { fontSize: { xs: '1.0625rem', sm: '1.25rem' } },
              '@media (max-width: 359px)': { '& h6': { fontSize: '1rem' } },
            }}
          >
            <Logo />
          </Link>
          <Stack
            component="nav"
            aria-label="Main"
            direction="row"
            spacing={0.5}
            sx={{ display: { xs: 'none', md: 'flex' } }}
          >
            {NAV.map((item) => (
              <Button
                key={item.to}
                component={RouterLink}
                to={item.to}
                color="inherit"
                aria-current={current(item)}
                sx={(theme) => ({
                  color: 'text.secondary',
                  transition: 'color 150ms ease, background-color 150ms ease',
                  '&:hover': { color: 'text.primary' },
                  '&[aria-current]': {
                    color: 'text.primary',
                    bgcolor: alpha(theme.palette.text.primary, 0.06),
                  },
                })}
              >
                {item.label}
              </Button>
            ))}
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center">
            <ColorModeButton
              size="medium"
              sx={{ display: { xs: 'none', md: 'inline-flex' }, color: 'text.secondary' }}
            />
            {session ? (
              <Button
                variant="contained"
                component={RouterLink}
                to="/inbox"
                sx={{ whiteSpace: 'nowrap' }}
              >
                {/* Shorter on a phone, where it shares the line with the menu. */}
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                  Open inbox
                </Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>
                  Inbox
                </Box>
              </Button>
            ) : (
              <>
                <Button
                  component={RouterLink}
                  to="/login"
                  // On phones it is in the menu.
                  sx={{ whiteSpace: 'nowrap', display: { xs: 'none', sm: 'inline-flex' } }}
                >
                  Log in
                </Button>
                <Button
                  variant="contained"
                  component={RouterLink}
                  to="/signup"
                  sx={{ whiteSpace: 'nowrap', '@media (max-width: 359px)': { px: 1.5 } }}
                >
                  <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                    Start free trial
                  </Box>
                  <Box component="span" sx={{ display: { sm: 'none' } }}>
                    Sign up
                  </Box>
                </Button>
              </>
            )}
            <PublicMenu items={NAV} current={current} signedIn={!!session} />
          </Stack>
        </Container>
      </Box>
      <Box component="main" id="main" tabIndex={-1} sx={{ flex: 1, outline: 'none' }}>
        {children}
      </Box>
      <Box component="footer" sx={{ borderTop: 1, borderColor: 'divider' }}>
        <Container
          maxWidth="lg"
          sx={{
            pt: { xs: 5, md: 7 },
            pb: 4,
            display: 'grid',
            gap: { xs: 4, md: 6 },
            gridTemplateColumns: { xs: '1fr 1fr', md: '2fr 1fr 1fr 1fr' },
          }}
        >
          <Box sx={{ gridColumn: { xs: '1 / -1', md: 'auto' }, maxWidth: 320 }}>
            <Logo size={24} />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, lineHeight: 1.6 }}>
              Replies to your Google reviews, in your voice. You check every one before it is
              posted.
            </Typography>
          </Box>
          <FooterColumn title="Product">
            {NAV.map((item) => (
              <FooterLink key={item.to} to={item.to}>
                {item.label}
              </FooterLink>
            ))}
          </FooterColumn>
          <FooterColumn title="Legal">
            <FooterLink to="/privacy">Privacy policy</FooterLink>
            <FooterLink to="/terms">Terms of service</FooterLink>
          </FooterColumn>
          <FooterColumn title="Contact">
            <Link
              href={`mailto:${CONTACT_EMAIL}`}
              variant="body2"
              color="text.secondary"
              underline="hover"
              sx={{ overflowWrap: 'anywhere' }}
            >
              {CONTACT_EMAIL}
            </Link>
          </FooterColumn>
        </Container>
        <Divider />
        {/* Space on the right for the back to top button, which sits over this line on a phone. */}
        <Container maxWidth="lg" sx={{ py: 3, pr: { xs: 9, md: 3 } }}>
          <Typography variant="body2" color="text.secondary">
            © {new Date().getFullYear()} {COMPANY}. {APP_NAME} is not made or endorsed by Google.
          </Typography>
        </Container>
      </Box>
      <BackToTop />
    </Box>
  );
}

// A titled list of links in the footer.
function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="nav" aria-label={title}>
      <Typography variant="subtitle2" component="h2" sx={{ mb: 1.5 }}>
        {title}
      </Typography>
      <Stack spacing={1.25} alignItems="flex-start">
        {children}
      </Stack>
    </Box>
  );
}

function FooterLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      component={RouterLink}
      to={to}
      variant="body2"
      color="text.secondary"
      underline="none"
      sx={{ transition: 'color 150ms ease', '&:hover': { color: 'primary.main' } }}
    >
      {children}
    </Link>
  );
}

// A long legal page: a title, the date it last changed, then numbered sections.
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <PublicLayout>
      <Container maxWidth="md" sx={{ py: { xs: 4, md: 6 } }}>
        <Typography variant="h4" component="h1">
          {title}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1, mb: 4 }}>
          Last updated {updated}
        </Typography>
        <Stack
          spacing={2}
          sx={{
            '& h2': { mt: 2 },
            '& p, & li': { color: 'text.secondary', lineHeight: 1.7 },
            '& ul': { pl: 3, my: 0 },
          }}
        >
          {children}
        </Stack>
      </Container>
    </PublicLayout>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="section">
      <Typography variant="h6" component="h2" gutterBottom>
        {title}
      </Typography>
      <Stack spacing={1.5}>{children}</Stack>
    </Box>
  );
}
