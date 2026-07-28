'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import type { Notification } from '@/types';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    api
      .get<Notification[]>('/notifications/mine')
      .then(setNotifications)
      .catch(() => setNotifications([]))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function markRead(id: string) {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    try {
      await api.patch(`/notifications/${id}/read`);
    } catch {
      load();
    }
  }

  async function markAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await api.patch('/notifications/read-all');
    } catch {
      load();
    }
  }

  const hasUnread = notifications.some((n) => !n.isRead);

  return (
    <AppShell title="Notificações">
      {hasUnread && (
        <div className="mb-3 flex justify-end">
          <Button variant="ghost" onClick={markAllRead}>
            Marcar todas como lidas
          </Button>
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">Carregando…</p>
      ) : notifications.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">Nenhuma notificação por aqui.</p>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <button
              key={n.id}
              onClick={() => !n.isRead && markRead(n.id)}
              className={
                'flex w-full flex-col gap-0.5 rounded-card border p-3.5 text-left shadow-card ' +
                (n.isRead
                  ? 'border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900'
                  : 'border-primary/30 bg-primary-light dark:border-primary/40 dark:bg-slate-900')
              }
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</p>
              <p className="text-sm text-slate-600 dark:text-slate-300">{n.body}</p>
              <p className="text-[11px] text-muted dark:text-muted-dark">
                {new Date(n.createdAt).toLocaleString('pt-BR')}
              </p>
            </button>
          ))}
        </div>
      )}
    </AppShell>
  );
}
