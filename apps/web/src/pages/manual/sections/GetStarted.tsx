import { APP_NAME } from '@replypilot/shared';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import InboxRoundedIcon from '@mui/icons-material/InboxRounded';
import InsightsRoundedIcon from '@mui/icons-material/InsightsRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import InfoCards from '../parts/InfoCards';
import Lead from '../parts/Lead';
import Note from '../parts/Note';
import Part from '../parts/Part';
import Split from '../parts/Split';
import StepList from '../parts/StepList';
import Go from '../parts/Go';
import WatchDemo from '../parts/WatchDemo';

export default function GetStarted() {
  return (
    <>
      <Lead>
        <strong>{APP_NAME} brings every Google review into one inbox</strong> and drafts a reply to
        each one with AI. You check it, change what you like, and click <strong>Post reply</strong>.
      </Lead>
      <InfoCards
        columns={4}
        cards={[
          {
            icon: <InboxRoundedIcon />,
            title: 'One inbox',
            body: 'Reviews from all your locations, in one list.',
          },
          {
            icon: <AutoAwesomeRoundedIcon />,
            title: 'Replies in your voice',
            body: "A draft for each recent review, in the customer's language.",
          },
          {
            icon: <VerifiedUserRoundedIcon />,
            title: 'You approve',
            body: 'Nothing goes to Google until you post it.',
          },
          {
            icon: <InsightsRoundedIcon />,
            title: 'Clear numbers',
            body: 'Your rating, your speed and what customers say.',
          },
        ]}
      />
      <Part title="Five steps to your first reply">
        <Split picture={<WatchDemo />}>
          <StepList
            steps={[
              {
                title: 'Confirm your email',
                body: 'Click the link we sent you. It works for 48 hours.',
              },
              {
                title: 'Connect Google',
                body: 'Sign in with the account that manages your Business Profile.',
              },
              {
                title: 'Choose your locations',
                body: 'Their reviews load straight away, and drafts are written for the recent ones.',
              },
              {
                title: 'Set your voice',
                body: (
                  <>
                    Pick a tone and a sign-off in{' '}
                    <Go to="/settings?tab=voice">Settings → Reply voice</Go>.
                  </>
                ),
              },
              {
                title: 'Post your first reply',
                body: (
                  <>
                    Open a review in your <Go to="/inbox">Inbox</Go>, check the draft and click{' '}
                    <strong>Post reply</strong>.
                  </>
                ),
              },
            ]}
          />
        </Split>
      </Part>
      <Note kind="info" title="Before you start:">
        you need a Google account that owns or manages your Business Profile. If you don&apos;t have
        access, ask the profile&apos;s owner to add you as a manager.
      </Note>
    </>
  );
}
