import { Box } from '@mui/material';

// Marks a feature being built now. Quiet on purpose: what works today should stand out instead.
export default function SoonTag() {
  return (
    <Box
      component="span"
      sx={{
        flexShrink: 0,
        px: 0.875,
        py: 0.125,
        borderRadius: 999,
        bgcolor: 'action.hover',
        color: 'text.secondary',
        fontSize: '0.6875rem',
        fontWeight: 600,
        lineHeight: 1.6,
        whiteSpace: 'nowrap',
      }}
    >
      Coming soon
    </Box>
  );
}
