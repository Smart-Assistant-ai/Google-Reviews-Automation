import { Box, Link, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { TOPICS } from './topics';

// The list of topics beside the guide on a wide screen. It stays in view and marks the topic being
// read.
export default function Contents({ active }: { active: string | null }) {
  return (
    <Box
      component="nav"
      aria-labelledby="guide-contents"
      sx={{ position: 'sticky', top: 24, alignSelf: 'start' }}
    >
      <Typography
        id="guide-contents"
        variant="overline"
        component="h2"
        color="text.secondary"
        sx={{ display: 'block', mb: 1, lineHeight: 1.6 }}
      >
        In this guide
      </Typography>
      <Box
        component="ul"
        sx={{ m: 0, p: 0, listStyle: 'none', borderLeft: 1, borderColor: 'divider' }}
      >
        {TOPICS.map((topic) => {
          const here = topic.id === active;
          return (
            <li key={topic.id}>
              <Link
                component={RouterLink}
                to={`#${topic.id}`}
                underline="none"
                aria-current={here ? 'location' : undefined}
                sx={{
                  display: 'block',
                  ml: '-1px',
                  pl: 1.75,
                  py: 0.75,
                  fontSize: 14,
                  lineHeight: 1.4,
                  borderLeft: 2,
                  borderColor: here ? 'primary.main' : 'transparent',
                  color: here ? 'primary.main' : 'text.secondary',
                  fontWeight: here ? 600 : 400,
                  '&:hover': { color: here ? 'primary.main' : 'text.primary' },
                }}
              >
                {topic.title}
              </Link>
            </li>
          );
        })}
      </Box>
    </Box>
  );
}
