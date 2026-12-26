import { PLANS, plansWith } from '@replypilot/shared';
import AdminPanelSettingsRoundedIcon from '@mui/icons-material/AdminPanelSettingsRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import MailRoundedIcon from '@mui/icons-material/MailRounded';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import SwapHorizRoundedIcon from '@mui/icons-material/SwapHorizRounded';
import WorkspacePremiumRoundedIcon from '@mui/icons-material/WorkspacePremiumRounded';
import invite from '../images/invite.webp';
import InfoCards from '../parts/InfoCards';
import Lead from '../parts/Lead';
import Part from '../parts/Part';
import Picture from '../parts/Picture';
import Split from '../parts/Split';
import StepList from '../parts/StepList';
import Go from '../parts/Go';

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
      <Lead>
        <strong>Share the work, and choose what each person can see.</strong> {standard.name} is for
        up to {standard.users} users and {premium.name} for up to {premium.users}, you included.
      </Lead>
      <Split picture={<Picture picture={INVITE} />}>
        <StepList
          steps={[
            {
              title: (
                <>
                  Open <Go to="/settings?tab=team">Settings → Team</Go>
                </>
              ),
              body: 'The owner and admins can do this.',
            },
            { title: 'Click Invite someone', body: 'Enter their email.' },
            { title: 'Choose a role', body: 'Admin or Member. See what each can do below.' },
            {
              title: 'Choose their locations',
              body: (
                <>
                  For a member, <strong>All locations</strong> or{' '}
                  <strong>Only the ones I choose</strong>.
                </>
              ),
            },
            {
              title: 'Click Send invitation',
              body: 'The link in their email works for 7 days.',
            },
          ]}
        />
      </Split>
      <Part title="What each role can do">
        <InfoCards
          columns={3}
          cards={[
            {
              icon: <PersonRoundedIcon />,
              title: 'Member',
              body: 'Reads reviews, and drafts, posts, edits and deletes replies, for their own locations.',
            },
            {
              icon: <AdminPanelSettingsRoundedIcon />,
              title: 'Admin',
              body: 'Everything a member can, for every location, plus Google accounts, the shared reply voice and the team.',
            },
            {
              icon: <WorkspacePremiumRoundedIcon />,
              title: 'Owner',
              body: 'Everything, plus billing, handing over ownership and deleting the workspace.',
            },
          ]}
        />
      </Part>
      <Part title="Look after your team">
        <InfoCards
          columns={3}
          cards={[
            {
              icon: <MailRoundedIcon />,
              title: 'Invitations and access',
              body: (
                <>
                  <strong>Send again</strong> or <strong>Revoke</strong> a waiting invitation. Use{' '}
                  <strong>Change access</strong> for a new role or other locations.
                </>
              ),
            },
            {
              icon: <HistoryRoundedIcon />,
              title: 'Who did what',
              body: (
                <>
                  <Go to="/settings?tab=activity">Settings → Activity</Go> lists replies, voice
                  changes and invitations, with the person and the time. On the{' '}
                  {plansWith('activityLog')}.
                </>
              ),
            },
            {
              icon: <SwapHorizRoundedIcon />,
              title: 'More than one business',
              body: 'Click your business name at the top left to switch workspace or add one. Each has its own locations, team and plan.',
            },
          ]}
        />
      </Part>
    </>
  );
}
