import { Box, Stack, Typography } from '@mui/material';
import { useEffect, useRef } from 'react';
import { enter } from '../../components/landing/motion';
import { AccentProvider } from './parts/accents';
import IconBadge from './parts/IconBadge';
import { TOPIC_TOP } from './sizes';
import { TOPICS } from './topics';

// One topic, on a card of its own.
export default function TopicPanel({ current }: { current: number }) {
  const { id, title, accent, Icon, Body } = TOPICS[current]!;
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(id);
  // Opening another topic swaps everything under the tabs, so keyboard and screen reader users are
  // taken to the new title. The page is moved there separately (usePageScroll).
  useEffect(() => {
    if (shown.current === id) return;
    shown.current = id;
    heading.current?.focus({ preventScroll: true });
  }, [id]);
  return (
    <AccentProvider value={accent}>
      <Box
        component="section"
        id={id}
        aria-labelledby="topic-title"
        sx={{ scrollMarginTop: TOPIC_TOP }}
      >
        <Box
          // A new element for each topic, so it fades in rather than changing in place. The section
          // around it stays still, as the page is moved there while this is on its way up.
          key={id}
          sx={{
            p: { xs: 2, sm: 3, md: 5 },
            borderRadius: '20px',
            border: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            boxShadow: '0 1px 2px rgba(9, 30, 25, 0.04), 0 16px 40px rgba(9, 30, 25, 0.05)',
            ...enter(),
          }}
        >
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3 }}>
            <IconBadge accent={accent} size={52}>
              <Icon />
            </IconBadge>
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
                {current + 1} of {TOPICS.length}
              </Typography>
              <Typography
                id="topic-title"
                ref={heading}
                tabIndex={-1}
                variant="h4"
                component="h2"
                sx={{ fontSize: { xs: '1.375rem', md: '1.875rem' }, outline: 'none' }}
              >
                {title}
              </Typography>
            </Box>
          </Stack>
          <Stack spacing={{ xs: 4, md: 5 }}>
            <Body />
          </Stack>
        </Box>
      </Box>
    </AccentProvider>
  );
}
