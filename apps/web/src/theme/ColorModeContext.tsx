import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { MODE_KEY, savedMode, type Mode } from './colorMode';
import { buildTheme } from './index';

const ColorModeContext = createContext<{ mode: Mode; toggle: () => void }>({
  mode: 'light',
  toggle: () => {},
});

function readStored(): Mode {
  try {
    return savedMode(localStorage.getItem(MODE_KEY));
  } catch {
    return 'light';
  }
}

export function ColorModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState(readStored);
  const theme = useMemo(() => buildTheme(mode), [mode]);
  // index.html reads this before the app loads. Keeping it in step lets the page around the app,
  // such as the area shown when it bounces past its end, follow a change.
  // So does the colour of a phone browser's bar.
  useEffect(() => {
    if (mode === 'dark') document.documentElement.dataset.mode = 'dark';
    else delete document.documentElement.dataset.mode;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme.palette.background.default);
  }, [mode, theme]);

  // A change in another tab of the site comes here too, so every open tab shows the same mode.
  // It reads what is saved now rather than the value the change carried, because changes can
  // arrive late: one made here in the meantime would otherwise be undone by an older one.
  useEffect(() => {
    const follow = (event: StorageEvent) => {
      if (event.key === MODE_KEY) setMode(readStored());
    };
    window.addEventListener('storage', follow);
    return () => window.removeEventListener('storage', follow);
  }, []);

  const toggle = () => {
    const next = mode === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(MODE_KEY, next);
    } catch {
      // ignore storage failures
    }
    setMode(next);
  };

  return (
    <ColorModeContext.Provider value={{ mode, toggle }}>
      <ThemeProvider theme={theme}>
        {/* Tells the browser which mode is on, so its own parts, such as scrollbars, follow it. */}
        <CssBaseline enableColorScheme />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}

export const useColorMode = () => useContext(ColorModeContext);
