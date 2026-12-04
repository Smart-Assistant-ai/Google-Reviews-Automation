import { Alert, Snackbar } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setAccessLostHandler, type AccessLoss } from '../api/client';
import { useAuth } from './AuthContext';

// Reacts when the owner takes access away from someone who still has the app open. The next
// request they make says so, wherever it was made: posting a reply, leaving the workspace, opening a
// page. Without this, each screen showed its own "Not found".
//
// Removed from the workspace: they're told so, and it's let go of at once, so the app moves to a
// workspace they can still use, or to the page for someone with none. If that workspace was the one
// open, they're taken to its dashboard. A location taken off their list: they're told so, and the
// location list is read again, so the sidebar lets go of it.
export default function AccessWatcher() {
  const { session, workspace, reload, forgetWorkspace } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [notice, setNotice] = useState('');
  // Several requests can fail at once, and the workspace is let go of only once.
  const handled = useRef<string | null>(null);
  const workspaces = useRef(session?.workspaces ?? []);
  workspaces.current = session?.workspaces ?? [];
  // Read when an answer arrives, which may be after the person has opened another workspace.
  const openId = useRef<string | null>(null);
  openId.current = workspace?.id ?? null;

  // Invited back later: a second removal is handled again.
  useEffect(() => {
    if (handled.current && session?.workspaces.some((w) => w.id === handled.current)) {
      handled.current = null;
    }
  }, [session]);

  useEffect(() => {
    setAccessLostHandler((loss: AccessLoss) => {
      if (loss.code === 'location_access_removed') {
        setNotice(loss.message);
        if (loss.workspaceId) {
          void queryClient.invalidateQueries({ queryKey: ['google-status', loss.workspaceId] });
        }
        return;
      }
      const gone = loss.workspaceId;
      if (!gone || handled.current === gone) return;
      handled.current = gone;
      const name = workspaces.current.find((w) => w.id === gone)?.name;
      // A request from a workspace left behind earlier doesn't move someone off the page they're on.
      const wasOpen = !openId.current || openId.current === gone;
      setNotice(name ? `You're no longer a member of ${name}.` : loss.message);
      forgetWorkspace(gone);
      void reload()
        .catch(() => null)
        .finally(() => {
          if (wasOpen) navigate('/dashboard', { replace: true });
          // Nothing from it is shown again, and nothing asks for it again.
          queryClient.removeQueries({ predicate: (query) => query.queryKey.includes(gone) });
        });
    });
    return () => setAccessLostHandler(() => {});
  }, [navigate, queryClient, reload, forgetWorkspace]);

  return (
    <Snackbar
      open={!!notice}
      autoHideDuration={8000}
      onClose={(_, reason) => {
        if (reason !== 'clickaway') setNotice('');
      }}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
    >
      <Alert severity="warning" variant="filled" onClose={() => setNotice('')}>
        {notice}
      </Alert>
    </Snackbar>
  );
}
