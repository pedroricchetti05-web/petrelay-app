export interface GeocodeResult {
  lat: number;
  lng: number;
}

// Geocodifica um endereço via Nominatim (OpenStreetMap) — gratuito, sem API key, mas com
// uso justo exigido pela política do serviço (User-Agent identificável, baixo volume).
// Suficiente para o volume de cadastros do MVP; se o volume crescer muito, considerar um
// provedor pago com SLA (Google Geocoding, Mapbox) — ver docs/PLANO-DE-LANCAMENTO.md Fase 3.
export async function geocodeAddress(input: {
  addressLine: string;
  city: string;
  state: string;
}): Promise<GeocodeResult | null> {
  const query = `${input.addressLine}, ${input.city}, ${input.state}, Brasil`;
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', query);
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', '1');
  url.searchParams.set('countrycodes', 'br');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'PetRelay/1.0 (contato@petrelay.com.br)' },
      signal: controller.signal,
    });
    if (!res.ok) return null;

    const results = (await res.json()) as Array<{ lat: string; lon: string }>;
    if (!results.length) return null;

    const lat = parseFloat(results[0].lat);
    const lng = parseFloat(results[0].lon);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return null;

    return { lat, lng };
  } catch {
    // Falha de geocodificação nunca deve travar cadastro/atualização de loja — a loja
    // simplesmente fica sem coordenadas (não aparece no mapa) até uma tentativa futura funcionar.
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// Fórmula de Haversine — distância em km entre duas coordenadas. Suficiente para o raio de
// busca do MVP; não justifica ligar PostGIS/extensões geoespaciais no Postgres ainda.
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(h));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}
