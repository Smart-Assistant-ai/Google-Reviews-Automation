import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined';
import { Box, Typography } from '@mui/material';
import type { ReactNode } from 'react';

// Something worth knowing that isn't one of the steps.
export default function Tip({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', gap: 1.25, p: 1.75, borderRadius: 2, bgcolor: 'action.hover' }}>
      <LightbulbOutlinedIcon color="secondary" sx={{ fontSize: 20, mt: 0.125 }} />
      <Typography variant="body2" component="div" sx={{ lineHeight: 1.6 }}>
        {children}
      </Typography>
    </Box>
  );
}
