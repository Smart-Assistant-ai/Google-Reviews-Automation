import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import {
  Button,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  useMediaQuery,
  type Theme,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useColorMode } from '../theme/ColorModeContext';
import Logo from './Logo';

// How a link relates to what is on screen: its own page, its section of the page, or neither.
export type Current = 'page' | 'location' | undefined;

export interface NavItem {
  label: string;
  to: string;
  // The id of the home page section it leads to.
  section: string;
  // The page it leads to, when it has one of its own.
  page?: string;
}

// On phones the header has space for the logo and one button, so the page links, logging in, and
// light or dark sit behind this menu. Wider screens show them in the header and never see it.
export default function PublicMenu({
  items,
  current,
  signedIn,
}: {
  items: NavItem[];
  current: (item: NavItem) => Current;
  signedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { mode, toggle } = useColorMode();
  const close = () => setOpen(false);
  // A screen that turns wide with the menu open, such as a tablet turned on its side, closes it.
  // The header then shows everything the menu holds, so the menu would only cover the page.
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'));
  useEffect(() => {
    if (wide) setOpen(false);
  }, [wide]);
  return (
    <>
      <IconButton
        edge="end"
        aria-label="Open menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        // As tall as the buttons beside it, so the header is the same height on every screen.
        sx={{ display: { md: 'none' }, color: 'text.primary', p: 0.75 }}
      >
        <MenuRoundedIcon />
      </IconButton>
      <Drawer
        anchor="right"
        open={open}
        onClose={close}
        // Announced as a dialog, as its button says it opens one.
        PaperProps={{
          role: 'dialog',
          'aria-modal': true,
          'aria-label': 'Menu',
          sx: { width: 'min(320px, 86vw)', p: 2, display: 'flex', flexDirection: 'column' },
        }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
          <Logo size={24} />
          <IconButton edge="end" aria-label="Close menu" onClick={close}>
            <CloseRoundedIcon />
          </IconButton>
        </Stack>
        <List component="nav" aria-label="Pages">
          {items.map((item) => (
            <ListItemButton
              key={item.to}
              component={RouterLink}
              to={item.to}
              onClick={close}
              selected={!!current(item)}
              aria-current={current(item)}
              sx={{ borderRadius: 2 }}
            >
              <ListItemText primary={item.label} primaryTypographyProps={{ fontWeight: 600 }} />
            </ListItemButton>
          ))}
        </List>
        <Divider />
        {/* Stays open, so the page can be seen changing behind it. */}
        <ListItemButton onClick={toggle} sx={{ borderRadius: 2, my: 1, flexGrow: 0 }}>
          <ListItemIcon sx={{ minWidth: 36 }}>
            {mode === 'dark' ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />}
          </ListItemIcon>
          <ListItemText primary={mode === 'dark' ? 'Light mode' : 'Dark mode'} />
        </ListItemButton>
        <Stack spacing={1} sx={{ mt: 'auto' }}>
          {signedIn ? (
            <Button variant="contained" size="large" component={RouterLink} to="/inbox">
              Open inbox
            </Button>
          ) : (
            <>
              <Button
                variant="outlined"
                size="large"
                component={RouterLink}
                to="/login"
                onClick={close}
              >
                Log in
              </Button>
              <Button
                variant="contained"
                size="large"
                component={RouterLink}
                to="/signup"
                onClick={close}
              >
                Start free trial
              </Button>
            </>
          )}
        </Stack>
      </Drawer>
    </>
  );
}
