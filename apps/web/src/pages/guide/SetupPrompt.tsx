import { hasAtLeast } from '@replypilot/shared';
import { Alert, Button } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { managedLocations, useShell } from '../../layout/ShellContext';

// Someone who opens the guide in the middle of signing up gets a way back to where they were.
// Only the owner and admins connect Google, and support staff leave that to the customer.
export default function SetupPrompt() {
  const { workspace } = useAuth();
  const { status } = useShell();
  if (!status || !workspace || workspace.support || !hasAtLeast(workspace.role, 'admin')) {
    return null;
  }
  if (managedLocations(status).length > 0) return null;
  return (
    <Alert
      severity="info"
      sx={{ mb: 3 }}
      action={
        <Button color="inherit" size="small" component={RouterLink} to="/onboarding">
          Continue setup
        </Button>
      }
    >
      You haven&apos;t chosen any locations yet. Your reviews appear once you do.
    </Alert>
  );
}
