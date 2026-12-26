import {
  CHECKOUT_OPEN_MINUTES,
  dollars,
  PLANS,
  PRICING,
  TRIAL_PLAN,
  type Plan,
} from '@replypilot/shared';
import { SHOWN_PLANS } from '../../../components/pricing/catalog';
import Figure from '../Figure';
import billing from '../images/billing.webp';
import LookupTable from '../LookupTable';
import Steps from '../Steps';
import { Go, Subtitle, Text } from '../Text';

const plans = SHOWN_PLANS.map((id) => PLANS[id]);
const price = (cents: number | undefined) => (cents === undefined ? 'Contact us' : dollars(cents));
const userLimit = (users: number | null) =>
  users === null ? 'To fit your team' : users === 1 ? '1' : `Up to ${users}`;
const has = (test: (plan: Plan) => boolean) => plans.map((plan) => (test(plan) ? 'Yes' : 'No'));

const BILLING = {
  src: billing,
  width: 1920,
  height: 1140,
  alt: 'The Billing page during the free trial, priced for three locations',
};

export default function PlansBilling() {
  return (
    <>
      <Text>
        Every new workspace starts with {PRICING.trialDays} days free, with everything in{' '}
        {PLANS[TRIAL_PLAN].name} and no card. The days left show under your business name.
      </Text>
      {/* Read from the plans themselves, so the guide can't quote an old price. */}
      <LookupTable
        label="What each plan costs and includes"
        head={['Each month', ...plans.map((plan) => plan.name)]}
        minWidth={620}
        rows={[
          ['First location', ...plans.map((plan) => price(plan.rates?.month.first))],
          ['Each extra location', ...plans.map((plan) => price(plan.rates?.month.extra))],
          ['Users', ...plans.map((plan) => userLimit(plan.users))],
          ['AI drafts, posting, one inbox, ratings', ...has(() => true)],
          ['A voice for each location', ...has((plan) => plan.voicePerLocation)],
          ['How reviews feel, and topics', ...has((plan) => plan.sentiment)],
          ['Activity log', ...has((plan) => plan.activityLog)],
          ['Report downloads', ...has((plan) => plan.reportDownloads)],
        ]}
      />
      <Text>
        Pay yearly and you get two months free. Features marked <strong>Coming soon</strong> on the
        pricing page aren&apos;t available yet.
      </Text>
      <Subtitle>Choose a plan</Subtitle>
      <Steps
        items={[
          <>
            Open <Go to="/settings?tab=billing">Settings → Billing</Go>. Only the owner sees it.
          </>,
          <>
            Pick <strong>Monthly</strong> or <strong>Yearly</strong>, then choose the plan.
          </>,
          <>
            Pay on Stripe&apos;s secure page, which stays open for {CHECKOUT_OPEN_MINUTES} minutes.
          </>,
        ]}
      />
      <Figure picture={BILLING} />
      <Text>
        Choose during the trial and nothing is charged until the trial ends. The one exception is
        its last two days, when a plan starts and is charged at once. The Billing page shows the
        exact cut-off.
      </Text>
      <Subtitle>After you subscribe</Subtitle>
      <LookupTable
        label="Changing your plan"
        head={['To do this', 'In Settings → Billing']}
        rows={[
          [
            'Move to another plan',
            <>
              Choose it under <strong>Change plan</strong>
            </>,
          ],
          [
            'Pay monthly or yearly instead',
            <>
              <strong>Switch to yearly</strong> or <strong>Switch to monthly</strong>
            </>,
          ],
          ['Use a different card', <strong key="card">Update card</strong>],
          [
            'Get an invoice',
            <>
              Open it under <strong>Billing history</strong>
            </>,
          ],
          [
            'Stop your plan',
            <>
              <strong>Cancel plan</strong>. It runs to the end of the time you&apos;ve paid for
            </>,
          ],
          [
            'Undo a cancellation',
            <>
              <strong>Keep my plan</strong>, before the end date
            </>,
          ],
        ]}
      />
      <Text>
        Add or remove a location and your price changes straight away, worked out to the day. If
        your trial or plan ends, you can still read everything, but replies can&apos;t be drafted or
        posted until you choose a plan.
      </Text>
    </>
  );
}
