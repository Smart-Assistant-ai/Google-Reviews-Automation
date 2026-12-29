import DeleteSweepRoundedIcon from '@mui/icons-material/DeleteSweepRounded';
import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import KeyboardRoundedIcon from '@mui/icons-material/KeyboardRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import SyncRoundedIcon from '@mui/icons-material/SyncRounded';
import { Kbd } from '../../../components/ShortcutsDialog';
import StatusChip from '../../../components/StatusChip';
import inbox from '../images/inbox.webp';
import rewrite from '../images/rewrite.webp';
import InfoCards from '../parts/InfoCards';
import Lead from '../parts/Lead';
import LookupTable from '../parts/LookupTable';
import Note from '../parts/Note';
import Part from '../parts/Part';
import Picture from '../parts/Picture';
import PictureKey from '../parts/PictureKey';
import Split from '../parts/Split';
import StepList from '../parts/StepList';
import Go from '../parts/Go';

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
      <Lead>
        <strong>
          Every review lands in your <Go to="/inbox">Inbox</Go>,
        </strong>{' '}
        and each recent one already has a draft. It&apos;s in the customer&apos;s language, unless
        your <Go to="/settings?tab=voice">reply voice</Go> is set to always use English.
      </Lead>
      <Picture picture={INBOX} />
      <PictureKey
        items={[
          {
            title: 'Tabs',
            body: 'To reply is waiting, Posted is answered, Backlog is over 30 days old with no reply, and All is everything.',
          },
          {
            title: 'Search and stars',
            body: 'Find a word or a name, or show only 1–2★, 3★ or 4–5★.',
          },
          { title: 'Location', body: 'Look at one location, or all of them.' },
          { title: 'The draft', body: 'Yours to edit. Click in the box and type.' },
          { title: 'Rewrite', body: 'Has the AI change the draft for you.' },
          {
            title: 'Post reply',
            body: (
              <>
                Sends it to Google. Changed it but not ready? Click <strong>Save draft</strong>.
              </>
            ),
          },
        ]}
      />
      <Part title="Not quite right? Rewrite it">
        <Split picture={<Picture picture={REWRITE} />}>
          <StepList
            steps={[
              { title: 'Click Rewrite above the draft' },
              {
                title: 'Pick a change',
                body: 'Regenerate, shorter, more apologetic, more formal, or mention a return visit.',
              },
              {
                title: 'Read the new draft',
                body: 'Edit it if you like, then post it.',
              },
            ]}
          />
        </Split>
      </Part>
      <Part
        title="After you post"
        intro="Google checks every reply before showing it, usually within a few minutes. The label on the review says where it is."
      >
        <LookupTable
          label="What each reply status means"
          head={['Label', 'What it means']}
          rows={[
            [<StatusChip key="draft" status="draft" />, 'A draft is waiting for you to check'],
            [<StatusChip key="pending" status="pending" />, 'Sent, and Google is checking it'],
            [<StatusChip key="live" status="live" />, 'Showing under the review on Google'],
            [
              <StatusChip key="rejected" status="rejected" />,
              'Google turned it down. The reason is shown, so edit it and post again',
            ],
            [
              <StatusChip key="failed" status="failed" />,
              "It didn't reach Google. The reason is shown, so try again",
            ],
          ]}
        />
        <Note title="Changed your mind?">
          Click the pencil to edit a posted reply, or the bin to remove it from Google.
        </Note>
      </Part>
      <Part title="Good to know">
        <InfoCards
          cards={[
            {
              icon: <HistoryRoundedIcon />,
              title: 'Older reviews',
              body: (
                <>
                  Open one in <strong>Backlog</strong> and click{' '}
                  <strong>Draft reply with AI</strong>, or <strong>Write my own</strong>.
                </>
              ),
            },
            {
              icon: <StorefrontRoundedIcon />,
              title: 'Replied on Google instead?',
              body: 'Replies you add, edit or delete on Google itself show here too. If you have a draft waiting, you choose which one to keep.',
            },
            {
              icon: <EditNoteRoundedIcon />,
              title: 'Edited reviews',
              body: 'If a customer changes their review, you see the new one. If you had already replied, it says so, in case your reply no longer fits.',
            },
            {
              icon: <DeleteSweepRoundedIcon />,
              title: 'Deleted reviews',
              body: 'If a customer deletes their review on Google, it leaves your inbox at the next check.',
            },
            {
              icon: <SyncRoundedIcon />,
              title: 'Check now',
              body: (
                <>
                  The round arrow beside <strong>Inbox</strong> checks Google straight away.
                </>
              ),
            },
            {
              icon: <KeyboardRoundedIcon />,
              title: 'Shortcuts',
              body: (
                <>
                  <Kbd>j</Kbd> and <Kbd>k</Kbd> move between reviews, <Kbd>/</Kbd> searches and{' '}
                  <Kbd>?</Kbd> lists them all.
                </>
              ),
            },
          ]}
        />
      </Part>
    </>
  );
}
