import { Kbd } from '../../../components/ShortcutsDialog';
import Bullets from '../Bullets';
import Figure from '../Figure';
import inbox from '../images/inbox.webp';
import rewrite from '../images/rewrite.webp';
import LookupTable from '../LookupTable';
import Steps from '../Steps';
import { Go, Subtitle, Text } from '../Text';

const INBOX = {
  src: inbox,
  width: 1920,
  height: 1140,
  alt: 'The Inbox, with six numbered parts explained below',
};

const REWRITE = {
  src: rewrite,
  width: 960,
  height: 740,
  alt: 'The Rewrite menu open on a draft',
};

export default function InboxReplies() {
  return (
    <>
      <Text>
        Every review lands in your <Go to="/inbox">Inbox</Go>, and each recent one already has a
        draft in the customer&apos;s own language.
      </Text>
      <Figure picture={INBOX} />
      <Steps
        items={[
          <>
            <strong>The tabs</strong> sort your reviews. <strong>To reply</strong> is what&apos;s
            waiting, <strong>Posted</strong> is answered, <strong>Backlog</strong> is older than 30
            days with no reply, and <strong>All</strong> is everything.
          </>,
          <>
            <strong>Search and stars</strong> narrow the list. Search a word or a name, or pick
            1–2★, 3★ or 4–5★.
          </>,
          <>
            <strong>Location</strong> shows one location, or all of them.
          </>,
          <>
            <strong>The draft</strong> is yours to edit. Click in the box and type.
          </>,
          <>
            <strong>Rewrite</strong> changes it for you: regenerate, shorter, more apologetic, more
            formal, or mention a return visit.
          </>,
          <>
            <strong>Post reply</strong> sends it to Google. Changed the words but not ready to post?
            Click <strong>Save draft</strong>.
          </>,
        ]}
      />
      <Figure picture={REWRITE} />
      <Subtitle>What happens after you post</Subtitle>
      <Text>Google checks every reply before showing it, usually within a few minutes.</Text>
      <LookupTable
        label="What each reply status means"
        head={['Status', 'What it means']}
        rows={[
          ['Draft ready', 'A draft is waiting for you to check'],
          ['Google reviewing', 'Sent, and Google is checking it'],
          ['Live', 'Showing under the review on Google'],
          [
            'Rejected by Google',
            'Google turned it down. The reason is shown, so edit it and post again',
          ],
          ['Failed to post', "It didn't reach Google. The reason is shown, so try again"],
        ]}
      />
      <Text>
        To change a posted reply, click the pencil. To remove it from Google, click the bin.
      </Text>
      <Subtitle>Good to know</Subtitle>
      <Bullets
        items={[
          <>
            <strong>Older reviews:</strong> open one in <strong>Backlog</strong> and click{' '}
            <strong>Draft reply with AI</strong>, or <strong>Write my own</strong>.
          </>,
          <>
            <strong>Deleted reviews:</strong> if a customer deletes their review on Google, it
            leaves your inbox at the next check.
          </>,
          <>
            <strong>Check now:</strong> the round arrow beside <strong>Inbox</strong> checks Google
            straight away.
          </>,
          <>
            <strong>Shortcuts:</strong> press <Kbd>j</Kbd> and <Kbd>k</Kbd> to move between reviews,{' '}
            <Kbd>/</Kbd> to search and <Kbd>?</Kbd> to see them all.
          </>,
        ]}
      />
    </>
  );
}
