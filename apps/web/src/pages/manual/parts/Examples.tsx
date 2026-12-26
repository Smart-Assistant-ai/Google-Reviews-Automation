import { Box, Chip, Typography } from '@mui/material';
import { accentWash, useAccent } from './accents';

// The same review answered in each tone, side by side, as a tone is easier to hear than describe.
export default function Examples({
  review,
  replies,
}: {
  review: string;
  replies: { label: string; text: string }[];
}) {
  const accent = useAccent();
  return (
    <Box>
      <Typography component="div" color="text.secondary">
        For a review that says “{review}”
      </Typography>
      <Box
        component="ul"
        sx={{
          m: 0,
          mt: 1.5,
          p: 0,
          listStyle: 'none',
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', md: `repeat(${replies.length}, minmax(0, 1fr))` },
        }}
      >
        {replies.map(({ label, text }) => (
          <Box
            component="li"
            key={label}
            sx={(theme) => ({
              p: 2.25,
              // Shaped like a speech bubble.
              borderRadius: '16px 16px 16px 4px',
              bgcolor: accentWash(theme, accent),
            })}
          >
            <Chip size="small" label={label} sx={{ bgcolor: 'background.paper' }} />
            <Typography variant="body2" sx={{ mt: 1.25, lineHeight: 1.65 }}>
              {text}
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
