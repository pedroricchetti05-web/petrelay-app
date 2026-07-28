'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api';
import type { Conversation } from '@/types';

export default function ChatListPage() {
  const { store } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<Conversation[]>('/conversations/mine')
      .then(setConversations)
      .catch(() => setConversations([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell title="Chat">
      {loading ? (
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">Carregando…</p>
      ) : conversations.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">
          Nenhuma conversa ainda. Elas aparecem automaticamente quando você negocia um produto.
        </p>
      ) : (
        <div className="space-y-2">
          {conversations.map((c) => {
            const counterpart = c.storeAId === store?.id ? c.storeB : c.storeA;
            const lastMessage = c.messages?.[0];
            return (
              <Link
                key={c.id}
                href={`/chat/${c.id}`}
                className="flex items-center justify-between gap-3 rounded-card border border-slate-100 bg-white p-3.5 shadow-card dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {counterpart?.tradeName ?? 'Loja'}
                  </p>
                  <p className="truncate text-xs text-muted dark:text-muted-dark">
                    {lastMessage?.content ?? 'Nenhuma mensagem ainda'}
                  </p>
                </div>
                {lastMessage && (
                  <span className="shrink-0 text-[11px] text-muted dark:text-muted-dark">
                    {new Date(lastMessage.createdAt).toLocaleDateString('pt-BR')}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
