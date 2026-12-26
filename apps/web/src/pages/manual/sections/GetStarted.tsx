import { APP_NAME } from '@replypilot/shared';
import Steps from '../Steps';
import { Go, Text } from '../Text';
import Tip from '../Tip';

export default function GetStarted() {
  return (
    <>
      <Text>
        {APP_NAME} brings every Google review of your business into one inbox and drafts a reply to
        each one with AI. You read it, change what you like, and click <strong>Post reply</strong>.
        Nothing goes to Google without your approval.
      </Text>
      <Steps
        items={[
          <>
            <strong>Confirm your email</strong> with the link we sent you. It works for 48 hours.
          </>,
          <>
            <strong>Connect Google</strong> with the account that manages your Business Profile.
          </>,
          <>
            <strong>Choose your locations.</strong> Their reviews load straight away, and a draft is
            written for each recent one.
          </>,
          <>
            <strong>Set your voice</strong> in{' '}
            <Go to="/settings?tab=voice">Settings → Reply voice</Go>, so replies sound like you.
          </>,
          <>
            <strong>Open a review</strong> in your <Go to="/inbox">Inbox</Go>, check the draft and
            click <strong>Post reply</strong>.
          </>,
        ]}
      />
      <Tip>
        You need a Google account that owns or manages your Business Profile. If you don&apos;t have
        access, ask the profile&apos;s owner to add you as a manager.
      </Tip>
    </>
  );
}
