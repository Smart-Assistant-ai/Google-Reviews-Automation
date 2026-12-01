import {
  Box,
  Stack,
  Tab,
  Tabs,
  Typography,
  type TabsActions,
  type TypographyProps,
} from '@mui/material';
import { useEffect, useRef, type ReactNode } from 'react';

// Every signed-in page sits in the same frame, so the title doesn't jump between pages.
export const PAGE_MAX_WIDTH = 1200;
export const PAGE_PADDING_X = { xs: 2, md: 4 };

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      alignItems={{ xs: 'flex-start', sm: 'center' }}
      spacing={2}
      sx={{ mb: 3 }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="h5" component="h1">
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && (
        <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: 'wrap', gap: 1 }}>
          {actions}
        </Stack>
      )}
    </Stack>
  );
}

export default function Page({
  title,
  subtitle,
  actions,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Box sx={{ px: PAGE_PADDING_X, py: { xs: 3, md: 4 }, maxWidth: PAGE_MAX_WIDTH, mx: 'auto' }}>
      <PageHeader title={title} subtitle={subtitle} actions={actions} />
      {children}
    </Box>
  );
}

export interface PageTab {
  key: string;
  label: ReactNode;
}

// The tabs under a page title, as on Settings and Admin.
export function PageTabs({
  tabs,
  value,
  onChange,
}: {
  tabs: PageTab[];
  value: string;
  onChange: (key: string) => void;
}) {
  const actions = useRef<TabsActions>(null);
  const keys = tabs.map((tab) => tab.key).join('|');
  // Tabs can appear after the first paint, such as Billing once the plan has loaded, and the web
  // font can widen them. The underline is measured again then, so it stays under the chosen tab.
  useEffect(() => {
    actions.current?.updateIndicator();
  }, [keys, value]);
  useEffect(() => {
    void document.fonts?.ready.then(() => actions.current?.updateIndicator());
  }, []);
  return (
    <Tabs
      action={actions}
      value={value}
      onChange={(_, key: string) => onChange(key)}
      // On a phone the tabs scroll with a swipe, so no arrows take up space.
      variant="scrollable"
      scrollButtons="auto"
      sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
    >
      {tabs.map((tab) => (
        <Tab key={tab.key} value={tab.key} label={tab.label} />
      ))}
    </Tabs>
  );
}

// The heading of a section or card on a page.
export function SectionTitle(props: TypographyProps<'h2'>) {
  return <Typography variant="subtitle1" component="h2" {...props} />;
}
