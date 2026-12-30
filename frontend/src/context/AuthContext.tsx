import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Toast from 'react-native-toast-message';
import {
  fetchMe,
  loginWithBizFolio,
  LoginBizFolioInput,
  RegisterBizFolioInput,
  registerViaBizFolio,
} from '../api/auth.api';
import { setUnauthorizedHandler } from '../api/client';
import { User, Workspace } from '../types/domain';
import { parseApiError } from '../utils/errors';
import {
  clearSessionStorage,
  getCachedJson,
  getToken,
  saveCachedJson,
  saveToken,
  USER_KEY,
  WORKSPACE_KEY,
} from '../utils/storage';

interface AuthContextValue {
  user: User | null;
  workspace: Workspace | null;
  activeYear: number;
  setActiveYear: (year: number) => void;
  isHydrating: boolean;
  isAuthenticated: boolean;
  isOwner: boolean;
  signInWithBizFolio: (input: LoginBizFolioInput) => Promise<void>;
  registerAccount: (input: RegisterBizFolioInput) => Promise<void>;
  signOut: (toastMessage?: string) => Promise<void>;
  refreshSession: () => Promise<void>;
  updateLocalWorkspace: (ws: Workspace) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [activeYear, setActiveYear] = useState<number>(new Date().getFullYear());
  const [isHydrating, setIsHydrating] = useState<boolean>(true);

  const signOut = useCallback(async (toastMessage?: string) => {
    await clearSessionStorage();
    setUser(null);
    setWorkspace(null);
    if (toastMessage) {
      Toast.show({
        type: 'info',
        text1: 'Signed out',
        text2: toastMessage,
      });
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      setUser(null);
      setWorkspace(null);
      Toast.show({
        type: 'error',
        text1: 'Session ended',
        text2: msg,
      });
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const persistSession = useCallback(async (token: string, nextUser: User, nextWorkspace: Workspace) => {
    await Promise.all([
      saveToken(token),
      saveCachedJson(USER_KEY, nextUser),
      saveCachedJson(WORKSPACE_KEY, nextWorkspace),
    ]);
    setUser(nextUser);
    setWorkspace(nextWorkspace);
    setActiveYear(nextWorkspace.defaultSeasonYear || new Date().getFullYear());
  }, []);

  const refreshSession = useCallback(async () => {
    const me = await fetchMe();
    await Promise.all([
      saveCachedJson(USER_KEY, me.user),
      saveCachedJson(WORKSPACE_KEY, me.workspace),
    ]);
    setUser(me.user);
    setWorkspace(me.workspace);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const token = await getToken();
        if (!token) return;

        const [cachedUser, cachedWs] = await Promise.all([
          getCachedJson<User>(USER_KEY),
          getCachedJson<Workspace>(WORKSPACE_KEY),
        ]);

        if (mounted && cachedUser && cachedWs) {
          setUser(cachedUser);
          setWorkspace(cachedWs);
          setActiveYear(cachedWs.defaultSeasonYear || new Date().getFullYear());
        }

        // Validate silently against live backend (ignores transient cold-start/offline)
        try {
          const me = await fetchMe();
          if (!mounted) return;
          setUser(me.user);
          setWorkspace(me.workspace);
          setActiveYear(me.workspace.defaultSeasonYear || new Date().getFullYear());
          await Promise.all([
            saveCachedJson(USER_KEY, me.user),
            saveCachedJson(WORKSPACE_KEY, me.workspace),
          ]);
        } catch (err) {
          const parsed = parseApiError(err);
          if (parsed.status === 401 || parsed.status === 403) {
            await clearSessionStorage();
            if (mounted) {
              setUser(null);
              setWorkspace(null);
            }
          }
        }
      } finally {
        if (mounted) setIsHydrating(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const signInWithBizFolio = useCallback(
    async (input: LoginBizFolioInput) => {
      const payload = await loginWithBizFolio(input);
      await persistSession(payload.token, payload.user, payload.workspace);
    },
    [persistSession]
  );

  const registerAccount = useCallback(
    async (input: RegisterBizFolioInput) => {
      const payload = await registerViaBizFolio(input);
      await persistSession(payload.token, payload.user, payload.workspace);
    },
    [persistSession]
  );

  const updateLocalWorkspace = useCallback((ws: Workspace) => {
    setWorkspace(ws);
    setActiveYear(ws.defaultSeasonYear);
    saveCachedJson(WORKSPACE_KEY, ws).catch(() => {});
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      workspace,
      activeYear,
      setActiveYear,
      isHydrating,
      isAuthenticated: Boolean(user),
      isOwner: user?.role === 'owner',
      signInWithBizFolio,
      registerAccount,
      signOut,
      refreshSession,
      updateLocalWorkspace,
    }),
    [
      user,
      workspace,
      activeYear,
      isHydrating,
      signInWithBizFolio,
      registerAccount,
      signOut,
      refreshSession,
      updateLocalWorkspace,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
