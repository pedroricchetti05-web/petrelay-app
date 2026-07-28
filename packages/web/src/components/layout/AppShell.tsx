'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { TopBar } from './TopBar';
import { BottomNav } from './BottomNav';
import { useAuth } from '@/lib/auth-context';

// Casca comum das telas autenticadas — mantém TopBar/BottomNav consistentes,
// um max-width central (o app é otimizado para mobile mas roda bem em desktop),
// e garante que só lojas logadas vejam essas telas (redireciona para /login senão).
export function AppShell({ title, children }: { title: string; children: ReactNode }) {
  const { store, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !store) router.replace('/login');
  }, [loading, store, router]);

  if (loading || !store) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <p className="text-sm text-muted dark:text-muted-dark">Carregando…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-xl">
        <TopBar title={title} />
        <main className="px-4 pb-24 pt-4">{children}</main>
        <BottomNav />
      </div>
    </div>
  );
}
