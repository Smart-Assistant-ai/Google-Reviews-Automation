import { alpha, createTheme, type Theme } from '@mui/material/styles';
import { brand } from './index';

// Deep green behind headings, main buttons and dark panels on the public pages.
export const ink = { main: '#0B3028', soft: '#14473B', text: '#0E211C' };

const display = { fontFamily: '"Plus Jakarta Sans", Inter, system-ui, sans-serif' };

// The public pages sell the app, so they speak louder than the app does: heavier headings in a
// font of their own, deep green buttons and a cleaner background. It is laid over the app's theme,
// so colours and shapes that aren't named here stay the same on both.
export function buildPublicTheme(app: Theme): Theme {
  const dark = app.palette.mode === 'dark';
  // The letters sit close together, so the words need a little more space between them.
  const heading = { ...display, fontWeight: 800, letterSpacing: '-0.025em', wordSpacing: '0.06em' };
  return createTheme(app, {
    palette: {
      // White on the lighter green of dark mode is hard to read, so its text is dark.
      ...(dark && { primary: { contrastText: '#05211A' } }),
      background: { default: dark ? '#0B1110' : '#FCFCFA', paper: dark ? '#131A19' : '#FFFFFF' },
      text: dark
        ? { primary: '#EEF2F1', secondary: '#9DAAA6' }
        : { primary: ink.text, secondary: '#52635E' },
      divider: dark ? 'rgba(255,255,255,0.1)' : 'rgba(11,48,40,0.12)',
    },
    typography: {
      h1: heading,
      h2: heading,
      h3: heading,
      h4: heading,
      h5: heading,
      h6: { ...heading, letterSpacing: '-0.015em', wordSpacing: '0.04em' },
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: { borderRadius: 10 },
          sizeLarge: { padding: '11px 22px', fontSize: '0.9375rem' },
          containedPrimary: dark
            ? {
                backgroundColor: brand.light,
                color: '#05211A',
                '&:hover': { backgroundColor: '#5CCBB0' },
              }
            : { backgroundColor: ink.main, '&:hover': { backgroundColor: ink.soft } },
          outlinedPrimary: dark
            ? {
                color: '#EEF2F1',
                borderColor: 'rgba(255,255,255,0.24)',
                '&:hover': { borderColor: 'rgba(255,255,255,0.5)' },
              }
            : {
                color: ink.main,
                backgroundColor: '#fff',
                borderColor: alpha(ink.main, 0.22),
                '&:hover': { backgroundColor: '#fff', borderColor: ink.main },
              },
          textPrimary: { color: dark ? '#EEF2F1' : ink.main },
        },
      },
    },
  });
}
