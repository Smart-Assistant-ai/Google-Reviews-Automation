import { Box, Container } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { REDUCED_MOTION } from '../../components/landing/motion';
import { accentColour, onAccent } from './parts/accents';
import ReadingProgress from './ReadingProgress';
import { HEADER_HEIGHT } from './sizes';
import { TOPICS } from './topics';

// The topics in a row that stays under the header. They are links, so each topic can be opened in
// a tab of its own or sent to someone.
export default function TopicTabs({ current }: { current: number }) {
  const row = useRef<HTMLDivElement>(null);
  // On a phone the row is wider than the screen, so the open topic is brought to the middle.
  useEffect(() => {
    const tab = row.current?.querySelector<HTMLElement>('[aria-current]');
    if (!row.current || !tab) return;
    row.current.scrollTo({
      left: tab.offsetLeft - (row.current.clientWidth - tab.offsetWidth) / 2,
      behavior: window.matchMedia(REDUCED_MOTION).matches ? 'auto' : 'smooth',
    });
  }, [current]);

  return (
    <Box
      sx={(theme) => ({
        position: 'sticky',
        top: HEADER_HEIGHT,
        zIndex: theme.zIndex.appBar - 1,
        bgcolor: alpha(theme.palette.background.default, 0.92),
        backdropFilter: 'saturate(180%) blur(14px)',
        borderBottom: 1,
        borderColor: 'divider',
      })}
    >
      <Container maxWidth="lg" disableGutters>
        <Box
          component="nav"
          aria-label="Topics"
          ref={row}
          sx={{
            position: 'relative',
            display: 'flex',
            gap: 0.75,
            px: { xs: 2, sm: 3 },
            py: 1.25,
            overflowX: 'auto',
            scrollbarWidth: 'none',
            '&::-webkit-scrollbar': { display: 'none' },
          }}
        >
          {TOPICS.map(({ id, tab, accent, Icon }, i) => {
            const here = i === current;
            return (
              <Box
                key={id}
                component={Link}
                to={`#${id}`}
                aria-current={here ? 'page' : undefined}
                sx={(theme) => ({
                  flexShrink: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 0.75,
                  px: 1.5,
                  py: 0.875,
                  borderRadius: 999,
                  fontSize: 14,
                  fontWeight: 600,
                  lineHeight: 1.4,
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                  transition: 'color 150ms, background-color 150ms',
                  color: here ? onAccent(theme) : 'text.secondary',
                  bgcolor: here ? accentColour(theme, accent) : 'transparent',
                  '& svg': {
                    fontSize: 18,
                    color: here ? 'inherit' : accentColour(theme, accent),
                  },
                  ...(!here && {
                    '&:hover': { color: 'text.primary', bgcolor: 'action.hover' },
                  }),
                  '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
                })}
              >
                <Icon aria-hidden />
                {tab}
              </Box>
            );
          })}
        </Box>
      </Container>
      <ReadingProgress accent={TOPICS[current]!.accent} />
    </Box>
  );
}
