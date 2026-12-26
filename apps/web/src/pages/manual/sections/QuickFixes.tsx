import { APP_NAME } from '@replypilot/shared';
import MailRoundedIcon from '@mui/icons-material/MailRounded';
import { Box, Button, Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { CONTACT_EMAIL } from '../../../legal';
import { accentWash, useAccent } from '../parts/accents';
import Part from '../parts/Part';
import Lead from '../parts/Lead';
import Questions from '../parts/Questions';
import Go from '../parts/Go';

export default function QuickFixes() {
  return (
    <>
      <Lead>
        <strong>Something not working?</strong> Find what you see below and click it for the fix.
      </Lead>
      <Part title="Quick fixes">
        <Questions
          items={[
            { q: 'The Connect button is greyed out', a: 'Confirm your email first.' },
            {
              q: 'No email from us',
              a: (
                <>
                  Check your spam folder, then click <strong>Send again</strong> in the yellow box.
                </>
              ),
            },
            {
              q: '“No Business Profile found”',
              a: (
                <>
                  Click <strong>Use another Google account</strong>, or ask the profile&apos;s owner
                  to add you as a manager.
                </>
              ),
            },
            {
              q: "A new review isn't here yet",
              a: (
                <>
                  Click the round arrow beside <strong>Inbox</strong>. Google can take a while to
                  show a new review.
                </>
              ),
            },
            {
              q: '“This review is no longer on Google”',
              a: "The customer deleted or changed it, so there's nothing to reply to.",
            },
            {
              q: '“Needs reconnect” or “Access lost”',
              a: (
                <>
                  Open <Go to="/settings?tab=google">Settings → Google &amp; locations</Go> and
                  click <strong>Reconnect</strong>.
                </>
              ),
            },
            {
              q: '“This workspace has no active plan”',
              a: (
                <>
                  The owner chooses a plan in <Go to="/settings?tab=billing">Settings → Billing</Go>
                  .
                </>
              ),
            },
            {
              q: 'Your card was declined',
              a: (
                <>
                  Click <strong>Update card</strong>, or <strong>Pay now</strong> on the invoice.
                </>
              ),
            },
          ]}
        />
      </Part>
      <Part title="Common questions">
        <Questions
          items={[
            {
              q: 'Does it post anything without me?',
              a: (
                <>
                  No. Every reply waits for someone on your team to click{' '}
                  <strong>Post reply</strong>.
                </>
              ),
            },
            {
              q: 'Which languages can it reply in?',
              a: 'By default, the language the customer wrote in.',
            },
            {
              q: 'What do you do with my Google data?',
              a: (
                <>
                  We read your reviews and post the replies you approve. We don&apos;t sell your
                  data, use it for ads or train AI on it. The{' '}
                  <Link component={RouterLink} to="/privacy">
                    privacy policy
                  </Link>{' '}
                  has the details.
                </>
              ),
            },
            {
              q: 'Is this made by Google?',
              a: 'No. It works with your Google Business Profile, with your permission.',
            },
          ]}
        />
      </Part>
      <Contact />
    </>
  );
}

function Contact() {
  const accent = useAccent();
  return (
    <Box
      sx={(theme) => ({
        p: { xs: 3, md: 4 },
        borderRadius: '16px',
        textAlign: 'center',
        bgcolor: accentWash(theme, accent),
      })}
    >
      <Typography variant="h6" component="h3">
        Still stuck?
      </Typography>
      <Typography color="text.secondary" sx={{ mt: 0.75, mb: 2 }}>
        Tell us your workspace name and what you see. Never send card numbers by email.
      </Typography>
      <Button
        variant="contained"
        startIcon={<MailRoundedIcon />}
        href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`${APP_NAME} help`)}`}
        sx={{ overflowWrap: 'anywhere' }}
      >
        {CONTACT_EMAIL}
      </Button>
    </Box>
  );
}
