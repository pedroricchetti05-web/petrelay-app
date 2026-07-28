'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { ProductCard } from '@/components/products/ProductCard';
import { NearbyStoresPanel } from '@/components/map/NearbyStoresPanel';
import { api } from '@/lib/api';
import type { Category, PaginatedResult, Product } from '@/types';

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<Category[]>('/categories').then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: '1', limit: '20' });
    if (activeCategory) params.set('categoryId', activeCategory);

    api
      .get<PaginatedResult<Product>>(`/products?${params.toString()}`)
      .then((res) => setProducts(res.items))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [activeCategory]);

  return (
    <AppShell title="PetRelay">
      <NearbyStoresPanel />

      <Link
        href="/search"
        className="mb-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-muted dark:border-slate-700 dark:bg-slate-900 dark:text-muted-dark"
      >
        <Search size={16} />
        Buscar produtos entre lojistas…
      </Link>

      {categories.length > 0 && (
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveCategory(null)}
            className={
              'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ' +
              (activeCategory === null ? 'bg-primary text-white' : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300')
            }
          >
            Todos
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveCategory(c.id)}
              className={
                'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ' +
                (activeCategory === c.id ? 'bg-primary text-white' : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300')
              }
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">Carregando produtos…</p>
      ) : products.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">
          Nenhum produto disponível por aqui ainda.
        </p>
      ) : (
        <div className="space-y-3">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </AppShell>
  );
}
