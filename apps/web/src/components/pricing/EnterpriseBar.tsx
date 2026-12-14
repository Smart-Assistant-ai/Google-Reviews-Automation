import { APP_NAME, PLANS, SALES_EMAIL } from '@replypilot/shared';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import { Box, Button, Stack, Typography } from '@mui/material';
import { planAdds, usersLine } from './catalog';

// The plan agreed by email, as a bar under the priced ones: it has no price to compare, so a card
// of its own would be mostly empty.
export default function EnterpriseBar() {
  const { name, forWho } = PLANS.enterprise;
  // None of these wait for email to be switched on.
  const adds = [usersLine('enterprise'), ...planAdds('enterprise', true).map((line) => line.text)];
  return (
    <Box
      component="article"
      aria-label={`${name} plan`}
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        alignItems: { xs: 'stretch', md: 'center' },
        gap: { xs: 2.5, md: 4 },
        p: 3,
        borderRadius: '14px',
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <Box sx={{ flexShrink: 0, maxWidth: { md: 240 } }}>
        <Typography variant="h6" component="h3" sx={{ fontWeight: 800 }}>
          {name}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
          {forWho}
        </Typography>
      </Box>
      <Box
        component="ul"
        sx={{
          flex: 1,
          listStyle: 'none',
          m: 0,
          p: 0,
          display: 'grid',
          gap: 1,
          columnGap: 3,
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' },
        }}
      >
        {adds.map((text) => (
          <Stack component="li" key={text} direction="row" spacing={1} alignItems="center">
            <CheckRoundedIcon sx={{ fontSize: 18, color: 'primary.main' }} />
            <Typography variant="body2">{text}</Typography>
          </Stack>
        ))}
      </Box>
      <Button
        variant="outlined"
        size="large"
        href={`mailto:${SALES_EMAIL}?subject=${encodeURIComponent(`${APP_NAME} ${name} plan`)}`}
        sx={{ flexShrink: 0 }}
      >
        Contact us
      </Button>
    </Box>
  );
}
