'use client';

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { adminApi } from './admin-api';
import { adminTokenStorage, decodeAdminJwtPayload } from './admin-tokens';

interface AdminAuthState {
  adminLogin: string | null;
  loading: boolean;
}

interface AdminAuthContextValue extends AdminAuthState {
  login: (login: string, password: string) => Promise<void>;
  logout: () => void;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AdminAuthState>({ adminLogin: null, loading: true });
  const router = useRouter();

  useEffect(() => {
    const token = adminTokenStorage.getAccessToken();
    if (!token) {
      setState({ adminLogin: null, loading: false });
      return;
    }
    const payload = decodeAdminJwtPayload(token);
    const expired = payload ? payload.exp * 1000 < Date.now() : true;
    if (!payload || expired) {
      adminTokenStorage.clear();
      setState({ adminLogin: null, loading: false });
      return;
    }
    setState({ adminLogin: payload.sub, loading: false });
  }, []);

  const login = useCallback(
    async (adminLogin: string, password: string) => {
      const data = await adminApi.post<{ accessToken: string }>(
        '/admin/auth/login',
        { login: adminLogin, password },
        { auth: false },
      );
      adminTokenStorage.setAccessToken(data.accessToken);
      setState({ adminLogin, loading: false });
      router.push('/admin/dashboard');
    },
    [router],
  );

  const logout = useCallback(() => {
    adminTokenStorage.clear();
    setState({ adminLogin: null, loading: false });
    router.push('/admin/login');
  }, [router]);

  return (
    <AdminAuthContext.Provider value={{ ...state, login, logout }}>{children}</AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth precisa estar dentro de <AdminAuthProvider>.');
  return ctx;
}
