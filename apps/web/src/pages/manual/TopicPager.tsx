import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import { Box, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { TOPICS, type Topic } from './topics';

// The topics before and after this one, so the manual can be read from start to end.
export default function TopicPager({ current }: { current: number }) {
  return (
    <Box
      component="nav"
      aria-label="Previous and next topic"
      sx={{
        mt: 3,
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
      }}
    >
      <Neighbour topic={TOPICS[current - 1]} />
      <Neighbour topic={TOPICS[current + 1]} next />
    </Box>
  );
}

function Neighbour({ topic, next = false }: { topic: Topic | undefined; next?: boolean }) {
  // An empty place keeps Next on the right at the first topic. A phone has them in one column.
  if (!topic) return <Box sx={{ display: { xs: 'none', sm: 'block' } }} />;
  const Arrow = next ? ArrowForwardRoundedIcon : ArrowBackRoundedIcon;
  return (
    <Box
      component={Link}
      to={`#${topic.id}`}
      sx={{
        display: 'flex',
        flexDirection: next ? 'row-reverse' : 'row',
        alignItems: 'center',
        gap: 1.5,
        p: 2.25,
        borderRadius: '14px',
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        color: 'text.primary',
        textAlign: next ? 'right' : 'left',
        textDecoration: 'none',
        transition: 'border-color 150ms',
        '&:hover': { borderColor: 'primary.main' },
        '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
        '&:hover svg': { color: 'primary.main' },
      }}
    >
      <Arrow aria-hidden sx={{ color: 'text.secondary', transition: 'color 150ms' }} />
      <Box>
        <Typography variant="body2" color="text.secondary">
          {next ? 'Next' : 'Previous'}
        </Typography>
        <Typography sx={{ fontWeight: 600 }}>{topic.title}</Typography>
      </Box>
    </Box>
  );
}
