'use client';

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './api';
import { tokenStorage } from './tokens';
import type { StoreProfile } from '@/types';

interface AuthState {
  store: StoreProfile | null;
  loading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshStore: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ store: null, loading: true });
  const router = useRouter();

  const refreshStore = useCallback(async () => {
    if (!tokenStorage.getAccessToken()) {
      setState({ store: null, loading: false });
      return;
    }
    try {
      const store = await api.get<StoreProfile>('/stores/me');
      setState({ store, loading: false });
    } catch {
      tokenStorage.clear();
      setState({ store: null, loading: false });
    }
  }, []);

  useEffect(() => {
    refreshStore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await api.post<{ accessToken: string; refreshToken: string; storeId: string }>(
        '/auth/login',
        { email, password },
        { auth: false },
      );
      tokenStorage.setTokens(data.accessToken, data.refreshToken);
      await refreshStore();
      router.push('/home');
    },
    [refreshStore, router],
  );

  const logout = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken) await api.post('/auth/logout', { refreshToken });
    } finally {
      tokenStorage.clear();
      setState({ store: null, loading: false });
      router.push('/login');
    }
  }, [router]);

  return (
    <AuthContext.Provider value={{ ...state, login, logout, refreshStore }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>.');
  return ctx;
}
