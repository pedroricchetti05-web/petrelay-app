'use client';

import { ReactNode, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import clsx from 'clsx';
import { LayoutDashboard, Store, LogOut } from 'lucide-react';
import { useAdminAuth } from '@/lib/admin-auth-context';

const NAV_ITEMS = [
  { href: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/stores', label: 'Lojas', icon: Store },
];

// Casca própria do painel administrativo — deliberadamente separada do AppShell de loja
// (layout desktop-first, sem bottom-nav, com botão de logout visível). Garante que só o
// admin logado (token próprio, ver AdminAuthProvider) veja essas telas.
export function AdminShell({ title, children }: { title: string; children: ReactNode }) {
  const { adminLogin, loading, logout } = useAdminAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !adminLogin) router.replace('/admin/login');
  }, [loading, adminLogin, router]);

  if (loading || !adminLogin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <p className="text-sm text-muted dark:text-muted-dark">Carregando…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-10 border-b border-slate-100 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">Painel Administrativo</p>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
          </div>
          <div className="flex items-center gap-1">
            <nav className="mr-2 flex items-center gap-1">
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const active = pathname?.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={clsx(
                      'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      active
                        ? 'bg-primary-light text-primary'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                    )}
                  >
                    <Icon size={16} />
                    {label}
                  </Link>
                );
              })}
            </nav>
            <span className="hidden text-sm text-muted dark:text-muted-dark sm:inline">{adminLogin}</span>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-300"
            >
              <LogOut size={16} />
              Sair
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
