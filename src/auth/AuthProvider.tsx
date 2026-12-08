import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';

import {
  authApi,
  clearTokens,
  getApiErrorMessage,
  onAuthExpired,
  readTokens,
  writeTokens,
} from '@/api';
import type { Role, User } from '@/api/types';

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  sessionError: string | null;
  sessionNonce: number;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  reloadSession: () => Promise<void>;
  refreshProfile: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchSessionProfile(): Promise<{
  user: User | null;
  error: string | null;
}> {
  const tokens = await readTokens();
  if (!tokens) {
    return { user: null, error: null };
  }
  try {
    const profile = await authApi.profile();
    return { user: profile, error: null };
  } catch (error) {
    return { user: null, error: getApiErrorMessage(error) };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sessionNonce, setSessionNonce] = useState(0);

  const reloadSession = useCallback(async () => {
    setReady(false);
    setSessionError(null);
    const result = await fetchSessionProfile();
    setUser(result.user);
    setSessionError(result.error);
    setReady(true);
  }, []);

  const refreshProfile = useCallback(async () => {
    const tokens = await readTokens();
    if (!tokens) return null;
    try {
      const profile = await authApi.profile();
      setUser(profile);
      return profile;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchSessionProfile().then((result) => {
      if (!active) return;
      setUser(result.user);
      setSessionError(result.error);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return onAuthExpired(() => {
      setUser(null);
      setSessionNonce((n) => n + 1);
      queryClient.clear();
      setSessionError('Your session expired. Sign in again to continue.');
    });
  }, [queryClient]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await authApi.login(email, password);
    if (!response.user.is_email_verified) {
      await clearTokens();
      setUser(null);
      setSessionNonce((n) => n + 1);
      setSessionError(null);
      return response.user;
    }
    await writeTokens(response.tokens);
    setUser(response.user);
    setSessionNonce((n) => n + 1);
    setSessionError(null);
    return response.user;
  }, []);

  const logout = useCallback(async () => {
    const tokens = await readTokens();
    try {
      if (tokens?.refresh) {
        await authApi.logout(tokens.refresh);
      }
    } catch {
      // Always clear local session even if backend logout fails.
    } finally {
      await clearTokens();
      queryClient.clear();
      setUser(null);
      setSessionNonce((n) => n + 1);
      setSessionError(null);
    }
  }, [queryClient]);

  const value = useMemo(
    () => ({
      user,
      ready,
      sessionError,
      sessionNonce,
      login,
      logout,
      reloadSession,
      refreshProfile,
    }),
    [
      user,
      ready,
      sessionError,
      sessionNonce,
      login,
      logout,
      reloadSession,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used within AuthProvider.');
  }
  return value;
}

export function roleHome(role: Role): string {
  const paths: Record<Role, string> = {
    FARMER: '/(farmer)',
    COLLECTOR: '/(collector)',
    LAB: '/(lab)',
    FACTORY: '/(factory)',
    ADMIN: '/admin',
  };
  return paths[role];
}
