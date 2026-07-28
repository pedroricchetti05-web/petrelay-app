'use client';

import { FormEvent, useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { ProductCard } from '@/components/products/ProductCard';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import type { Category, OrderType, PaginatedResult, Product } from '@/types';

const TYPE_OPTIONS: { value: OrderType | ''; label: string }[] = [
  { value: '', label: 'Qualquer tipo' },
  { value: 'SALE', label: 'Venda' },
  { value: 'LOAN', label: 'Empréstimo' },
  { value: 'TRADE', label: 'Troca' },
];

export default function SearchPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [city, setCity] = useState('');
  const [type, setType] = useState<OrderType | ''>('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PaginatedResult<Product> | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    api.get<Category[]>('/categories').then(setCategories).catch(() => setCategories([]));
  }, []);

  async function runSearch(targetPage: number) {
    setLoading(true);
    setSearched(true);
    const params = new URLSearchParams({ page: String(targetPage), limit: '20' });
    if (q) params.set('q', q);
    if (categoryId) params.set('categoryId', categoryId);
    if (city) params.set('city', city);
    if (type) params.set('type', type);

    try {
      const res = await api.get<PaginatedResult<Product>>(`/products?${params.toString()}`);
      setResult(res);
      setPage(targetPage);
    } catch {
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    runSearch(1);
  }

  return (
    <AppShell title="Buscar">
      <form onSubmit={handleSubmit} className="space-y-3">
        <Input placeholder="Nome, marca ou descrição…" value={q} onChange={(e) => setQ(e.target.value)} />

        <div className="grid grid-cols-2 gap-3">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">Todas categorias</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={type}
            onChange={(e) => setType(e.target.value as OrderType | '')}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            {TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        <Input placeholder="Cidade" value={city} onChange={(e) => setCity(e.target.value)} />

        <Button type="submit" className="w-full" loading={loading}>
          Buscar
        </Button>
      </form>

      <div className="mt-6 space-y-3">
        {!searched ? (
          <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">
            Use os filtros acima para encontrar produtos em outras lojas.
          </p>
        ) : loading ? (
          <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">Buscando…</p>
        ) : !result || result.items.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">Nada encontrado com esses filtros.</p>
        ) : (
          <>
            {result.items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
            {result.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <Button variant="secondary" disabled={page <= 1} onClick={() => runSearch(page - 1)}>
                  Anterior
                </Button>
                <span className="text-xs text-muted dark:text-muted-dark">
                  Página {page} de {result.totalPages}
                </span>
                <Button variant="secondary" disabled={page >= result.totalPages} onClick={() => runSearch(page + 1)}>
                  Próxima
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
