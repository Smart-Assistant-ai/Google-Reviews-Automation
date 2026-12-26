import {
  CHECKOUT_OPEN_MINUTES,
  dollars,
  PLANS,
  PRICING,
  TRIAL_PLAN,
  type Plan,
} from '@replypilot/shared';
import { SHOWN_PLANS } from '../../../components/pricing/catalog';
import billing from '../images/billing.webp';
import Lead from '../parts/Lead';
import LookupTable from '../parts/LookupTable';
import Note from '../parts/Note';
import Part from '../parts/Part';
import Picture from '../parts/Picture';
import StepList from '../parts/StepList';
import Go from '../parts/Go';
import YesNo from '../parts/YesNo';

const plans = SHOWN_PLANS.map((id) => PLANS[id]);
const price = (cents: number | undefined) => (cents === undefined ? 'Contact us' : dollars(cents));
const userLimit = (users: number | null) =>
  users === null ? 'To fit your team' : users === 1 ? '1' : `Up to ${users}`;
const has = (test: (plan: Plan) => boolean) =>
  plans.map((plan) => <YesNo key={plan.name} yes={test(plan)} />);

const BILLING = {
  src: billing,
  width: 1920,
  height: 1140,
  alt: 'The Billing page during the free trial, priced for three locations',
};

export default function PlansBilling() {
  return (
    <>
      <Lead>
        <strong>Every new workspace starts with {PRICING.trialDays} days free,</strong> with
        everything in {PLANS[TRIAL_PLAN].name} and no card. The days left show under your business
        name.
      </Lead>
      <Part title="Compare the plans">
        {/* Read from the plans themselves, so the manual can't quote an old price. */}
        <LookupTable
          label="What each plan costs and includes"
          head={['Each month', ...plans.map((plan) => plan.name)]}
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
        <Note title="Pay yearly and you get two months free.">
          Features marked <strong>Coming soon</strong> on the <Go to="/pricing">pricing page</Go>{' '}
          aren&apos;t available yet.
        </Note>
      </Part>
      <Part title="Choose a plan">
        <StepList
          steps={[
            {
              title: (
                <>
                  Open <Go to="/settings?tab=billing">Settings → Billing</Go>
                </>
              ),
              body: 'Only the owner sees it.',
            },
            {
              title: 'Pick Monthly or Yearly, then choose the plan',
              body: 'The prices are already worked out for the locations you have.',
            },
            {
              title: "Pay on Stripe's secure page",
              body: `It stays open for ${CHECKOUT_OPEN_MINUTES} minutes.`,
            },
          ]}
        />
        <Picture picture={BILLING} />
        <Note kind="careful" title="When you're charged:">
          choose during the trial and nothing is charged until it ends. The one exception is right
          at the end of the trial, when a plan starts and is charged at once. The Billing page shows
          the exact date and time to choose by.
        </Note>
      </Part>
      <Part title="After you subscribe">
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
        <Note kind="info" title="Adding or removing a location">
          changes your price straight away, worked out to the day. If your trial or plan ends, you
          can still read everything, but replies can&apos;t be drafted or posted until you choose a
          plan.
        </Note>
      </Part>
    </>
  );
}
