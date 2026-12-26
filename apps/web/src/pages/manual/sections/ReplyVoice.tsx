import { plansWith } from '@replypilot/shared';
import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import BlockRoundedIcon from '@mui/icons-material/BlockRounded';
import DrawRoundedIcon from '@mui/icons-material/DrawRounded';
import AddCommentRoundedIcon from '@mui/icons-material/AddCommentRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import TranslateRoundedIcon from '@mui/icons-material/TranslateRounded';
import voice from '../images/voice.webp';
import Examples from '../parts/Examples';
import InfoCards from '../parts/InfoCards';
import Lead from '../parts/Lead';
import Note from '../parts/Note';
import Part from '../parts/Part';
import Picture from '../parts/Picture';
import Go from '../parts/Go';

const VOICE = {
  src: voice,
  width: 1920,
  height: 1140,
  alt: 'The Reply voice settings',
};

export default function ReplyVoice() {
  return (
    <>
      <Lead>
        <strong>Set your voice once, and every new draft follows it.</strong> It&apos;s in{' '}
        <Go to="/settings?tab=voice">Settings → Reply voice</Go>. Click <strong>Save voice</strong>{' '}
        when you&apos;re done.
      </Lead>
      <Part title="Pick a tone">
        <Examples
          review="Great service, but the wait was a bit long."
          replies={[
            {
              label: 'Warm',
              text: "Thank you so much, Sam! We're really glad you enjoyed the service, and we're sorry about the wait. We'd love to see you again soon.",
            },
            {
              label: 'Professional',
              text: 'Thank you for your feedback, Sam. We are pleased you liked the service, and we are working to shorten the wait.',
            },
            {
              label: 'Playful',
              text: "Thanks, Sam! Great service? Our favourite words. Long wait? Not so much, and we're on it. See you next time!",
            },
          ]}
        />
      </Part>
      <Part title="Add the details">
        <InfoCards
          columns={3}
          cards={[
            {
              icon: <StorefrontRoundedIcon />,
              title: 'Business name',
              body: 'The name replies use for your business.',
            },
            {
              icon: <BadgeRoundedIcon />,
              title: 'Owner / manager name',
              body: 'Who the reply comes from.',
            },
            {
              icon: <DrawRoundedIcon />,
              title: 'Sign-off',
              body: 'Added at the end of every reply.',
            },
            {
              icon: <TranslateRoundedIcon />,
              title: 'Reply language',
              body: "Match the reviewer's language, or always English.",
            },
            {
              icon: <AddCommentRoundedIcon />,
              title: 'Things to mention',
              body: 'Details worth adding when they fit, such as free parking.',
            },
            {
              icon: <BlockRoundedIcon />,
              title: 'Never mention',
              body: 'Words and topics to leave out.',
            },
          ]}
        />
        <Picture picture={VOICE} />
      </Part>
      <Note title="Already have a draft?">
        A new voice applies to new drafts. To refresh an old one, open it and choose{' '}
        <strong>Rewrite → Regenerate</strong>.
      </Note>
      <Note kind="info" title="A voice for each location:">
        choose the location under <strong>Voice for</strong>. This comes with the{' '}
        {plansWith('voicePerLocation')}.
      </Note>
    </>
  );
}
