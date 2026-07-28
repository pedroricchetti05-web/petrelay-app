'use client';

import { useEffect, useRef, useState, FormEvent } from 'react';
import { useParams } from 'next/navigation';
import { Send } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { useAuth } from '@/lib/auth-context';
import { useSocket } from '@/hooks/useSocket';
import { api } from '@/lib/api';
import type { Conversation, Message } from '@/types';

export default function ChatThreadPage() {
  const { id } = useParams<{ id: string }>();
  const { store } = useAuth();
  const socketRef = useSocket();

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [counterpartName, setCounterpartName] = useState('Chat');
  const [messages, setMessages] = useState<Message[]>([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .get<{ conversation: Conversation; messages: Message[] }>(`/conversations/${id}/messages`)
      .then(({ conversation: conv, messages: msgs }) => {
        setConversation(conv);
        setMessages(msgs);
        const counterpartId = store && conv.storeAId === store.id ? conv.storeBId : conv.storeAId;
        if (counterpartId) {
          api
            .get<{ tradeName: string }>(`/stores/${counterpartId}`)
            .then((s) => setCounterpartName(s.tradeName))
            .catch(() => {});
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id, store]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    function onNewMessage(message: Message) {
      if (message.conversationId === id) {
        setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
      }
    }
    socket.on('newMessage', onNewMessage);
    return () => {
      socket.off('newMessage', onNewMessage);
    };
  }, [socketRef, id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const text = content.trim();
    if (!text) return;
    setContent('');

    const socket = socketRef.current;
    if (socket?.connected) {
      socket.emit('sendMessage', { conversationId: id, content: text });
    } else {
      try {
        const message = await api.post<Message>(`/conversations/${id}/messages`, { content: text });
        setMessages((prev) => [...prev, message]);
      } catch {
        setContent(text);
      }
    }
  }

  return (
    <AppShell title={counterpartName}>
      <div className="flex h-[calc(100vh-11rem)] flex-col">
        <div className="flex-1 space-y-2 overflow-y-auto pb-3">
          {loading ? (
            <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">Carregando…</p>
          ) : messages.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">
              Diga olá para iniciar a conversa.
            </p>
          ) : (
            messages.map((m) => {
              const mine = m.senderStoreId === store?.id;
              return (
                <div key={m.id} className={'flex ' + (mine ? 'justify-end' : 'justify-start')}>
                  <div
                    className={
                      'max-w-[75%] rounded-2xl px-3.5 py-2 text-sm ' +
                      (mine
                        ? 'bg-primary text-white'
                        : 'bg-white text-slate-800 dark:bg-slate-800 dark:text-slate-100')
                    }
                  >
                    {m.content}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <input
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Escreva uma mensagem…"
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-primary focus:outline-none dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            type="submit"
            className="rounded-xl bg-primary p-2.5 text-white disabled:opacity-50"
            disabled={!content.trim()}
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </AppShell>
  );
}
