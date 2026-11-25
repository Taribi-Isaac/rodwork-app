import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {setBearerToken} from '../lib/api';
import {clearToken, getToken, hasToken, saveToken} from '../lib/secureToken';

const ROLE_KEY = 'rodwork.currentRole';

export type AppRole = 'customer' | 'provider';

export type AuthState = {
  isAuthenticated: boolean;
  isLoading: boolean;
  phone?: string;
  userId?: number;
  currentRole: AppRole;
};

type AuthContextValue = AuthState & {
  login: (phone: string, userId: number, token: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  toggleRole: () => Promise<void>;
  setRole: (role: AppRole) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function persistRole(role: AppRole): Promise<void> {
  try {
    await AsyncStorage.setItem(ROLE_KEY, role);
  } catch {
    // Preference persistence is best-effort.
  }
}

export function AuthProvider({children}: {children: React.ReactNode}) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [phone, setPhone] = useState<string | undefined>();
  const [userId, setUserId] = useState<number | undefined>();
  const [currentRole, setCurrentRole] = useState<AppRole>('customer');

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
    let cancelled = false;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(ROLE_KEY);
        if (!cancelled && (stored === 'customer' || stored === 'provider')) {
          setCurrentRole(stored);
        }
      } catch {
        // Keep default customer.
      }
      if (!cancelled) {
        await refreshSession().catch(() => {
          setIsLoading(false);
          setIsAuthenticated(false);
        });
      }
    })();
    return () => {
      cancelled = true;
    };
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

  const setRole = useCallback(async (role: AppRole) => {
    setCurrentRole(role);
    await persistRole(role);
  }, []);

  const toggleRole = useCallback(async () => {
    const next: AppRole = currentRole === 'customer' ? 'provider' : 'customer';
    setCurrentRole(next);
    await persistRole(next);
  }, [currentRole]);

  const value = useMemo(
    () => ({
      isAuthenticated,
      isLoading,
      phone,
      userId,
      currentRole,
      login,
      logout,
      refreshSession,
      toggleRole,
      setRole,
    }),
    [
      isAuthenticated,
      isLoading,
      phone,
      userId,
      currentRole,
      login,
      logout,
      refreshSession,
      toggleRole,
      setRole,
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
