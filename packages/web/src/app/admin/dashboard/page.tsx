'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminShell } from '@/components/admin/AdminShell';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/Badge';
import { adminApi } from '@/lib/admin-api';
import { AdminDashboardStats } from '@/types/admin';

const ORDER_TYPE_LABELS: Record<string, string> = { LOAN: 'Empréstimos', TRADE: 'Trocas', SALE: 'Vendas' };

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .get<AdminDashboardStats>('/admin/dashboard')
      .then(setStats)
      .catch(() => setError('Não foi possível carregar o dashboard.'));
  }, []);

  return (
    <AdminShell title="Visão geral">
      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
      {!stats ? (
        <p className="text-sm text-muted dark:text-muted-dark">Carregando…</p>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card>
              <p className="text-xs font-medium text-muted dark:text-muted-dark">Lojas cadastradas</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{stats.totalStores}</p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-muted dark:text-muted-dark">Lojas verificadas</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">{stats.verifiedStores}</p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-muted dark:text-muted-dark">Negociações</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{stats.totalOrders}</p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-muted dark:text-muted-dark">Produtos anunciados</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{stats.totalProducts}</p>
            </Card>
          </div>

          <Card className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Assinatura única</p>
              <p className="text-xs text-muted dark:text-muted-dark">
                Toda loja verificada paga o mesmo valor — sem tiers.
              </p>
            </div>
            <p className="text-xl font-bold text-primary">{formatCurrency(stats.subscriptionPrice)}/mês</p>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <p className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Lojas por status</p>
              <div className="space-y-2">
                {(['PENDING', 'VERIFIED', 'REJECTED'] as const).map((status) => (
                  <div key={status} className="flex items-center justify-between text-sm">
                    <StatusBadge status={status} />
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {stats.storesByStatus[status] ?? 0}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
            <Card>
              <p className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Negociações por tipo</p>
              <div className="space-y-2">
                {Object.entries(stats.ordersByType).map(([type, count]) => (
                  <div key={type} className="flex items-center justify-between text-sm">
                    <span className="text-slate-600 dark:text-slate-300">{ORDER_TYPE_LABELS[type] ?? type}</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">{count}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Cadastros aguardando revisão</p>
              <Link href="/admin/stores?status=PENDING" className="text-xs font-semibold text-primary">
                Ver todas
              </Link>
            </div>
            {stats.pendingStores.length === 0 ? (
              <p className="text-sm text-muted dark:text-muted-dark">Nenhum cadastro pendente. Tudo em dia.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {stats.pendingStores.map((s) => (
                  <Link
                    key={s.id}
                    href={`/admin/stores/${s.id}`}
                    className="flex items-center justify-between py-2.5 text-sm hover:text-primary"
                  >
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">{s.tradeName}</p>
                      <p className="text-xs text-muted dark:text-muted-dark">
                        {s.cnpj} · {s.city}
                      </p>
                    </div>
                    <span className="text-xs text-muted dark:text-muted-dark">
                      {new Date(s.createdAt).toLocaleDateString('pt-BR')}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </AdminShell>
  );
}
