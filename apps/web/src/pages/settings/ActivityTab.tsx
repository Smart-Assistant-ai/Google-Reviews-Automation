import { plansWith } from '@replypilot/shared';
import {
  Button,
  Card,
  CardContent,
  CircularProgress,
  List,
  ListItem,
  ListItemText,
  Typography,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useActivity, useBilling } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { timeAgo } from '../../components/format';

const ACTION_LABELS: Record<string, string> = {
  'google.connected': 'Connected a Google account',
  'google.disconnected': 'Disconnected a Google account',
  'google.sample_enabled': 'Started using sample data',
  'google.sample_disabled': 'Stopped using sample data',
  'location.activated': 'Added locations',
  'location.deactivated': 'Stopped managing a location',
  'location.connection_changed': 'Changed the Google account for a location',
  'reply.posted': 'Posted a reply',
  'reply.edited': 'Edited a draft',
  'reply.regenerated': 'Asked for a new draft',
  'reply.deleted': 'Deleted a reply',
  'voice.updated': 'Changed the reply voice',
  'voice.location_updated': 'Changed the voice for a location',
  'voice.location_cleared': 'Reset the voice for a location',
  'member.updated': 'Changed a team member’s access',
  'member.removed': 'Removed a team member',
  'member.left': 'Left the workspace',
  'invitation.created': 'Invited someone',
  'invitation.revoked': 'Revoked an invitation',
  'invitation.resent': 'Sent an invitation again',
  'invitation.accepted': 'Joined the workspace',
  'invitation.declined': 'Declined an invitation',
  'workspace.created': 'Created the workspace',
  'workspace.renamed': 'Renamed the workspace',
  'workspace.ownership_transferred': 'Transferred ownership',
  'billing.checkout_started': 'Opened checkout to choose a plan',
  'billing.cancelled': 'Cancelled the plan',
  'billing.resumed': 'Kept the plan after cancelling it',
  'billing.locations_changed': 'Plan updated to the locations connected',
  'billing.plan_replaced': 'Started a new plan in place of the old one',
  'billing.plan_changed': 'Changed the plan',
  'billing.duplicate_cancelled': 'Cancelled a second plan paid by mistake',
};

// What the action was about, from what the API recorded with it: who was invited,
// which Google account, which locations.
function detailOf(meta: Record<string, unknown>): string | null {
  if (Array.isArray(meta.locations)) return meta.locations.join(', ');
  for (const key of ['email', 'title', 'to', 'name']) {
    if (typeof meta[key] === 'string' && meta[key]) return meta[key] as string;
  }
  return null;
}

// On a plan without the activity log, says which plans have it. ReplyPilot support still sees it.
function NotOnPlan({ owner }: { owner: boolean }) {
  return (
    <Card>
      <CardContent>
        <Typography variant="subtitle1" component="h3">
          See who did what
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
          The activity log records who replied, edited a draft, invited someone or changed a
          setting. It comes with the {plansWith('activityLog')} plans.
        </Typography>
        {owner ? (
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

export default function ActivityTab() {
  const { workspace, session } = useAuth();
  const limits = useBilling().data?.limits;
  const allowed = limits?.activityLog !== false || !!session?.user.superAdmin;
  const { data: rows } = useActivity(allowed);
  if (!allowed) return <NotOnPlan owner={workspace?.role === 'owner'} />;
  if (!rows) return <CircularProgress />;
  if (!rows.length) return <Typography color="text.secondary">No activity yet.</Typography>;
  return (
    <Card>
      <List disablePadding>
        {rows.map((row, i) => (
          <ListItem key={row.id} divider={i < rows.length - 1}>
            <ListItemText
              primary={
                <>
                  {ACTION_LABELS[row.action] ?? row.action}
                  {detailOf(row.meta) && (
                    <Typography component="span" variant="body2" color="text.secondary">
                      {' · '}
                      {detailOf(row.meta)}
                    </Typography>
                  )}
                </>
              }
              primaryTypographyProps={{ variant: 'body2', fontWeight: 500 }}
              secondary={row.actorName}
            />
            <Typography variant="caption" color="text.secondary">
              {timeAgo(row.createdAt)}
            </Typography>
          </ListItem>
        ))}
      </List>
    </Card>
  );
}
