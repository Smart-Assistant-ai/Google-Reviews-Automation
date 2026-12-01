import type { PaletteMode } from '@mui/material';
import { alpha, createTheme } from '@mui/material/styles';

// Brand: calm emerald accent + warm amber stars on soft neutrals. Deliberately not Google's palette.
export const brand = { main: '#0F8B6F', light: '#3FB89A', dark: '#0A6650', star: '#F5A524' };

export function buildTheme(mode: PaletteMode) {
  const dark = mode === 'dark';
  return createTheme({
    palette: {
      mode,
      primary: { main: dark ? brand.light : brand.main, contrastText: '#fff' },
      secondary: { main: brand.star },
      background: dark
        ? { default: '#0E1014', paper: '#161920' }
        : { default: '#F6F6F3', paper: '#FFFFFF' },
      text: dark
        ? { primary: '#ECEDEF', secondary: '#9BA1AC' }
        : { primary: '#16181D', secondary: '#5F6573' },
      divider: dark ? 'rgba(255,255,255,0.08)' : 'rgba(22,24,29,0.08)',
      success: { main: '#1E9E5A' },
      warning: { main: '#D98A00' },
      error: { main: '#D64545' },
    },
    shape: { borderRadius: 10 },
    // One scale for the signed-in app: h5 titles a page (PageHeader), subtitle1 titles a section
    // or card (SectionTitle), subtitle2 names an item in a list, and h4 is a big number.
    typography: {
      fontFamily: 'Inter, system-ui, -apple-system, Segoe UI, sans-serif',
      h4: { fontSize: '1.75rem', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.2 },
      h5: { fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.015em', lineHeight: 1.3 },
      h6: { fontWeight: 600 },
      subtitle1: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.4 },
      subtitle2: { fontWeight: 600 },
      overline: { fontWeight: 600, letterSpacing: '0.06em' },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      // Tabs look the same wherever they are: Settings, Admin and the inbox.
      MuiTabs: {
        styleOverrides: {
          root: { minHeight: 44 },
          indicator: { height: 2, borderRadius: 2 },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: ({ theme }) => ({
            minHeight: 44,
            minWidth: 0,
            padding: theme.spacing(1.25, 1.75),
            fontSize: '0.875rem',
            fontWeight: 600,
            color: theme.palette.text.secondary,
          }),
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: ({ theme }) => ({ borderColor: theme.palette.divider }),
          head: ({ theme }) => ({
            fontSize: '0.75rem',
            fontWeight: 600,
            color: theme.palette.text.secondary,
            backgroundColor: theme.palette.background.paper,
            whiteSpace: 'nowrap',
          }),
          sizeSmall: ({ theme }) => ({ padding: theme.spacing(1.25, 2) }),
        },
      },
      MuiCardContent: {
        styleOverrides: {
          root: ({ theme }) => ({
            padding: theme.spacing(2.5),
            '&:last-child': { paddingBottom: theme.spacing(2.5) },
          }),
        },
      },
      MuiToggleButton: { styleOverrides: { root: { fontWeight: 600 } } },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: { root: { backgroundImage: 'none' } },
      },
      MuiCard: {
        defaultProps: { variant: 'outlined' },
        styleOverrides: { root: ({ theme }) => ({ borderColor: theme.palette.divider }) },
      },
      MuiButton: { defaultProps: { disableElevation: true } },
      MuiChip: { styleOverrides: { root: { fontWeight: 500 } } },
      // Titles often hold a name someone typed, such as a workspace or an email, which can be one
      // long word. It breaks onto the next line instead of running out of the popup.
      MuiDialogTitle: { styleOverrides: { root: { overflowWrap: 'anywhere' } } },
      // The same for the text under the title, such as a reviewer's name or the locations a
      // disconnect would remove.
      MuiDialogContent: { styleOverrides: { root: { overflowWrap: 'anywhere' } } },
      MuiListItemButton: {
        styleOverrides: {
          root: ({ theme }) => ({
            borderRadius: 8,
            '&.Mui-selected': {
              backgroundColor: alpha(theme.palette.primary.main, dark ? 0.18 : 0.1),
              color: theme.palette.primary.main,
              '& .MuiListItemIcon-root': { color: theme.palette.primary.main },
            },
          }),
        },
      },
    },
  });
}
