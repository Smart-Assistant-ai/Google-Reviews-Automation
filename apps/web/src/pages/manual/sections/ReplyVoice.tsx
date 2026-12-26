import { plansWith } from '@replypilot/shared';
import Figure from '../Figure';
import voice from '../images/voice.webp';
import LookupTable from '../LookupTable';
import { Go, Text } from '../Text';
import Tip from '../Tip';

const VOICE = {
  src: voice,
  width: 1920,
  height: 1140,
  alt: 'The Reply voice settings',
};

export default function ReplyVoice() {
  return (
    <>
      <Text>
        Set your voice once in <Go to="/settings?tab=voice">Settings → Reply voice</Go>, and every
        new draft follows it. Click <strong>Save voice</strong> when you&apos;re done.
      </Text>
      <Figure picture={VOICE} />
      <LookupTable
        label="Reply voice settings"
        head={['Setting', 'What it does']}
        rows={[
          [
            'Tone',
            <>
              <strong>Warm</strong>, <strong>Professional</strong> or <strong>Playful</strong>
            </>,
          ],
          ['Business name', 'The name replies use for your business'],
          ['Owner / manager name', 'Who the reply comes from'],
          ['Sign-off', 'Added at the end of every reply'],
          ['Reply language', "Match the reviewer's language, or always English"],
          ['Things to mention when natural', 'Details worth adding, such as free parking'],
          ['Never mention', 'Words and topics to leave out'],
        ]}
      />
      <Text>
        <strong>A voice for each location:</strong> choose the location under{' '}
        <strong>Voice for</strong>. This comes with the {plansWith('voicePerLocation')}.
      </Text>
      <Tip>
        A new voice applies to new drafts. To refresh one that&apos;s already written, open it and
        choose <strong>Rewrite → Regenerate</strong>.
      </Tip>
    </>
  );
}
