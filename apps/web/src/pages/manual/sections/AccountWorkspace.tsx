import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LockResetRoundedIcon from '@mui/icons-material/LockResetRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import SwapHorizRoundedIcon from '@mui/icons-material/SwapHorizRounded';
import InfoCards from '../parts/InfoCards';
import Lead from '../parts/Lead';
import LookupTable from '../parts/LookupTable';
import Note from '../parts/Note';
import Part from '../parts/Part';
import Go from '../parts/Go';

export default function AccountWorkspace() {
  return (
    <>
      <Lead>
        <strong>Your account is you, and your workspace is the business.</strong> You can be in more
        than one workspace with the same account.
      </Lead>
      <InfoCards
        columns={3}
        cards={[
          {
            icon: <PersonRoundedIcon />,
            title: 'Your name or password',
            body: (
              <>
                Change them in <Go to="/settings?tab=account">Settings → Your account</Go>.
              </>
            ),
          },
          {
            icon: <LockResetRoundedIcon />,
            title: 'Forgotten password',
            body: (
              <>
                Click <strong>Forgot your password?</strong> on the log in page. The link works for
                1 hour.
              </>
            ),
          },
          {
            icon: <LogoutRoundedIcon />,
            title: 'Log out everywhere',
            body: (
              <>
                <strong>Your account → Log out on all devices</strong>.
              </>
            ),
          },
          {
            icon: <StorefrontRoundedIcon />,
            title: 'Business name',
            body: (
              <>
                The owner and admins change it in{' '}
                <Go to="/settings?tab=workspace">Settings → Workspace</Go>.
              </>
            ),
          },
          {
            icon: <DarkModeRoundedIcon />,
            title: 'Light or dark',
            body: 'Click the moon or sun icon beside your name, bottom left.',
          },
          {
            icon: <SwapHorizRoundedIcon />,
            title: 'Switch workspace',
            body: 'Click your business name at the top left.',
          },
        ]}
      />
      <Part title="Leaving">
        <LookupTable
          label="Deleting an account or a workspace"
          head={['To do this', 'Where']}
          rows={[
            [
              'Delete your account',
              <>
                <strong>Your account → Delete account</strong>
              </>,
            ],
            [
              'Delete a workspace',
              <>
                <strong>Workspace → Delete workspace</strong>, for the owner only
              </>,
            ],
          ]}
        />
        <Note kind="careful" title="This can't be undone.">
          If other people use your workspace, hand it over before you delete your account. Replies
          already on Google stay there.
        </Note>
      </Part>
    </>
  );
}
