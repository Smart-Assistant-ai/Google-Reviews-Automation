import { PLANS, plansWith } from '@replypilot/shared';
import Figure from '../Figure';
import invite from '../images/invite.webp';
import LookupTable from '../LookupTable';
import Steps from '../Steps';
import { Go, Subtitle, Text } from '../Text';

const INVITE = {
  src: invite,
  width: 716,
  height: 762,
  alt: 'Inviting a member to one location',
};

export default function Teamwork() {
  const { standard, premium } = PLANS;
  return (
    <>
      <Text>
        Invite people in <Go to="/settings?tab=team">Settings → Team</Go>, and choose what each one
        can see. The owner and admins can do this. {standard.name} is for up to {standard.users}{' '}
        users and {premium.name} for up to {premium.users}, you included.
      </Text>
      <Steps
        items={[
          <>
            Click <strong>Invite someone</strong> and enter their email.
          </>,
          <>
            Choose a role, <strong>Admin</strong> or <strong>Member</strong>.
          </>,
          <>
            For a member, choose <strong>All locations</strong> or{' '}
            <strong>Only the ones I choose</strong>.
          </>,
          <>
            Click <strong>Send invitation</strong>. The link in their email works for 7 days.
          </>,
        ]}
      />
      <Figure picture={INVITE} />
      <LookupTable
        label="What each role can do"
        head={['Role', 'What they can do']}
        rows={[
          [
            'Member',
            'Read reviews, and draft, post, edit and delete replies for their own locations',
          ],
          [
            'Admin',
            'Everything a member can, for every location, plus Google accounts, the shared reply voice and the team',
          ],
          ['Owner', 'Everything, plus billing, handing over ownership and deleting the workspace'],
        ]}
      />
      <Text>
        Waiting invitations are listed under <strong>Invitations</strong>, where you can{' '}
        <strong>Send again</strong> or <strong>Revoke</strong> them. Use{' '}
        <strong>Change access</strong> to change someone&apos;s role or locations.
      </Text>
      <Subtitle>Who did what</Subtitle>
      <Text>
        <Go to="/settings?tab=activity">Settings → Activity</Go> lists replies, voice changes,
        invitations and Google changes, with the person and the time. It comes with the{' '}
        {plansWith('activityLog')}.
      </Text>
      <Subtitle>More than one business</Subtitle>
      <Text>
        Click your business name at the top left to switch workspace or add a new one. Each has its
        own locations, team and plan.
      </Text>
    </>
  );
}
