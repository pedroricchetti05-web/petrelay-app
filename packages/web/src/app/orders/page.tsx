'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { StatusBadge } from '@/components/ui/Badge';
import { api } from '@/lib/api';
import type { Order } from '@/types';

const TYPE_LABELS: Record<string, string> = { LOAN: 'Empréstimo', TRADE: 'Troca', SALE: 'Venda' };

export default function OrdersPage() {
  const [as, setAs] = useState<'owner' | 'requester'>('owner');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get<Order[]>(`/orders/mine?as=${as}`)
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, [as]);

  return (
    <AppShell title="Pedidos">
      <div className="mb-4 flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        <button
          onClick={() => setAs('owner')}
          className={
            'flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ' +
            (as === 'owner' ? 'bg-white text-primary shadow-sm dark:bg-slate-900' : 'text-muted dark:text-muted-dark')
          }
        >
          Recebidos
        </button>
        <button
          onClick={() => setAs('requester')}
          className={
            'flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ' +
            (as === 'requester' ? 'bg-white text-primary shadow-sm dark:bg-slate-900' : 'text-muted dark:text-muted-dark')
          }
        >
          Meus pedidos
        </button>
      </div>

      {loading ? (
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">Carregando…</p>
      ) : orders.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">
          {as === 'owner' ? 'Nenhum pedido recebido ainda.' : 'Você ainda não fez nenhum pedido.'}
        </p>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <Link
              key={o.id}
              href={`/orders/${o.id}`}
              className="flex items-center justify-between gap-3 rounded-card border border-slate-100 bg-white p-3.5 shadow-card dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{o.product?.name}</p>
                <p className="text-xs text-muted dark:text-muted-dark">
                  {TYPE_LABELS[o.type]} · {as === 'owner' ? o.requesterStore?.tradeName : o.ownerStore?.tradeName}
                </p>
              </div>
              <StatusBadge status={o.status} />
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}
