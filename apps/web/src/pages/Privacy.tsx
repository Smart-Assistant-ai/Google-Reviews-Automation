import { APP_NAME } from '@replypilot/shared';
import { Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { LegalPage, Section } from '../components/PublicLayout';
import { COMPANY, CONTACT_EMAIL, LEGAL_UPDATED } from '../legal';

// Google's verification asks for a policy that says how the app accesses, uses, stores and shares
// Google user data, matching what the app really does. Change it whenever that changes.
export default function Privacy() {
  const mail = <Link href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</Link>;
  return (
    <LegalPage title="Privacy policy" updated={LEGAL_UPDATED}>
      <Typography>
        {APP_NAME} is a service from {COMPANY} (&ldquo;we&rdquo;, &ldquo;us&rdquo;). It helps
        businesses answer the reviews on their Google Business Profile. This policy explains what
        information {APP_NAME} collects, how we use it, and the choices you have. Questions go to{' '}
        {mail}.
      </Typography>

      <Section title="1. Information you give us">
        <ul>
          <li>
            Your account: your email address, your name if you add one, and your password, which we
            store only as a one-way hash. If you sign in with Google, we receive your Google
            account&apos;s email address and name.
          </li>
          <li>
            Your workspace: your business name, the reply voice you set (tone and sign-off), and the
            email addresses of colleagues you invite.
          </li>
          <li>The drafts and replies you write or edit in {APP_NAME}.</li>
          <li>
            If you subscribe: the billing name, email address and address you give, and the plan you
            choose. Card details go straight to our payment provider, Stripe. We never see or store
            them.
          </li>
        </ul>
      </Section>

      <Section title="2. Information we receive from Google">
        <Typography>
          When you connect a Google Business Profile, Google asks you to let {APP_NAME} manage it
          (the <code>business.manage</code> permission). With your permission, we receive:
        </Typography>
        <ul>
          <li>the email address of the Google account you connected;</li>
          <li>
            the Business Profile accounts and locations it manages, with their names and addresses;
          </li>
          <li>
            the reviews on the locations you choose: the reviewer&apos;s name and profile photo link
            as Google shows them, the star rating, the review text and photos, the dates, and any
            reply already posted;
          </li>
          <li>
            access tokens from Google, which we store encrypted and use only to act on your profile
            for you.
          </li>
        </ul>
      </Section>

      <Section title="3. How we use Google user data">
        <Typography>
          We use the data we receive from Google only to provide {APP_NAME} to you:
        </Typography>
        <ul>
          <li>to show your reviews in your inbox and your dashboard;</li>
          <li>to draft replies to your reviews with AI, for you to check and change;</li>
          <li>
            to post, edit or delete a reply on Google when you or a colleague in your workspace
            choose to. {APP_NAME} never posts a reply nobody approved;
          </li>
          <li>
            to show you when Google publishes or turns down a reply, and to tell you, in {APP_NAME}{' '}
            and by email, when access needs fixing.
          </li>
        </ul>
        <Typography>
          We don&apos;t sell Google user data, use it for advertising, or use it to train AI models,
          ours or anyone else&apos;s. Our staff can see it only when you ask us for help, when it is
          needed for security, or when the law requires it.
        </Typography>
        <Typography>
          {APP_NAME}&apos;s use and transfer to any other app of information received from Google
          APIs will adhere to the{' '}
          <Link
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noopener"
          >
            Google API Services User Data Policy
          </Link>
          , including the Limited Use requirements.
        </Typography>
      </Section>

      <Section title="4. AI drafting">
        <Typography>
          To draft a reply, we send the review (its text, rating and the reviewer&apos;s name), your
          reply voice settings and a few of your recent replies to our AI provider, OpenAI. OpenAI
          processes this only to return the draft, under terms that don&apos;t allow it to train its
          models on that data. The AI writes reply text only, and never creates or edits images.
          Drafts are suggestions: please read each one before you post it.
        </Typography>
      </Section>

      <Section title="5. Who else processes your information">
        <Typography>
          We share information only with the providers that run {APP_NAME} for us:
        </Typography>
        <ul>
          <li>Amazon Web Services, which hosts our servers and database;</li>
          <li>Cloudflare, which carries traffic to our site;</li>
          <li>OpenAI, which drafts replies as described above;</li>
          <li>Resend, which sends our emails, such as password resets and invitations;</li>
          <li>Stripe, which takes payments and keeps card details;</li>
          <li>Sentry, which receives error reports so we can fix problems;</li>
          <li>Google, when we post or change replies on your Business Profile for you.</li>
        </ul>
        <Typography>
          We may also share information if the law requires it, or with a buyer if our business is
          sold, under this same policy.
        </Typography>
      </Section>

      <Section title="6. How long we keep it">
        <ul>
          <li>
            Review content from Google is refreshed while you stay connected. Content Google no
            longer gives us is removed within 30 days of when we last received it.
          </li>
          <li>
            When you disconnect a Google account, we delete its locations, reviews and replies from{' '}
            {APP_NAME}. Unless another of your workspaces still uses that Google account, we also
            ask Google to cancel our access.
          </li>
          <li>
            When you delete your account, we remove your personal details and any workspace only you
            belong to. We keep a record that the account existed, without your name or email, for
            security.
          </li>
          <li>Replies already posted on Google stay on Google until you delete them there.</li>
          <li>
            Invoices and payment records stay with us and Stripe for as long as tax and accounting
            law requires, even after you delete your account.
          </li>
        </ul>
      </Section>

      <Section title="7. Security">
        <Typography>
          Traffic to {APP_NAME} is encrypted with HTTPS. Google access tokens are encrypted in our
          database, passwords are stored only as hashes, and every action that changes your profile
          is recorded in your workspace&apos;s activity log.
        </Typography>
      </Section>

      <Section title="8. Cookies">
        <Typography>
          We use only the cookies {APP_NAME} needs to keep you signed in and to secure the Google
          sign-in step. We don&apos;t use advertising or tracking cookies. Our pages load fonts from
          Google Fonts.
        </Typography>
      </Section>

      <Section title="9. Your choices">
        <ul>
          <li>
            Disconnect a Google account at any time in Settings, or remove {APP_NAME}&apos;s access
            from your{' '}
            <Link href="https://myaccount.google.com/permissions" target="_blank" rel="noopener">
              Google Account permissions
            </Link>
            .
          </li>
          <li>Delete your account in Settings, under Account.</li>
          <li>Ask us for a copy of your information, or to correct or delete it, at {mail}.</li>
        </ul>
      </Section>

      <Section title="10. Children">
        <Typography>
          {APP_NAME} is for businesses and isn&apos;t meant for anyone under 16.
        </Typography>
      </Section>

      <Section title="11. Changes">
        <Typography>
          If we change this policy, we&apos;ll update the date above, and tell you by email or in
          the app before a significant change takes effect. See also our{' '}
          <Link component={RouterLink} to="/terms">
            terms of service
          </Link>
          .
        </Typography>
      </Section>
    </LegalPage>
  );
}
