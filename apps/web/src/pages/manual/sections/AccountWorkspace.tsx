import LookupTable from '../LookupTable';
import { Go, Text } from '../Text';

export default function AccountWorkspace() {
  return (
    <>
      <Text>
        Your own details are in <Go to="/settings?tab=account">Settings → Your account</Go>. The
        business name is in <Go to="/settings?tab=workspace">Settings → Workspace</Go>, for the
        owner and admins.
      </Text>
      <LookupTable
        label="Changing your account and workspace"
        head={['To do this', 'Where']}
        rows={[
          ['Change your name or password', <strong key="name">Your account</strong>],
          [
            'Reset a forgotten password',
            <>
              <strong>Forgot your password?</strong> on the log in page. The link works for 1 hour
            </>,
          ],
          ['Log out everywhere', <strong key="out">Your account → Log out on all devices</strong>],
          ['Rename your workspace', <strong key="rename">Workspace</strong>],
          ['Switch between light and dark', 'The moon or sun icon beside your name, bottom left'],
          [
            'Delete your account',
            <>
              <strong>Your account → Delete account</strong>. If other people use your workspace,
              hand it over first
            </>,
          ],
          [
            'Delete a workspace',
            <>
              <strong>Workspace → Delete workspace</strong> (owner only). This can&apos;t be undone.
              Replies already on Google stay there
            </>,
          ],
        ]}
      />
    </>
  );
}
