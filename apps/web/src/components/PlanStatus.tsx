import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import HourglassTopRoundedIcon from '@mui/icons-material/HourglassTopRounded';
import ShieldRoundedIcon from '@mui/icons-material/ShieldRounded';
import { Box, Chip, Tooltip } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useBilling } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { billingLabel } from './billingLabel';

const ICONS = {
  primary: <HourglassTopRoundedIcon />,
  warning: <HourglassTopRoundedIcon />,
  error: <ErrorOutlineRoundedIcon />,
  secondary: <ShieldRoundedIcon />,
};

// The plan under the workspace name in the sidebar, such as "Free trial · 9 days left". The owner,
// who is the one who can pay, can click it to open Billing.
export default function PlanStatus() {
  const { workspace } = useAuth();
  const { data: billing } = useBilling();
  const navigate = useNavigate();
  if (!billing || !workspace) return null;
  const owner = workspace.role === 'owner';
  const shown = billingLabel(billing, owner);
  if (!shown) return null;
  // A staff workspace has no Billing tab to open.
  const opens = owner && billing.state !== 'staff';
  return (
    // In line with the workspace name above, and clear of the label on the box below.
    <Box sx={{ px: 1, pb: 0.75 }}>
      <Tooltip title={shown.hint} placement="right">
        <Chip
          size="small"
          variant="outlined"
          color={shown.tone}
          icon={ICONS[shown.tone]}
          label={shown.label}
          onClick={opens ? () => navigate('/settings?tab=billing') : undefined}
          sx={{ fontWeight: 600 }}
        />
      </Tooltip>
    </Box>
  );
}
