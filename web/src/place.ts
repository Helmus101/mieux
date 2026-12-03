import { api } from '@shared/api/client';
// Home location. Stored only on this device (profile store); used to rank recommendations by nearby shops and to start directions.
export interface Home { city: string; postcode: string | null; lat?: number; lon?: number; label?: string; exact?: boolean }

/** Typed address -> up to 5 formatted suggestions, through our API (which asks France's public address service). */
export async function searchAddress(q: string): Promise<Home[]> {
  if (q.trim().length < 3) return [];
  try { return await api.searchAddress(q); } catch { return []; }
}

/** Google Maps search for the shop: its name and street address when known (they come from Overture Maps and are exact), otherwise the chain
 *  around its position (OpenStreetMap pins are approximate). Google's own listing then shows the opening hours and whether it is open. */
export const directionsUrl = (to: { lat: number; lon: number; name?: string | null; address?: string | null }) =>
  to.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${to.name ? to.name + ', ' : ''}${to.address}`)}`
    : `https://www.google.com/maps/search/${encodeURIComponent(to.name || 'supermarché')}/@${to.lat.toFixed(6)},${to.lon.toFixed(6)},17z`;
