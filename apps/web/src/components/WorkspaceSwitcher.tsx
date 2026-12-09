import { WORKSPACE_NAME_MAX } from '@replypilot/shared';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import UnfoldMoreRoundedIcon from '@mui/icons-material/UnfoldMoreRounded';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  TextField,
} from '@mui/material';
import { useRef, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';

export default function WorkspaceSwitcher() {
  const { session, workspace, switchWorkspace, reload } = useAuth();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  // Several quick clicks on Create made several workspaces, so it sends one request at a time.
  const [saving, setSaving] = useState(false);
  const running = useRef(false);

  const create = async () => {
    if (running.current) return;
    running.current = true;
    setSaving(true);
    setError('');
    try {
      const created = await api.post<{ id: string }>('/workspaces', { name });
      await reload();
      switchWorkspace(created.id);
      setCreating(false);
      setName('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      running.current = false;
      setSaving(false);
    }
  };

  return (
    <>
      <ListItemButton
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={{ px: 1, flexGrow: 0 }}
        aria-label="Switch workspace"
        // A long name is cut short here, so hovering shows all of it.
        title={workspace?.name}
      >
        {/* Only a super admin on Admin is ever here without a workspace. */}
        <ListItemText
          primary={workspace?.name ?? 'No workspace'}
          primaryTypographyProps={{ fontWeight: 600, fontSize: 14, noWrap: true }}
          secondary={workspace?.support ? 'Support access' : (workspace?.role ?? 'Create one here')}
          secondaryTypographyProps={{
            fontSize: 12,
            color: workspace?.support ? 'info.main' : undefined,
            sx: { textTransform: workspace && !workspace.support ? 'capitalize' : 'none' },
          }}
        />
        <UnfoldMoreRoundedIcon fontSize="small" color="action" />
      </ListItemButton>
      {/* A long business name wraps onto more lines instead of stretching the menu across the page. */}
      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        slotProps={{ paper: { sx: { maxWidth: 320 } } }}
      >
        {/* The customer's workspace open through support access, above your own. */}
        {workspace?.support && (
          <MenuItem
            selected
            sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere', alignItems: 'flex-start' }}
            onClick={() => setAnchor(null)}
          >
            <ListItemIcon sx={{ mt: '2px' }}>
              <CheckRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary={workspace.name} secondary="Support access" />
          </MenuItem>
        )}
        {session?.workspaces.map((w) => (
          <MenuItem
            key={w.id}
            selected={w.id === workspace?.id}
            sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere', alignItems: 'flex-start' }}
            onClick={() => {
              switchWorkspace(w.id);
              setAnchor(null);
            }}
          >
            <ListItemIcon sx={{ mt: '2px' }}>
              {w.id === workspace?.id && <CheckRoundedIcon fontSize="small" />}
            </ListItemIcon>
            {w.name}
          </MenuItem>
        ))}
        <Divider />
        <MenuItem
          onClick={() => {
            setAnchor(null);
            setCreating(true);
          }}
        >
          <ListItemIcon>
            <AddRoundedIcon fontSize="small" />
          </ListItemIcon>
          New workspace
        </MenuItem>
      </Menu>
      <Dialog open={creating} onClose={() => setCreating(false)} maxWidth="xs" fullWidth>
        <DialogTitle>New workspace</DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <TextField
            autoFocus
            fullWidth
            label="Business name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            inputProps={{ maxLength: WORKSPACE_NAME_MAX }}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreating(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!name.trim() || saving}
            onClick={() => void create()}
          >
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
