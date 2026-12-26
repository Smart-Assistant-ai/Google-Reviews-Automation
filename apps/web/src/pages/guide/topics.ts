import type { ComponentType } from 'react';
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
  // Its address on the page, as in /guide#inbox. People may have saved it, so it shouldn't change.
  id: string;
  title: string;
  Body: ComponentType;
}

// The guide, in the order someone new needs it.
export const TOPICS: Topic[] = [
  { id: 'start', title: 'Get started in five minutes', Body: GetStarted },
  { id: 'google', title: 'Connect Google and choose locations', Body: GoogleLocations },
  { id: 'inbox', title: 'Reply to reviews in the Inbox', Body: InboxReplies },
  { id: 'voice', title: 'Make replies sound like you', Body: ReplyVoice },
  { id: 'dashboard', title: "See how you're doing", Body: DashboardNumbers },
  { id: 'team', title: 'Work as a team', Body: Teamwork },
  { id: 'billing', title: 'Plans, free trial and billing', Body: PlansBilling },
  { id: 'account', title: 'Your account and workspace', Body: AccountWorkspace },
  { id: 'help', title: 'Quick fixes and questions', Body: QuickFixes },
];
