import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import { Box, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { accentColour, accentWash, type Accent } from './accents';

const KINDS = {
  // Saves you time.
  tip: { accent: 'green', Icon: LightbulbOutlinedIcon },
  // Good to know.
  info: { accent: 'blue', Icon: InfoOutlinedIcon },
  // Worth reading before you click.
  careful: { accent: 'amber', Icon: WarningAmberRoundedIcon },
} satisfies Record<string, { accent: Accent; Icon: typeof InfoOutlinedIcon }>;

// Something worth knowing that isn't one of the steps.
export default function Note({
  kind = 'tip',
  title,
  children,
}: {
  kind?: keyof typeof KINDS;
  title: string;
  children: ReactNode;
}) {
  const { accent, Icon } = KINDS[kind];
  return (
    <Box
      sx={(theme) => ({
        display: 'flex',
        gap: 1.5,
        px: 2,
        py: 1.75,
        borderRadius: '12px',
        bgcolor: accentWash(theme, accent),
      })}
    >
      <Icon aria-hidden sx={(theme) => ({ fontSize: 22, color: accentColour(theme, accent) })} />
      <Typography variant="body2" component="div" sx={{ lineHeight: 1.65 }}>
        <strong>{title}</strong> {children}
      </Typography>
    </Box>
  );
}
