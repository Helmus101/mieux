import { api } from '@shared/api/client';
// Home location. Stored only on this device (profile store); used to rank recommendations by nearby shops and to start directions.
export interface Home { city: string; postcode: string | null; lat?: number; lon?: number; label?: string; exact?: boolean }

/** Typed address -> up to 5 formatted suggestions, through our API (which asks France's public address service). */
export async function searchAddress(q: string): Promise<Home[]> {
  if (q.trim().length < 3) return [];
  try { return await api.searchAddress(q); } catch { return []; }
}

/** Google Maps directions to a shop, from where you are (or home). The destination is the shop's name and street address when known:
 *  a bare coordinate often lands on an empty spot (OpenStreetMap pins are approximate), a name and street finds the real listing. */
export const directionsUrl = (to: { lat: number; lon: number; name?: string | null; address?: string | null }, from?: { lat?: number; lon?: number } | null) => {
  const dest = to.address ? `${to.name ? to.name + ', ' : ''}${to.address}` : `${to.lat.toFixed(6)},${to.lon.toFixed(6)}`;   // no address: the plain pin, never a name mixed with numbers
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}${from?.lat != null ? `&origin=${from.lat},${from.lon}` : ''}&travelmode=walking`;
};
