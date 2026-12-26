import Figure from '../Figure';
import locations from '../images/locations.webp';
import LookupTable from '../LookupTable';
import { Go, Subtitle, Text } from '../Text';

const LOCATIONS = {
  src: locations,
  width: 880,
  height: 846,
  alt: 'Choosing the locations to look after',
};

export default function GoogleLocations() {
  return (
    <>
      <Text>
        Click <strong>Connect Google Business Profile</strong> and sign in on Google&apos;s own
        page. We use that permission only to list your locations, read their reviews, and post, edit
        or delete the replies you approve.
      </Text>
      <Text>
        Then tick the locations to look after, or click <strong>Choose all</strong>, and click{' '}
        <strong>Manage these locations</strong>. Your price follows the number you choose.
      </Text>
      <Figure picture={LOCATIONS} />
      <Subtitle>Change it later</Subtitle>
      <Text>
        Open <Go to="/settings?tab=google">Settings → Google &amp; locations</Go>. The owner and
        admins can do this.
      </Text>
      <LookupTable
        label="Changing Google accounts and locations"
        head={['To do this', 'Click']}
        rows={[
          ['Connect another Google account', <strong key="a">Add a Google account</strong>],
          [
            'Look after more locations',
            <>
              <strong>Choose more locations</strong>, tick them, then{' '}
              <strong>Add these locations</strong>
            </>,
          ],
          [
            'Stop looking after one',
            <>
              <strong>Stop managing</strong> next to it
            </>,
          ],
          ['Check for new reviews now', <strong key="s">Sync all now</strong>],
          [
            'Fix an account marked “Needs reconnect”',
            <>
              <strong>Reconnect</strong>, then sign in to Google again
            </>,
          ],
          [
            'Remove a Google account',
            <>
              <strong>Disconnect</strong>. Replies already on Google stay there
            </>,
          ],
        ]}
      />
      <Text>We check Google for new reviews every 15 minutes by ourselves.</Text>
    </>
  );
}
