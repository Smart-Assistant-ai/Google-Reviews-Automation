import type { Me, SessionResponse, WorkspaceSummary } from '@replypilot/shared';
import { Snackbar } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api, refreshSession, setAccessToken, setSessionLostHandler } from '../api/client';

// The open workspace. `support` marks one a super admin opened from Admin without being a member,
// where the API gives them the owner's access.
export type CurrentWorkspace = WorkspaceSummary & { support?: true };

interface AuthValue {
  session: Me | null;
  loading: boolean;
  workspace: CurrentWorkspace | null;
  switchWorkspace: (id: string) => void;
  // Super admins only: opens any workspace, their own or a customer's (support access).
  openWorkspace: (target: { id: string; name: string }) => void;
  // Ends support access and goes back to the person's own workspace.
  leaveSupport: () => void;
  login: (body: { email: string; password: string }) => Promise<SessionResponse>;
  signup: (body: object) => Promise<SessionResponse>;
  logout: () => Promise<void>;
  reload: () => Promise<Me | null>;
  // Lets go of a workspace the API says this person was removed from, before the session is read
  // again, so it can't stay open if that read fails.
  forgetWorkspace: (id: string) => void;
  restore: () => Promise<Me | null>;
  clearLocal: () => void;
  // Ends the session here and in every other tab of the app open on this device.
  endSession: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

// Only remembers which workspace was open. It's a convenience, so losing it is harmless.
const WORKSPACE_KEY = 'rp_workspace';
// The customer's workspace a super admin has open, so a reload keeps them there.
const SUPPORT_KEY = 'rp_support_workspace';

// Tabs keep the session in memory, so a tab only finds out about a logout elsewhere on its next
// request. This channel tells every tab on the device straight away.
const LOGOUT_CHANNEL = 'replypilot-logout';

function storedWorkspace(): string | null {
  try {
    return localStorage.getItem(WORKSPACE_KEY);
  } catch {
    return null;
  }
}

type SupportTarget = { id: string; name: string };

function storedSupport(): SupportTarget | null {
  try {
    const raw = localStorage.getItem(SUPPORT_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<SupportTarget>) : null;
    return parsed?.id && parsed.name ? { id: parsed.id, name: parsed.name } : null;
  } catch {
    return null;
  }
}

function remember(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Remembering is optional.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [workspaceId, setWorkspaceId] = useState<string | null>(storedWorkspace);
  const [support, setSupport] = useState<SupportTarget | null>(storedSupport);
  const queryClient = useQueryClient();
  // Counts how often the session has ended here. A request that started before a logout, in this
  // tab or another, mustn't bring the session back when its answer arrives.
  const sessionEnds = useRef(0);
  // Shown wherever "Log out" was clicked, since the app has several of those buttons.
  const [logoutError, setLogoutError] = useState('');

  const clearLocal = useCallback(() => {
    sessionEnds.current += 1;
    setAccessToken(null);
    setSession(null);
    // Support access never outlives the session, so whoever logs in next starts in their own.
    setSupport(null);
    remember(SUPPORT_KEY, null);
    queryClient.clear();
  }, [queryClient]);

  // Browsers only. Node has BroadcastChannel too, and an open one would keep the build, which
  // renders the public pages in Node, from ever finishing. A browser blocking site storage, as
  // Firefox can, refuses to open one; other tabs then hear of a logout on their next request.
  const [channel] = useState(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
    try {
      return new BroadcastChannel(LOGOUT_CHANNEL);
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (!channel) return;
    channel.onmessage = () => clearLocal();
    return () => {
      channel.onmessage = null;
    };
  }, [channel, clearLocal]);
  // Only a deliberate logout is shared. A refresh that fails, maybe on a bad connection, stays in
  // its own tab.
  const endSession = useCallback(() => {
    clearLocal();
    channel?.postMessage('logged-out');
  }, [channel, clearLocal]);

  // A page load has no access token, so ask for one using the cookie.
  const restore = useCallback(async () => {
    try {
      const endsBefore = sessionEnds.current;
      const res = await refreshSession();
      const me = { user: res.user, workspaces: res.workspaces };
      // A token that came back after the session ended isn't kept either; the client sees to that.
      if (sessionEnds.current === endsBefore) setSession(me);
      return me;
    } catch {
      setSession(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSessionLostHandler(clearLocal);
    void restore();
  }, [restore, clearLocal]);

  const accept = useCallback((res: SessionResponse) => {
    setAccessToken(res.accessToken);
    setSession({ user: res.user, workspaces: res.workspaces });
    return res;
  }, []);

  const reload = useCallback(async () => {
    const endsBefore = sessionEnds.current;
    const me = await api.get<Me>('/auth/me');
    if (sessionEnds.current === endsBefore) setSession(me);
    return me;
  }, []);

  const forgetWorkspace = useCallback((id: string) => {
    setSession(
      (current) =>
        current && { ...current, workspaces: current.workspaces.filter((w) => w.id !== id) },
    );
  }, []);

  const workspace = useMemo<CurrentWorkspace | null>(() => {
    if (!session) return null;
    const own = session.workspaces.find((w) => w.id === workspaceId);
    if (own) return own;
    // Only while the session still says super admin; once that's taken away, this falls back.
    if (session.user.superAdmin && support && support.id === workspaceId) {
      return { ...support, role: 'owner', scopeAllLocations: true, support: true };
    }
    return session.workspaces[0] ?? null;
  }, [session, workspaceId, support]);

  const switchWorkspace = useCallback((id: string) => {
    setWorkspaceId(id);
    remember(WORKSPACE_KEY, id);
    // Picking one of your own workspaces ends support access.
    setSupport((current) => {
      if (current && current.id !== id) {
        remember(SUPPORT_KEY, null);
        return null;
      }
      return current;
    });
  }, []);

  const openWorkspace = useCallback(
    (target: SupportTarget) => {
      if (!session?.workspaces.some((w) => w.id === target.id)) {
        setSupport(target);
        remember(SUPPORT_KEY, JSON.stringify(target));
      }
      switchWorkspace(target.id);
    },
    [session, switchWorkspace],
  );

  const leaveSupport = useCallback(() => {
    setSupport(null);
    remember(SUPPORT_KEY, null);
    const home = session?.workspaces[0]?.id ?? null;
    setWorkspaceId(home);
    remember(WORKSPACE_KEY, home);
  }, [session]);

  const value = useMemo<AuthValue>(
    () => ({
      session,
      loading,
      workspace,
      switchWorkspace,
      openWorkspace,
      leaveSupport,
      reload,
      forgetWorkspace,
      restore,
      clearLocal,
      endSession,
      login: async (body) => accept(await api.post<SessionResponse>('/auth/login', body)),
      signup: async (body) => accept(await api.post<SessionResponse>('/auth/signup', body)),
      logout: async () => {
        setLogoutError('');
        try {
          await api.post('/auth/logout');
        } catch (err) {
          // The server still has the session, so a reload would bring it back. This tab stays
          // logged in and says why, and other tabs are left alone.
          setLogoutError(`Couldn't log out. ${(err as Error).message}`);
          return;
        }
        endSession();
      },
    }),
    [
      session,
      loading,
      workspace,
      switchWorkspace,
      openWorkspace,
      leaveSupport,
      reload,
      forgetWorkspace,
      restore,
      clearLocal,
      endSession,
      accept,
    ],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <Snackbar
        open={!!logoutError}
        autoHideDuration={6000}
        onClose={() => setLogoutError('')}
        message={logoutError}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
