'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatusBadge } from '@/components/ui/Badge';
import { useAuth } from '@/lib/auth-context';
import { api, ApiError } from '@/lib/api';
import type { Order, OrderType, PaginatedResult, Product } from '@/types';

const CONDITION_LABELS: Record<string, string> = { NEW: 'Novo', SEMI_NEW: 'Seminovo', USED: 'Usado' };

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { store } = useAuth();

  const [product, setProduct] = useState<Product | null>(null);
  const [activePhoto, setActivePhoto] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [mode, setMode] = useState<OrderType | null>(null);
  const [loanDays, setLoanDays] = useState('30');
  const [ownProducts, setOwnProducts] = useState<Product[]>([]);
  const [offeredProductId, setOfferedProductId] = useState('');
  const [agreedPrice, setAgreedPrice] = useState('');

  useEffect(() => {
    api
      .get<Product>(`/products/${id}`)
      .then(setProduct)
      .catch(() => setError('Produto não encontrado.'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (mode === 'TRADE' && store) {
      api
        .get<PaginatedResult<Product>>(`/products?storeId=${store.id}&limit=50`)
        .then((res) => setOwnProducts(res.items.filter((p) => p.status === 'AVAILABLE')))
        .catch(() => setOwnProducts([]));
    }
  }, [mode, store]);

  const isOwnStore = product && store && product.storeId === store.id;

  async function submitOrder() {
    if (!product || !mode) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { type: mode, productId: product.id };
      if (mode === 'LOAN') payload.loanDays = Number(loanDays);
      if (mode === 'TRADE') payload.offeredProductId = offeredProductId;
      if (mode === 'SALE' && agreedPrice) payload.agreedPrice = Number(agreedPrice);

      const order = await api.post<Order>('/orders', payload);
      router.push(`/orders/${order.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível enviar o pedido.');
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <AppShell title="Produto">
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">Carregando…</p>
      </AppShell>
    );
  }

  if (!product) {
    return (
      <AppShell title="Produto">
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">{error ?? 'Produto não encontrado.'}</p>
      </AppShell>
    );
  }

  return (
    <AppShell title="Produto">
      <div className="space-y-4">
        <div className="aspect-square overflow-hidden rounded-card bg-slate-100 dark:bg-slate-800">
          {product.photos[activePhoto] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.photos[activePhoto].url} alt={product.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-muted">Sem foto</div>
          )}
        </div>
        {product.photos.length > 1 && (
          <div className="flex gap-2 overflow-x-auto">
            {product.photos.map((photo, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={photo.id}
                src={photo.url}
                alt=""
                onClick={() => setActivePhoto(i)}
                className={
                  'h-14 w-14 shrink-0 cursor-pointer rounded-lg object-cover ' +
                  (i === activePhoto ? 'ring-2 ring-primary' : 'opacity-70')
                }
              />
            ))}
          </div>
        )}

        <Card className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">{product.name}</h1>
            <StatusBadge status={product.status} />
          </div>
          <button
            onClick={() => router.push(`/stores/${product.storeId}`)}
            className="text-sm font-medium text-primary"
          >
            {product.store?.tradeName} · {product.city}
          </button>
          <p className="text-sm text-slate-600 dark:text-slate-300">{product.description}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-muted dark:text-muted-dark">
            {product.brand && <span>Marca: {product.brand}</span>}
            <span>Condição: {CONDITION_LABELS[product.condition]}</span>
            <span>Quantidade: {product.quantity}</span>
            {product.expirationDate && (
              <span>Validade: {new Date(product.expirationDate).toLocaleDateString('pt-BR')}</span>
            )}
          </div>
        </Card>

        {isOwnStore ? (
          <p className="rounded-xl bg-slate-100 p-3 text-center text-sm text-muted dark:bg-slate-800 dark:text-muted-dark">
            Este é um anúncio da sua própria loja.
          </p>
        ) : product.status !== 'AVAILABLE' ? (
          <p className="rounded-xl bg-slate-100 p-3 text-center text-sm text-muted dark:bg-slate-800 dark:text-muted-dark">
            Este produto não está disponível no momento.
          </p>
        ) : (
          <Card className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Negociar</h2>

            {!mode && (
              <div className="flex flex-wrap gap-2">
                {product.acceptsSale && (
                  <Button variant="secondary" onClick={() => setMode('SALE')}>
                    Comprar {product.salePrice ? `· R$ ${Number(product.salePrice).toFixed(2)}` : ''}
                  </Button>
                )}
                {product.acceptsLoan && (
                  <Button variant="secondary" onClick={() => setMode('LOAN')}>
                    Pedir emprestado
                  </Button>
                )}
                {product.acceptsTrade && (
                  <Button variant="secondary" onClick={() => setMode('TRADE')}>
                    Propor troca
                  </Button>
                )}
              </div>
            )}

            {mode === 'SALE' && (
              <div className="space-y-3">
                <Input
                  label="Proposta de valor (opcional)"
                  type="number"
                  step="0.01"
                  placeholder={product.salePrice ? String(product.salePrice) : ''}
                  value={agreedPrice}
                  onChange={(e) => setAgreedPrice(e.target.value)}
                />
              </div>
            )}

            {mode === 'LOAN' && (
              <Input
                label="Dias de empréstimo"
                type="number"
                min={1}
                max={product.maxLoanDays ?? 30}
                hint={`Máximo aceito por essa loja: ${product.maxLoanDays ?? 30} dias.`}
                value={loanDays}
                onChange={(e) => setLoanDays(e.target.value)}
              />
            )}

            {mode === 'TRADE' && (
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Produto que você oferece</span>
                <select
                  value={offeredProductId}
                  onChange={(e) => setOfferedProductId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="">Selecione um produto seu</option>
                  {ownProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                {ownProducts.length === 0 && (
                  <span className="text-xs text-muted dark:text-muted-dark">
                    Você ainda não tem produtos disponíveis para oferecer em troca.
                  </span>
                )}
              </label>
            )}

            {mode && (
              <div className="flex gap-2 pt-1">
                <Button variant="ghost" onClick={() => setMode(null)} disabled={submitting}>
                  Cancelar
                </Button>
                <Button
                  className="flex-1"
                  loading={submitting}
                  disabled={mode === 'TRADE' && !offeredProductId}
                  onClick={submitOrder}
                >
                  Enviar pedido
                </Button>
              </div>
            )}

            {error && <p className="text-sm text-red-600">{error}</p>}
          </Card>
        )}
      </div>
    </AppShell>
  );
}
