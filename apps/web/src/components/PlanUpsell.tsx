import { Button, Card, CardContent, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

// Stands where a feature would be on a plan without it: what it does, which plans have it, and for
// the owner, who pays, a way to those plans.
export default function PlanUpsell({ title, children }: { title: string; children: ReactNode }) {
  const { workspace } = useAuth();
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="subtitle1" component="h3">
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
          {children}
        </Typography>
        {workspace?.role === 'owner' ? (
          <Button variant="contained" component={RouterLink} to="/settings?tab=billing">
            See plans
          </Button>
        ) : (
          <Typography variant="body2" color="text.secondary">
            Ask the workspace owner about changing plan.
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}
