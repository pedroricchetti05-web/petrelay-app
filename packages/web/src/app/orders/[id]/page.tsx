'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import { StatusBadge } from '@/components/ui/Badge';
import { useAuth } from '@/lib/auth-context';
import { api, ApiError, assetUrl } from '@/lib/api';
import type { Order } from '@/types';

const TYPE_LABELS: Record<string, string> = { LOAN: 'Empréstimo', TRADE: 'Troca', SALE: 'Venda' };

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { store } = useAuth();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewSent, setReviewSent] = useState(false);

  function load() {
    setLoading(true);
    api
      .get<Order>(`/orders/${id}`)
      .then(setOrder)
      .catch(() => setError('Pedido não encontrado.'))
      .finally(() => setLoading(false));
  }

  useEffect(load, [id]);

  async function runAction(action: string) {
    setBusy(true);
    setError(null);
    try {
      const updated = await api.patch<Order>(`/orders/${id}/${action}`);
      setOrder((prev) => (prev ? { ...prev, ...updated } : updated));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível concluir a ação.');
    } finally {
      setBusy(false);
    }
  }

  async function submitReview() {
    setBusy(true);
    setError(null);
    try {
      await api.post(`/orders/${id}/review`, { rating, comment: comment || undefined });
      setReviewSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível enviar a avaliação.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <AppShell title="Pedido">
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">Carregando…</p>
      </AppShell>
    );
  }

  if (!order || !store) {
    return (
      <AppShell title="Pedido">
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">{error ?? 'Pedido não encontrado.'}</p>
      </AppShell>
    );
  }

  const isOwner = order.ownerStoreId === store.id;
  const isRequester = order.requesterStoreId === store.id;

  // Foto do local de retirada: só faz sentido pra quem vai até a outra loja buscar o
  // produto (empréstimo pendente/aceito) — ajuda a reconhecer o estabelecimento.
  const showPickupPhoto =
    order.type === 'LOAN' &&
    isRequester &&
    ['PENDING', 'ACCEPTED', 'IN_PROGRESS'].includes(order.status) &&
    order.ownerStore?.facadePhotoUrl;

  return (
    <AppShell title="Detalhes do pedido">
      <div className="space-y-4">
        {showPickupPhoto && (
          <Card className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted dark:text-muted-dark">
              Local de retirada · {order.ownerStore?.tradeName}
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={assetUrl(order.ownerStore!.facadePhotoUrl!)}
              alt={`Fachada de ${order.ownerStore?.tradeName}`}
              className="h-40 w-full rounded-xl object-cover"
            />
          </Card>
        )}

        <Card className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">{order.product?.name}</h1>
            <StatusBadge status={order.status} />
          </div>
          <p className="text-sm text-muted dark:text-muted-dark">{TYPE_LABELS[order.type]}</p>

          <div className="grid grid-cols-2 gap-2 pt-1 text-xs text-muted dark:text-muted-dark">
            <span>Solicitante: {order.requesterStore?.tradeName}</span>
            <span>Loja dona: {order.ownerStore?.tradeName}</span>
            {order.type === 'LOAN' && (
              <>
                <span>Prazo: {order.loanDays} dias</span>
                {order.returnDueDate && (
                  <span>Devolução até: {new Date(order.returnDueDate).toLocaleDateString('pt-BR')}</span>
                )}
              </>
            )}
            {order.type === 'TRADE' && order.offeredProduct && (
              <span>Oferecido: {order.offeredProduct.name}</span>
            )}
            {order.type === 'SALE' && order.agreedPrice && <span>Valor: R$ {Number(order.agreedPrice).toFixed(2)}</span>}
          </div>
        </Card>

        {order.conversation && (
          <Button variant="secondary" className="w-full" onClick={() => router.push(`/chat/${order.conversation!.id}`)}>
            <MessageCircle size={16} />
            Conversar sobre este pedido
          </Button>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex flex-wrap gap-2">
          {isOwner && order.status === 'PENDING' && (
            <>
              <Button loading={busy} onClick={() => runAction('accept')}>
                Aceitar
              </Button>
              <Button variant="danger" loading={busy} onClick={() => runAction('reject')}>
                Recusar
              </Button>
            </>
          )}

          {isRequester && ['PENDING', 'ACCEPTED', 'IN_PROGRESS'].includes(order.status) && (
            <Button variant="ghost" loading={busy} onClick={() => runAction('cancel')}>
              Cancelar pedido
            </Button>
          )}

          {order.type === 'LOAN' && order.status === 'ACCEPTED' && (
            <Button loading={busy} onClick={() => runAction('pickup')}>
              Confirmar retirada
            </Button>
          )}

          {order.type === 'LOAN' && order.status === 'IN_PROGRESS' && (
            <Button loading={busy} onClick={() => runAction('return')}>
              Confirmar devolução
            </Button>
          )}

          {order.type !== 'LOAN' && order.status === 'ACCEPTED' && (
            <Button loading={busy} onClick={() => runAction('complete')}>
              Confirmar conclusão
            </Button>
          )}
        </div>

        {order.status === 'COMPLETED' && !reviewSent && (
          <Card className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Avaliar negociação</h2>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  onClick={() => setRating(n)}
                  className={'text-2xl ' + (n <= rating ? 'text-amber-400' : 'text-slate-300 dark:text-slate-700')}
                >
                  ★
                </button>
              ))}
            </div>
            <Textarea placeholder="Comentário (opcional)" value={comment} onChange={(e) => setComment(e.target.value)} />
            <Button loading={busy} onClick={submitReview}>
              Enviar avaliação
            </Button>
          </Card>
        )}

        {order.status === 'COMPLETED' && reviewSent && (
          <p className="text-center text-sm text-emerald-600">Avaliação enviada, obrigado!</p>
        )}
      </div>
    </AppShell>
  );
}
