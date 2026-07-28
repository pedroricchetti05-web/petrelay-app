'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { LocateFixed, MapPin, Search } from 'lucide-react';
import { api } from '@/lib/api';
import type { NearbyStore } from '@/types';

// react-leaflet usa `window`/`document` direto — precisa ficar fora do SSR do Next.
const NearbyStoresMap = dynamic(() => import('./NearbyStoresMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-sm text-muted dark:text-muted-dark">
      Carregando mapa…
    </div>
  ),
});

// Centro padrão (São Paulo) quando o navegador nega ou ainda não respondeu a permissão de
// localização — melhor do que deixar o mapa vazio ou travar a tela esperando o usuário decidir.
const FALLBACK_CENTER = { lat: -23.5505, lng: -46.6333 };
const DEFAULT_RADIUS_KM = 30;

export function NearbyStoresPanel() {
  const [center, setCenter] = useState(FALLBACK_CENTER);
  const [userPosition, setUserPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [locationDenied, setLocationDenied] = useState(false);
  const [stores, setStores] = useState<NearbyStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [pendingCenter, setPendingCenter] = useState<{ lat: number; lng: number } | null>(null);
  const searchDebounce = useRef<ReturnType<typeof setTimeout>>();

  const fetchNearby = useCallback((point: { lat: number; lng: number }, q?: string) => {
    setLoading(true);
    const params = new URLSearchParams({
      lat: String(point.lat),
      lng: String(point.lng),
      radiusKm: String(DEFAULT_RADIUS_KM),
    });
    if (q) params.set('q', q);

    api
      .get<NearbyStore[]>(`/stores/nearby?${params.toString()}`)
      .then(setStores)
      .catch(() => setStores([]))
      .finally(() => setLoading(false));
  }, []);

  // Localização do lojista ao abrir a tela — só pede permissão uma vez; se negar, seguimos
  // com o centro padrão em vez de bloquear a experiência.
  useEffect(() => {
    if (!navigator.geolocation) {
      fetchNearby(FALLBACK_CENTER);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPosition(point);
        setCenter(point);
        fetchNearby(point);
      },
      () => {
        setLocationDenied(true);
        fetchNearby(FALLBACK_CENTER);
      },
      { timeout: 8000 },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Busca por nome/cidade — parte do "interativo" do mapa: refaz a busca a partir do centro
  // atual do mapa (não da localização original), assim o resultado combina com o que a pessoa está vendo.
  useEffect(() => {
    clearTimeout(searchDebounce.current);
    searchDebounce.current = setTimeout(() => {
      fetchNearby(pendingCenter ?? center, query || undefined);
    }, 400);
    return () => clearTimeout(searchDebounce.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  function handleMoved(newCenter: { lat: number; lng: number }) {
    setPendingCenter(newCenter);
  }

  function searchThisArea() {
    if (!pendingCenter) return;
    setCenter(pendingCenter);
    fetchNearby(pendingCenter, query || undefined);
    setPendingCenter(null);
  }

  function recenterOnMe() {
    if (!userPosition) return;
    setCenter(userPosition);
    setPendingCenter(null);
    fetchNearby(userPosition, query || undefined);
  }

  return (
    // Hero de boas-vindas: o mapa é a primeira coisa que a loja vê ao abrir o app — por isso
    // ocupa mais espaço, tem cantos bem arredondados e sombra mais presente que os outros
    // cards da tela, com a busca flutuando por cima em vez de ocupar uma faixa separada.
    <div className="relative mb-5 h-80 w-full overflow-hidden rounded-3xl border border-slate-100 shadow-lg dark:border-slate-800">
      <NearbyStoresMap center={center} userPosition={userPosition} stores={stores} onMoved={handleMoved} />

      {/* Busca flutuante em "vidro" sobre o mapa */}
      <div className="absolute inset-x-3 top-3 z-[500] flex items-center gap-2 rounded-full border border-white/40 bg-white/90 px-3.5 py-2.5 shadow-card backdrop-blur-md dark:border-slate-700/50 dark:bg-slate-900/90">
        <MapPin size={16} className="shrink-0 text-primary" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar lojas por nome ou cidade…"
          className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-muted dark:text-white dark:placeholder:text-muted-dark"
        />
        <Search size={16} className="shrink-0 text-muted dark:text-muted-dark" />
      </div>

      {pendingCenter && (
        <button
          onClick={searchThisArea}
          className="absolute left-1/2 top-16 z-[500] -translate-x-1/2 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white shadow-card"
        >
          Buscar nesta área
        </button>
      )}

      {userPosition && (
        <button
          onClick={recenterOnMe}
          aria-label="Centralizar na minha localização"
          className="absolute bottom-16 right-3 z-[500] flex h-9 w-9 items-center justify-center rounded-full bg-white text-primary shadow-card dark:bg-slate-800"
        >
          <LocateFixed size={16} />
        </button>
      )}

      {/* Rodapé em degradê — recebe o lojista com contexto (quantas lojas por perto) sem
          precisar de outra faixa sólida abaixo do mapa. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[400] flex items-end justify-between bg-gradient-to-t from-black/70 via-black/20 to-transparent px-4 pb-3 pt-10">
        <p className="text-sm font-semibold text-white drop-shadow-sm">
          {locationDenied ? (
            'Ative sua localização para ver lojas mais próximas'
          ) : loading ? (
            'Buscando lojas parceiras perto de você…'
          ) : (
            <>
              {stores.length} loja{stores.length === 1 ? '' : 's'} parceira{stores.length === 1 ? '' : 's'}{' '}
              <span className="font-normal text-white/80">num raio de {DEFAULT_RADIUS_KM} km</span>
            </>
          )}
        </p>
        {/* Crédito exigido pelos provedores de tile (OSM/CARTO) — discreto, mas visível. */}
        <span className="shrink-0 text-[10px] text-white/50">OSM/CARTO</span>
      </div>
    </div>
  );
}
