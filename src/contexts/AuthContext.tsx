import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {setBearerToken} from '../lib/api';
import {clearToken, getToken, hasToken, saveToken} from '../lib/secureToken';

export type AuthState = {
  isAuthenticated: boolean;
  isLoading: boolean;
  phone?: string;
  userId?: number;
};

type AuthContextValue = AuthState & {
  login: (phone: string, userId: number, token: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({children}: {children: React.ReactNode}) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [phone, setPhone] = useState<string | undefined>();
  const [userId, setUserId] = useState<number | undefined>();

  const refreshSession = useCallback(async () => {
    const present = await hasToken();
    if (!present) {
      setBearerToken(null);
      setIsAuthenticated(false);
      setPhone(undefined);
      setUserId(undefined);
      setIsLoading(false);
      return;
    }
    const token = await getToken();
    setBearerToken(token);
    setIsAuthenticated(Boolean(token));
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refreshSession().catch(() => {
      setIsLoading(false);
      setIsAuthenticated(false);
    });
  }, [refreshSession]);

  const login = useCallback(
    async (nextPhone: string, nextUserId: number, token: string) => {
      await saveToken(token);
      setBearerToken(token);
      setPhone(nextPhone);
      setUserId(nextUserId);
      setIsAuthenticated(true);
    },
    [],
  );

  const logout = useCallback(async () => {
    await clearToken();
    setBearerToken(null);
    setPhone(undefined);
    setUserId(undefined);
    setIsAuthenticated(false);
  }, []);

  const value = useMemo(
    () => ({
      isAuthenticated,
      isLoading,
      phone,
      userId,
      login,
      logout,
      refreshSession,
    }),
    [
      isAuthenticated,
      isLoading,
      phone,
      userId,
      login,
      logout,
      refreshSession,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
