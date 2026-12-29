import locations from '../images/locations.webp';
import Lead from '../parts/Lead';
import LookupTable from '../parts/LookupTable';
import Note from '../parts/Note';
import Part from '../parts/Part';
import Picture from '../parts/Picture';
import Split from '../parts/Split';
import StepList from '../parts/StepList';
import Go from '../parts/Go';

const LOCATIONS = {
  src: locations,
  width: 880,
  height: 846,
  alt: 'Choosing the locations to look after',
};

export default function GoogleLocations() {
  return (
    <>
      <Lead>
        <strong>Connect once, and your reviews arrive by themselves.</strong> We check Google every
        15 minutes, and again whenever you open or come back to the app.
      </Lead>
      <Split picture={<Picture picture={LOCATIONS} />}>
        <StepList
          steps={[
            {
              title: 'Click Connect Google Business Profile',
              body: "It opens Google's own sign-in page.",
            },
            {
              title: 'Sign in and allow access',
              body: 'Use the account that manages your Business Profile.',
            },
            {
              title: 'Tick the locations to look after',
              body: (
                <>
                  Or click <strong>Choose all</strong>. Your price follows the number you choose.
                </>
              ),
            },
            {
              title: 'Click Manage these locations',
              body: 'Your inbox opens, and the reviews start to load.',
            },
          ]}
        />
      </Split>
      <Note kind="info" title="What we use the permission for:">
        to list your locations, read their reviews, and post, edit or delete the replies you
        approve. Nothing else.
      </Note>
      <Part
        title="Change it later"
        intro={
          <>
            Open <Go to="/settings?tab=google">Settings → Google &amp; locations</Go>. The owner and
            admins can do this.
          </>
        }
      >
        <LookupTable
          label="Changing Google accounts and locations"
          head={['To do this', 'Click']}
          rows={[
            ['Connect another Google account', <strong key="add">Add a Google account</strong>],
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
            ['Check every review again now', <strong key="sync">Sync all now</strong>],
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
      </Part>
    </>
  );
}
