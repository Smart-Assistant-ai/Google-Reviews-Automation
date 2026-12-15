import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { StrictMode, useEffect } from 'react';
import App from './App';
import AccessWatcher from './auth/AccessWatcher';
import ErrorBoundary from './components/ErrorBoundary';
import { AuthProvider } from './auth/AuthContext';
import { ColorModeProvider } from './theme/ColorModeContext';

// The app with everything it sits in, apart from the router. The browser runs it inside a
// BrowserRouter, and the build renders the public pages with it inside a StaticRouter, so the
// pages built ahead of time are the same ones the app shows.
//
// The error boundary sits around the sign-in state as well as the pages, so a failure in either
// shows a way back. The note for an app that never draws (see index.html) goes only once the app
// has drawn, so a failure before that still leaves it to show. So does the cover over a page built
// light while dark mode is on.
export default function AppRoot({ queryClient }: { queryClient: QueryClient }) {
  useEffect(() => {
    document.getElementById('boot-fallback')?.remove();
    document.getElementById('root')?.setAttribute('data-drawn', '');
  }, []);
  return (
    <StrictMode>
      <ColorModeProvider>
        <QueryClientProvider client={queryClient}>
          <ErrorBoundary>
            <AuthProvider>
              <App />
              <AccessWatcher />
            </AuthProvider>
          </ErrorBoundary>
        </QueryClientProvider>
      </ColorModeProvider>
    </StrictMode>
  );
}
