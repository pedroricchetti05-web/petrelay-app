'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { AdminShell } from '@/components/admin/AdminShell';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import { adminApi } from '@/lib/admin-api';
import { AdminStoreListItem } from '@/types/admin';
import { PaginatedResult, VerificationStatus } from '@/types';

const STATUS_OPTIONS: { value: '' | VerificationStatus; label: string }[] = [
  { value: '', label: 'Todos os status' },
  { value: 'PENDING', label: 'Pendentes' },
  { value: 'VERIFIED', label: 'Verificadas' },
  { value: 'REJECTED', label: 'Recusadas' },
];

// useSearchParams exige um limite de Suspense em volta pra não quebrar o build estático do
// Next (a página em si depende da query string, então não faz sentido pré-renderizar).
export default function AdminStoresPage() {
  return (
    <Suspense fallback={null}>
      <AdminStoresPageInner />
    </Suspense>
  );
}

function AdminStoresPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [status, setStatus] = useState<string>(searchParams.get('status') ?? '');
  const [q, setQ] = useState(searchParams.get('q') ?? '');
  const [sortBy, setSortBy] = useState<'recent' | 'score'>((searchParams.get('sortBy') as 'score') ?? 'recent');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PaginatedResult<AdminStoreListItem> | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchStores = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (q) params.set('q', q);
    params.set('sortBy', sortBy);
    params.set('page', String(page));
    adminApi
      .get<PaginatedResult<AdminStoreListItem>>(`/admin/stores?${params.toString()}`)
      .then(setResult)
      .finally(() => setLoading(false));
  }, [status, q, sortBy, page]);

  useEffect(() => {
    fetchStores();
  }, [fetchStores]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    fetchStores();
  }

  return (
    <AdminShell title="Lojas">
      <Card className="mb-4">
        <form onSubmit={handleSearch} className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <Input
              id="q"
              label="Buscar"
              placeholder="Nome fantasia, razão social ou CNPJ"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Status</span>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
                router.replace(e.target.value ? `/admin/stores?status=${e.target.value}` : '/admin/stores');
              }}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Ordenar por</span>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as 'recent' | 'score');
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="recent">Mais recentes</option>
              <option value="score">Score de reputação</option>
            </select>
          </label>
          <Button type="submit" variant="secondary">
            <Search size={16} />
            Buscar
          </Button>
        </form>
      </Card>

      <Card className="p-0">
        {loading ? (
          <p className="p-4 text-sm text-muted dark:text-muted-dark">Carregando…</p>
        ) : !result || result.items.length === 0 ? (
          <p className="p-4 text-sm text-muted dark:text-muted-dark">Nenhuma loja encontrada.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {result.items.map((store) => (
              <Link
                key={store.id}
                href={`/admin/stores/${store.id}`}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{store.tradeName}</p>
                  <p className="text-xs text-muted dark:text-muted-dark">
                    {store.cnpj} · {store.city}/{store.state} · {store.email}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted dark:text-muted-dark">
                  <span>{store.completedOrders} negociações concluídas</span>
                  {typeof store.score === 'number' && (
                    <span className="font-semibold text-primary">score {store.score}</span>
                  )}
                  <StatusBadge status={store.verificationStatus} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {result && result.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3">
          <Button variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Anterior
          </Button>
          <span className="text-sm text-muted dark:text-muted-dark">
            Página {result.page} de {result.totalPages}
          </span>
          <Button variant="ghost" disabled={page >= result.totalPages} onClick={() => setPage((p) => p + 1)}>
            Próxima
          </Button>
        </div>
      )}
    </AdminShell>
  );
}
