'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMapEvents } from 'react-leaflet';
import Link from 'next/link';
import { assetUrl } from '@/lib/api';
import type { NearbyStore } from '@/types';

// Leaflet resolve os ícones padrão via caminhos relativos que quebram sob bundlers (Webpack/Next) —
// por isso construímos ícones próprios em SVG (divIcon), sem depender dos PNGs default do pacote.
function pinIcon(color: string, size: number) {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;
      background:${color};transform:rotate(-45deg);
      box-shadow:0 2px 6px rgba(15,23,42,0.35);border:2px solid white;
    "></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  });
}

const storeIcon = pinIcon('#2563EB', 30);
const userIcon = L.divIcon({
  className: 'petrelay-user-marker',
  html: `<div style="
    width:16px;height:16px;border-radius:50%;background:#2563EB;
    border:3px solid white;box-shadow:0 0 0 4px rgba(37,99,235,0.25);
  "></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

// Escuta o fim do pan/zoom e devolve o novo centro pro componente pai decidir se mostra
// o botão "Buscar nesta área" — é isso que torna o mapa principal interativo de verdade,
// em vez de uma foto estática de lojas próximas.
function MapEventsBridge({ onMoved }: { onMoved: (center: { lat: number; lng: number }) => void }) {
  useMapEvents({
    moveend: (e) => {
      const center = e.target.getCenter();
      onMoved({ lat: center.lat, lng: center.lng });
    },
  });
  return null;
}

export default function NearbyStoresMap({
  center,
  userPosition,
  stores,
  onMoved,
}: {
  center: { lat: number; lng: number };
  userPosition: { lat: number; lng: number } | null;
  stores: NearbyStore[];
  onMoved: (center: { lat: number; lng: number }) => void;
}) {
  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={12}
      scrollWheelZoom={false}
      attributionControl={false}
      className="h-full w-full"
    >
      {/* Tiles claros/minimalistas (CARTO Positron) em vez do OSM padrão colorido — combina
          com o resto da identidade visual (clean, premium) em vez de destoar como um mapa "de tráfego". */}
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
        url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        subdomains="abcd"
        maxZoom={19}
      />
      <MapEventsBridge onMoved={onMoved} />

      {userPosition && (
        <Marker position={[userPosition.lat, userPosition.lng]} icon={userIcon}>
          <Popup>Você está aqui</Popup>
        </Marker>
      )}

      {stores.map((store) => (
        <Marker key={store.id} position={[store.lat, store.lng]} icon={storeIcon}>
          <Popup className="petrelay-popup">
            <div className="min-w-[160px] space-y-1">
              <div className="flex items-center gap-2">
                {store.facadePhotoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={assetUrl(store.facadePhotoUrl)}
                    alt={store.tradeName}
                    className="h-9 w-9 shrink-0 rounded-lg object-cover"
                  />
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{store.tradeName}</p>
                  <p className="truncate text-xs text-slate-500">{store.city} · {store.distanceKm.toFixed(1)} km</p>
                </div>
              </div>
              <p className="text-xs text-slate-500">{store.availableProductsCount} produto(s) disponível(is)</p>
              <Link href={`/stores/${store.id}`} className="text-xs font-semibold text-primary">
                Ver loja →
              </Link>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
