import { PRICING } from '@replypilot/shared';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { Box, Container, Stack, Typography } from '@mui/material';
import { brand } from '../../theme';
import { ink } from '../../theme/publicTheme';
import Reveal from './Reveal';
import SignUpButton from './SignUpButton';

// The last thing on the public pages: one more invitation to sign up, on a dark panel.
export default function ClosingCta() {
  return (
    <Container maxWidth="lg" sx={{ pb: { xs: 7, md: 10 } }}>
      <Reveal>
        <Box
          component="section"
          sx={{
            borderRadius: '20px',
            px: { xs: 3, md: 8 },
            py: { xs: 6, md: 8 },
            textAlign: 'center',
            color: '#fff',
            bgcolor: ink.main,
          }}
        >
          <Stack direction="row" justifyContent="center" aria-hidden>
            {[1, 2, 3, 4, 5].map((star) => (
              <StarRoundedIcon key={star} sx={{ color: brand.star, fontSize: 26 }} />
            ))}
          </Stack>
          <Typography
            variant="h4"
            component="h2"
            sx={{
              mt: 2,
              fontSize: { xs: '1.875rem', md: '2.625rem' },
              textWrap: 'balance',
            }}
          >
            Ready to answer every review?
          </Typography>
          <Typography sx={{ mt: 1.5, mb: 4, fontSize: '1.0625rem', opacity: 0.8 }}>
            Free for {PRICING.trialDays} days. No card needed.
          </Typography>
          <SignUpButton light />
        </Box>
      </Reveal>
    </Container>
  );
}
