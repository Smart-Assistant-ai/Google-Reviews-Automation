import { PLANS, PRICING, SALES_EMAIL } from '@replypilot/shared';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import { Accordion, AccordionDetails, AccordionSummary, Box, Typography } from '@mui/material';

export interface FaqItem {
  q: string;
  a: string;
  // Shown on the pricing page too.
  pricing?: boolean;
}

const sb = PLANS.small_business.name;

export const FAQS: FaqItem[] = [
  {
    q: 'How does the free trial work?',
    a: `You get ${PRICING.trialDays} days with every feature, and no card is needed to start. Choose a plan any time during the trial and nothing is charged until it ends. If you don't choose one, drafting and posting pause, and your reviews and replies stay where they are.`,
    pricing: true,
  },
  {
    q: 'How is the price worked out?',
    a: 'Each plan has a price for your first Google location and a lower one for each location after it. Add or remove a location whenever you like, and the price changes the same day, prorated to the day. Pay yearly and you get two months free.',
    pricing: true,
  },
  {
    q: 'Can I change plans later?',
    a: `Yes. The owner can move up or down from Settings, under Billing, at any time, and only pays the difference. A smaller plan needs to fit your team: ${sb} is for one user, so remove teammates first if you move down to it.`,
    pricing: true,
  },
  {
    q: 'Does ReplyPilot post replies without me?',
    a: 'No. ReplyPilot drafts a reply to every review and you approve each one before it goes to Google. Auto-posting by star rating, with sensitive reviews held for a person, is coming to the Growth and Scale plans, and will be off until you switch it on.',
  },
  {
    q: 'Is it safe to connect my Google Business Profile?',
    a: "You connect through Google's own sign-in. ReplyPilot uses that permission only to list your locations, read their reviews and post the replies you approve. You can disconnect any time, in Settings or from your Google Account.",
  },
  {
    q: 'What languages can it reply in?',
    a: "Replies are written in the language of the review, so a review in Spanish gets a reply in Spanish. You can also choose to always reply in English, and edit any draft before it's posted.",
  },
  {
    q: 'What does "coming soon" mean on the plans?',
    a: "These are features we are building now, such as auto-posting and review requests. They are shown under the plan they're planned for. Everything else on a plan works today.",
    pricing: true,
  },
  {
    q: 'Can I cancel any time?',
    a: 'Yes. Cancel from Settings, under Billing. Your plan runs to the end of the time already paid for, and nothing more is charged. Your reviews and replies stay in your account.',
    pricing: true,
  },
  {
    q: 'We have many locations, or we are an agency. Is there a plan for us?',
    a: `Yes, the Custom plan: your own price, contract, invoices and a dedicated contact. Write to ${SALES_EMAIL} and tell us how many locations and people you have.`,
    pricing: true,
  },
  {
    q: 'How do I pay?',
    a: "By card through Stripe's secure checkout. Your card details go to Stripe and never reach ReplyPilot. Invoices and receipts are in Settings, under Billing.",
    pricing: true,
  },
];

// Questions people ask before signing up, opened one at a time. The answers are in the page even
// while closed, and are also given to search engines in their FAQ format.
export default function Faq({ items }: { items: FaqItem[] }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
  return (
    <Box sx={{ maxWidth: 820, mx: 'auto' }}>
      {items.map((item) => (
        <Accordion
          key={item.q}
          disableGutters
          elevation={0}
          sx={{
            bgcolor: 'transparent',
            borderBottom: 1,
            borderColor: 'divider',
            '&::before': { display: 'none' },
          }}
        >
          <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />} sx={{ px: 0.5, py: 0.5 }}>
            <Typography component="h3" sx={{ fontWeight: 600 }}>
              {item.q}
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 0.5, pt: 0 }}>
            <Typography color="text.secondary" sx={{ lineHeight: 1.7 }}>
              {item.a}
            </Typography>
          </AccordionDetails>
        </Accordion>
      ))}
      <script
        type="application/ld+json"
        // Built from the text above, never from anything a visitor typed.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
    </Box>
  );
}
