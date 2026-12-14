import { APP_NAME, PRICING } from '@replypilot/shared';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';
import { CONTACT_EMAIL } from '../../../legal';
import { SectionTitle } from '../../../components/Page';

export const HELP_ID = 'billing-help';

function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5, '& li': { mb: 0.75 } }}>
      {items.map((item, i) => (
        <Typography component="li" variant="body2" color="text.secondary" key={i}>
          {item}
        </Typography>
      ))}
    </Box>
  );
}

const Body = ({ children }: { children: ReactNode }) => (
  <Typography variant="body2" color="text.secondary" component="div">
    {children}
  </Typography>
);

// Answers to what owners most often get stuck on with billing, so most never need to write in.
const TOPICS: { id: string; title: string; body: ReactNode }[] = [
  {
    id: 'declined',
    title: 'My payment failed or my card was declined',
    body: (
      <Stack spacing={1.5}>
        <Body>The bank decides, and the usual reasons are:</Body>
        <Bullets
          items={[
            'Not enough funds or credit on the card.',
            'The card has expired, or the bank issued a new number.',
            'The bank blocked an online, recurring or international charge. Ask it to allow the charge, then try again.',
            'The bank wanted the charge approved in its app or by text, and it timed out.',
          ]}
        />
        <Body>
          Stripe tries again over the next few days, and drafting carries on meanwhile. To settle it
          now, press Pay now on the failed invoice, or Update card and the next try uses the new
          one. If the bank keeps declining, a different card is usually quickest.
        </Body>
      </Stack>
    ),
  },
  {
    id: 'invoices',
    title: 'Where do I find invoices and receipts?',
    body: (
      <Body>
        Every invoice is under Billing history, with its PDF, and Export CSV downloads the list for
        your accounts. Stripe also emails a receipt after each payment to the address under Your
        plan; change it, or add your company name, address or tax ID, in Manage on Stripe, under
        Billing information. Changes there show on invoices from then on.
      </Body>
    ),
  },
  {
    id: 'price',
    title: 'How is my price worked out?',
    body: (
      <Body>
        By your plan and the locations you have connected: each plan has a price for the first
        location and a lower one for each more, and paying yearly gets two months free. Connect or
        remove a location and the price changes straight away, or within minutes if Stripe can't be
        reached just then, prorated to the day, so a location added mid-month costs only the rest of
        that month. That shows as a Plan change on the next invoice.
      </Body>
    ),
  },
  {
    id: 'trial',
    title: 'Will I be charged during the free trial?',
    body: (
      <Body>
        No. Choose a plan whenever you like and the first charge waits for the end of the{' '}
        {PRICING.trialDays}-day trial; you&apos;ll see a $0 invoice until then. The one exception is
        the trial&apos;s last two days, when a plan chosen starts, and is charged, at once.
        Switching between monthly and yearly during the trial keeps the trial.
      </Body>
    ),
  },
  {
    id: 'switch',
    title: 'How do I change plan, or switch between monthly and yearly?',
    body: (
      <Body>
        Choose a plan under Change plan, or use Switch to yearly or Switch to monthly under Your
        plan, and confirm the new price. Moving to a bigger or smaller plan adds or takes off the
        difference on your next invoice, prorated to the day. Moving between monthly and yearly is
        charged straight away, less what is left of the time already paid. During the free trial
        nothing is charged until it ends. A plan with fewer users than your team can&apos;t be
        chosen until people are removed under Team.
      </Body>
    ),
  },
  {
    id: 'cancel',
    title: 'What happens if I cancel?',
    body: (
      <Body>
        The plan runs to the end of the time already paid for, or of the free trial, and nothing
        more is charged. After that you can still sign in and read everything, but replies
        can&apos;t be drafted or posted. Until the end date, Keep my plan undoes the cancellation.
        After it, choose a plan again whenever you like; your reviews, replies and settings are
        kept.
      </Body>
    ),
  },
  {
    id: 'refund',
    title: 'Can I get a refund?',
    body: (
      <Body>
        As our Terms say, payments aren&apos;t refundable except where the law requires. If you
        think you were charged by mistake, write to us and we&apos;ll look into it. A refund shows
        against its invoice under Billing history, and banks usually take 5 to 10 days to return it.
      </Body>
    ),
  },
];

export default function BillingHelp() {
  return (
    <Stack spacing={1.5} id={HELP_ID} sx={{ scrollMarginTop: 80 }}>
      <SectionTitle>Billing help</SectionTitle>
      <Box>
        {TOPICS.map((topic) => (
          <Accordion
            key={topic.id}
            disableGutters
            variant="outlined"
            sx={{
              '&:not(:last-of-type)': { borderBottom: 0 },
              '&::before': { display: 'none' },
            }}
          >
            <AccordionSummary
              expandIcon={<ExpandMoreRoundedIcon />}
              aria-controls={`${HELP_ID}-${topic.id}`}
              id={`${HELP_ID}-${topic.id}-title`}
            >
              <Typography variant="body2" fontWeight={500}>
                {topic.title}
              </Typography>
            </AccordionSummary>
            <AccordionDetails id={`${HELP_ID}-${topic.id}`}>{topic.body}</AccordionDetails>
          </Accordion>
        ))}
      </Box>
      <Typography variant="body2" color="text.secondary">
        Still stuck? Email{' '}
        <Link href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`${APP_NAME} billing`)}`}>
          {CONTACT_EMAIL}
        </Link>{' '}
        with your workspace name. Never send card numbers by email.
      </Typography>
    </Stack>
  );
}
