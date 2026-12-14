import { hasAtLeast } from '@replypilot/shared';
import { Box } from '@mui/material';
import { useMemo, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuthConfig, useBilling } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import Page, { PageTabs } from '../components/Page';
import AccountTab from './settings/AccountTab';
import ActivityTab from './settings/ActivityTab';
import BillingTab from './settings/BillingTab';
import GoogleTab from './settings/GoogleTab';
import TeamTab from './settings/TeamTab';
import VoiceTab from './settings/VoiceTab';
import WorkspaceTab from './settings/WorkspaceTab';

export default function Settings() {
  const { workspace } = useAuth();
  const isAdmin = workspace ? hasAtLeast(workspace.role, 'admin') : false;
  // Teammates join through an emailed invitation, so the tab waits until email is switched on.
  const emails = useAuthConfig().data?.emails === true;
  // Only the owner pays, and the tab stays hidden on a server with billing switched off, and in a
  // staff workspace, which never pays. A plan
  // already loaded counts, even if a later reload failed. One that couldn't be loaded keeps the
  // tab, which says so and offers to try again. That is told by a failure having happened rather
  // than by the error itself, which clears while the tab asks again: the tab would vanish, come
  // back when the request failed, ask again, and so on.
  const isOwner = workspace?.role === 'owner';
  const billing = useBilling();
  const [params, setParams] = useSearchParams();
  // A link straight to Billing, such as the way back from Stripe's checkout, opens it while the
  // plan is still loading, rather than showing another tab until the plan arrives. It goes away
  // if the plan then says this server or workspace has no billing.
  const billingAsked = params.get('tab') === 'billing' && billing.isLoading;
  const billingOn = billing.data
    ? !['free', 'staff'].includes(billing.data.state)
    : billing.errorUpdateCount > 0 || billingAsked;

  // Controls a role can't use aren't shown. The API refuses them regardless.
  const tabs = useMemo(() => {
    const all: { key: string; label: string; el: ReactNode; show: boolean; wide?: boolean }[] = [
      { key: 'voice', label: 'Reply voice', el: <VoiceTab />, show: true },
      { key: 'google', label: 'Google & locations', el: <GoogleTab />, show: isAdmin },
      { key: 'team', label: 'Team', el: <TeamTab />, show: emails },
      { key: 'activity', label: 'Activity', el: <ActivityTab />, show: isAdmin },
      { key: 'workspace', label: 'Workspace', el: <WorkspaceTab />, show: isAdmin },
      // Plans side by side and a table of invoices, rather than a form.
      {
        key: 'billing',
        label: 'Billing',
        el: <BillingTab />,
        show: isOwner && billingOn,
        wide: true,
      },
      { key: 'account', label: 'Your account', el: <AccountTab />, show: true },
    ];
    return all.filter((t) => t.show);
  }, [isAdmin, emails, isOwner, billingOn]);

  // The tab lives in the URL (/settings?tab=team), so it survives a refresh and can be linked to.
  // A tab this role can't see falls back to the usual first one.
  const fallback = isAdmin ? 'google' : 'voice';
  const tab =
    tabs.find((t) => t.key === params.get('tab')) ??
    tabs.find((t) => t.key === fallback) ??
    tabs[0]!;

  return (
    <Page title="Settings" subtitle="How replies sound, where they go, and who can help.">
      <PageTabs
        tabs={tabs}
        value={tab.key}
        onChange={(key) => setParams({ tab: key }, { replace: true })}
      />
      {/* Forms read best at this width; the title above keeps the same place as on every page. */}
      <Box sx={{ maxWidth: tab.wide ? 'none' : 880 }}>{tab.el}</Box>
    </Page>
  );
}
