'use client';

import Link from 'next/link';
import { Bell, User } from 'lucide-react';

export function TopBar({ title }: { title: string }) {
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-4 py-3.5 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
      <div className="flex items-center gap-1">
        <Link
          href="/notifications"
          className="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Notificações"
        >
          <Bell size={20} />
        </Link>
        <Link
          href="/profile"
          className="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Perfil da loja"
        >
          <User size={20} />
        </Link>
      </div>
    </header>
  );
}
