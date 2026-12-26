import CreditCardRoundedIcon from '@mui/icons-material/CreditCardRounded';
import GroupsRoundedIcon from '@mui/icons-material/GroupsRounded';
import HelpRoundedIcon from '@mui/icons-material/HelpRounded';
import InboxRoundedIcon from '@mui/icons-material/InboxRounded';
import InsightsRoundedIcon from '@mui/icons-material/InsightsRounded';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import RecordVoiceOverRoundedIcon from '@mui/icons-material/RecordVoiceOverRounded';
import RocketLaunchRoundedIcon from '@mui/icons-material/RocketLaunchRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import type { SvgIconComponent } from '@mui/icons-material';
import type { ComponentType } from 'react';
import type { Accent } from './parts/accents';
import AccountWorkspace from './sections/AccountWorkspace';
import DashboardNumbers from './sections/DashboardNumbers';
import GetStarted from './sections/GetStarted';
import GoogleLocations from './sections/GoogleLocations';
import InboxReplies from './sections/InboxReplies';
import PlansBilling from './sections/PlansBilling';
import QuickFixes from './sections/QuickFixes';
import ReplyVoice from './sections/ReplyVoice';
import Teamwork from './sections/Teamwork';

export interface Topic {
  // Its address, as in /manual#inbox. People may have saved it, so it shouldn't change.
  id: string;
  // A word or two for its tab, and the full title for the page.
  tab: string;
  title: string;
  accent: Accent;
  Icon: SvgIconComponent;
  Body: ComponentType;
}

// The manual, in the order someone new needs it. Neighbours have different colours.
export const TOPICS: Topic[] = [
  {
    id: 'start',
    tab: 'Get started',
    title: 'Get started in five minutes',
    accent: 'green',
    Icon: RocketLaunchRoundedIcon,
    Body: GetStarted,
  },
  {
    id: 'google',
    tab: 'Google',
    title: 'Connect Google and choose locations',
    accent: 'blue',
    Icon: StorefrontRoundedIcon,
    Body: GoogleLocations,
  },
  {
    id: 'inbox',
    tab: 'Inbox',
    title: 'Reply to reviews in the Inbox',
    accent: 'purple',
    Icon: InboxRoundedIcon,
    Body: InboxReplies,
  },
  {
    id: 'voice',
    tab: 'Reply voice',
    title: 'Make replies sound like you',
    accent: 'pink',
    Icon: RecordVoiceOverRoundedIcon,
    Body: ReplyVoice,
  },
  {
    id: 'dashboard',
    tab: 'Dashboard',
    title: "See how you're doing",
    accent: 'amber',
    Icon: InsightsRoundedIcon,
    Body: DashboardNumbers,
  },
  {
    id: 'team',
    tab: 'Team',
    title: 'Work as a team',
    accent: 'blue',
    Icon: GroupsRoundedIcon,
    Body: Teamwork,
  },
  {
    id: 'billing',
    tab: 'Billing',
    title: 'Plans, free trial and billing',
    accent: 'green',
    Icon: CreditCardRoundedIcon,
    Body: PlansBilling,
  },
  {
    id: 'account',
    tab: 'Account',
    title: 'Your account and workspace',
    accent: 'purple',
    Icon: PersonRoundedIcon,
    Body: AccountWorkspace,
  },
  {
    id: 'help',
    tab: 'Help',
    title: 'Quick fixes and questions',
    accent: 'pink',
    Icon: HelpRoundedIcon,
    Body: QuickFixes,
  },
];

// Where in the manual an address such as #inbox points. Anything else opens the first topic.
export const topicIndex = (hash: string) =>
  Math.max(
    0,
    TOPICS.findIndex((topic) => `#${topic.id}` === hash),
  );
