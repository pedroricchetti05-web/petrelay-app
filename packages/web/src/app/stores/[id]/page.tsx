'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { MessageCircle, Star } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import { ProductCard } from '@/components/products/ProductCard';
import { useAuth } from '@/lib/auth-context';
import { api, assetUrl } from '@/lib/api';
import type { Conversation, Product, VerificationStatus } from '@/types';

interface PublicStoreProfile {
  id: string;
  tradeName: string;
  city: string;
  state: string;
  verificationStatus: VerificationStatus;
  createdAt: string;
  facadePhotoUrl?: string | null;
  products: Product[];
  reviewsReceived: { rating: number; comment?: string | null; createdAt: string; authorStore: { tradeName: string } }[];
  ratingAvg: number | null;
  ratingCount: number;
}

export default function PublicStorePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { store } = useAuth();

  const [profile, setProfile] = useState<PublicStoreProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [startingChat, setStartingChat] = useState(false);

  useEffect(() => {
    api
      .get<PublicStoreProfile>(`/stores/${id}`)
      .then(setProfile)
      .catch(() => setProfile(null))
      .finally(() => setLoading(false));
  }, [id]);

  async function startChat() {
    setStartingChat(true);
    try {
      const conversation = await api.post<Conversation>(`/conversations/with/${id}`);
      router.push(`/chat/${conversation.id}`);
    } finally {
      setStartingChat(false);
    }
  }

  if (loading) {
    return (
      <AppShell title="Loja">
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">Carregando…</p>
      </AppShell>
    );
  }

  if (!profile) {
    return (
      <AppShell title="Loja">
        <p className="py-10 text-center text-sm text-muted dark:text-muted-dark">Loja não encontrada.</p>
      </AppShell>
    );
  }

  const isOwnStore = store?.id === profile.id;

  return (
    <AppShell title="Perfil da loja">
      <div className="space-y-4">
        {profile.facadePhotoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={assetUrl(profile.facadePhotoUrl)}
            alt={`Fachada da loja ${profile.tradeName}`}
            className="h-40 w-full rounded-xl object-cover"
          />
        )}

        <Card className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">{profile.tradeName}</h1>
              <p className="text-xs text-muted dark:text-muted-dark">
                {profile.city} · {profile.state}
              </p>
            </div>
            <StatusBadge status={profile.verificationStatus} />
          </div>
          {profile.ratingCount > 0 && (
            <div className="flex items-center gap-1 text-sm text-amber-500">
              <Star size={16} fill="currentColor" />
              <span className="font-semibold">{profile.ratingAvg?.toFixed(1)}</span>
              <span className="text-muted dark:text-muted-dark">({profile.ratingCount} avaliações)</span>
            </div>
          )}
        </Card>

        {!isOwnStore && (
          <Button variant="secondary" className="w-full" loading={startingChat} onClick={startChat}>
            <MessageCircle size={16} />
            Perguntar no chat
          </Button>
        )}

        <div>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">
            Produtos anunciados ({profile.products.length})
          </h2>
          {profile.products.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted dark:text-muted-dark">Nenhum produto disponível.</p>
          ) : (
            <div className="space-y-3">
              {profile.products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>

        {profile.reviewsReceived.length > 0 && (
          <div>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Avaliações</h2>
            <div className="space-y-2">
              {profile.reviewsReceived.map((r, i) => (
                <Card key={i} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{r.authorStore.tradeName}</span>
                    <span className="text-xs text-amber-500">{'★'.repeat(r.rating)}</span>
                  </div>
                  {r.comment && <p className="text-sm text-slate-600 dark:text-slate-300">{r.comment}</p>}
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
