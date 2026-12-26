import { APP_NAME } from '@replypilot/shared';
import { Link } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { CONTACT_EMAIL } from '../../../legal';
import Bullets from '../Bullets';
import LookupTable from '../LookupTable';
import { Go, Subtitle, Text } from '../Text';

export default function QuickFixes() {
  return (
    <>
      <LookupTable
        label="Common problems and what to do"
        head={['What you see', 'What to do']}
        rows={[
          ['The Connect button is greyed out', 'Confirm your email first'],
          [
            'No email from us',
            <>
              Check your spam folder, then click <strong>Send again</strong> in the yellow box
            </>,
          ],
          [
            '“No Business Profile found”',
            <>
              Click <strong>Use another Google account</strong>, or ask the profile&apos;s owner to
              add you as a manager
            </>,
          ],
          [
            "A new review isn't here yet",
            <>
              Click the round arrow beside <strong>Inbox</strong>. Google can take a while to show a
              new review
            </>,
          ],
          [
            '“This review is no longer on Google”',
            "The customer deleted or changed it, so there's nothing to reply to",
          ],
          [
            '“Needs reconnect” or “Access lost”',
            <>
              Open <Go to="/settings?tab=google">Settings → Google &amp; locations</Go> and click{' '}
              <strong>Reconnect</strong>
            </>,
          ],
          [
            '“This workspace has no active plan”',
            <>
              The owner chooses a plan in <Go to="/settings?tab=billing">Settings → Billing</Go>
            </>,
          ],
          [
            'Your card was declined',
            <>
              Click <strong>Update card</strong>, or <strong>Pay now</strong> on the invoice
            </>,
          ],
        ]}
      />
      <Subtitle>Common questions</Subtitle>
      <Bullets
        items={[
          <>
            <strong>Does it post anything without me?</strong> No. Every reply waits for someone on
            your team to click <strong>Post reply</strong>.
          </>,
          <>
            <strong>Which languages can it reply in?</strong> By default, the language the customer
            wrote in.
          </>,
          <>
            <strong>What do you do with my Google data?</strong> We read your reviews and post the
            replies you approve. We don&apos;t sell your data, use it for ads or train AI on it. The{' '}
            <Link component={RouterLink} to="/privacy" target="_blank">
              privacy policy
            </Link>{' '}
            has the details.
          </>,
          <>
            <strong>Is this made by Google?</strong> No. It works with your Google Business Profile,
            with your permission.
          </>,
        ]}
      />
      <Text>
        Still stuck? Email{' '}
        <Link href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`${APP_NAME} help`)}`}>
          {CONTACT_EMAIL}
        </Link>{' '}
        with your workspace name. Never send card numbers by email.
      </Text>
    </>
  );
}
