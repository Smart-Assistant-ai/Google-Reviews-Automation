import { Box, MenuItem, TextField } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { TOPICS } from './topics';

// On phones and tablets there is no room for a list beside the guide, so the topics are a menu
// that stays at the top while it scrolls.
export default function TopicPicker({ active }: { active: string | null }) {
  const navigate = useNavigate();
  return (
    <Box
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: 1,
        // As wide as the page, so nothing shows through at its sides.
        mx: { xs: -2, md: -4 },
        px: { xs: 2, md: 4 },
        py: 1.5,
        bgcolor: 'background.default',
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <TextField
        select
        fullWidth
        size="small"
        label="Topic"
        value={active ?? TOPICS[0]!.id}
        onChange={(e) => navigate(`#${e.target.value}`)}
      >
        {TOPICS.map((topic) => (
          <MenuItem key={topic.id} value={topic.id}>
            {topic.title}
          </MenuItem>
        ))}
      </TextField>
    </Box>
  );
}
