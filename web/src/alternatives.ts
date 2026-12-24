// One place that builds the alternatives request from the profile, so the product page can start it early and the alternatives
// screen gets the very same answer (same key) instead of asking again. In-flight requests are shared: opening the screen while the
// early request is still running waits for it rather than starting a second, slower one.
import { api } from '@shared/api/client';
import { useProfile } from '@shared/stores';
import { chainsFor } from '@shared/chains';
import { readCache, writeCache } from './swr';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const NEAR_KM = 5; // only products sold at a chain with a branch within 5 km of home: fixed, not a setting

export function altRequest(barcode: string) {
  const p = useProfile.getState();
  const q = p.priorities.filter((k: string) => k !== 'budget' && k !== 'value');
  const prios = q.length ? q : ['overall'];
  const chains = (p.chains ?? []).filter((id: string) => chainsFor(p.country).some((c) => c.id === id));
  const home = p.place, hasHome = typeof home?.lat === 'number' && typeof home?.lon === 'number';   // both coordinates, or the server rejects the location (422)
  const diet = p.diet ?? 'omnivore', allergens = [...(p.allergens ?? [])].sort();   // sent with the request (not left to the server's copy, which syncs a moment later) and part of the key, so changing them never shows a stale list
  const key = `alt2:${barcode}:${prios.join()}:${chains.join()}:${diet}:${allergens.join()}`;   // the answer carries every profile's ranking: switching profile never asks again
  const body = { priorities: prios, diet, excluded_allergens: allergens, category_mode: 'similar', limit: 10, substitution_max: 2, same_size: false, chains, price_constraint: 'any', approximate: p.estimates, ...(hasHome ? { location: { lat: home!.lat, lon: home!.lon, radius_km: NEAR_KM } } : {}) };
  return { key, body, prios, chains };
}

export const hasAlternatives = (x: any) => !!(x?.rankings?.value?.length || x?.rankings?.match?.length || x?.alternatives?.length);

/** What the list and the scan card read, and nothing else. The full answer (up to 1.3 MB) is over the cache's size limit, so it was never kept and
 *  every return to the list waited for the server again. */
export function slim(x: any): any {
  const product = (p: any) => p && ({ id: p.id, barcode: p.barcode, name: p.name, brand: p.brand, imageUrl: p.imageUrl, quantity: p.quantity, categories: p.quantity ? p.categories?.slice(0, 1) : p.categories, chains: p.chains, chainsLikely: p.chainsLikely, score: p.score ? { total: p.score.total, tone: p.score.tone } : p.score });
  const row = (e: any) => { const { indicators: _i, value_detail: _v, stores: _s, improvements: _m, availability: _a, ...keep } = e; return { ...keep, product: product(e.product) }; };
  const rows = (l: any) => (Array.isArray(l) ? l.map(row) : l);
  const { alternatives, rankings, original, diagnostics: _d, ...rest } = x;
  return { ...rest, original: original && { ...product(original), categories: original.categories }, alternatives: rows(alternatives), rankings: rankings && { ...rankings, value: rows(rankings.value), match: rows(rankings.match) } };
}

const inflight = new Map<string, Promise<any>>();

/** Fresh answer for this barcode and the current profile; a request already under way for the same key is reused. */
export function fetchAlternatives(barcode: string): Promise<any> {
  const { key, body } = altRequest(barcode);
  const running = inflight.get(key);
  if (running) return running;
  const p = api.getAlternatives(barcode, body).then((x: any) => { if (hasAlternatives(x)) writeCache(key, slim(x)); return x; })   // an empty answer (a slow moment on the server) is never kept: it would show "no alternatives" until a reload
    .finally(() => inflight.delete(key));   // a dropped request must not be handed out again: the next try is a new one
  inflight.set(key, p);
  return p;
}

/** The last answer shown at once (if any), then the fresh one. */
export const cachedAlternatives = (barcode: string) => readCache<any>(altRequest(barcode).key);

/** Called by the product page: starts the search in the background so the alternatives screen opens complete. */
export function prefetchAlternatives(barcode: string) {
  if (cachedAlternatives(barcode)) return;
  fetchAlternatives(barcode).catch(() => undefined);
}

/** The rows of ranking `k` for one profile, in the server's order. Shared by the alternatives screen and the scan card, so both lead with the same product. */
export function rowsFor(r: any, k: string, vp: string): any[] {
  let rows = (r?.rankings?.[k] ?? []) as any[];
  // The value ranking can legitimately be empty (every candidate's price too old or unverifiable) while the
  // match list still has real alternatives: show those rather than claiming there is nothing.
  const fallback = !rows.length && k === 'value';
  if (fallback) rows = ((r?.rankings?.match ?? r?.alternatives ?? []) as any[]);
  const per = new Map<string, any>(((r?.rankings?.profiles?.[vp] ?? []) as any[]).map((x, i) => [x.code, { ...x, rank: i }]));
  // On the Nutrition profile an alternative is only worth showing if its quality score beats the scanned product's.
  const oq = r?.original?.score?.total;
  if (vp === 'nutrition' && typeof oq === 'number') rows = rows.filter((e) => { const q = e.quality_score ?? e.product?.score?.total; return typeof q === 'number' && q > oq; });
  if (!per.size || fallback) return rows;
  // The server's order for this profile is the ranking: value score first, then a deliberately varied top 10 (cheapest, best quality,
  // store and national brands, several chains), fresh prices before year-old fill-ins, unknown quality last. Keep it as sent.
  return rows.filter((e) => per.has(e.product?.barcode)).map((e) => ({ ...e, value_score: per.get(e.product.barcode).value_score, why: per.get(e.product.barcode).why, _rank: per.get(e.product.barcode).rank }))
    .sort((a, b) => a._rank - b._rank);
}

export interface Better { product: any; quality: number | null; betterQuality: boolean; cheaper: boolean; diffPerUnitCents: number | null; pricePerUnitCents: number | null; unit: 'kg' | 'L'; approx: boolean }
/** Points of quality a cheaper product may lose and still be put forward on the scan card (the full list keeps it, with its score). */
const MAX_QUALITY_LOSS = 15;
/** The alternative the scan card shows: among the first 10 ranked, the first that wins on one side without losing on the other (cheaper and not
 *  worse, or better and not dearer), else the first that wins on one side; the card then shows both figures. A missing score or price proves
 *  nothing, so it never counts as better, and a product with no category tag is skipped: only its name says what it is (a "Tartare" spice mix next
 *  to a cream cheese). Null when there is none. */
export function bestAlternative(r: any, vp: string, myChains: string[] = []): Better | null {
  const oq = r?.original?.score?.total, op = r?.original_price?.per100_cents, ou = r?.original_size?.unit;
  const sold = rowsFor(r, 'value', vp).filter((e) => e.product?.id && e.product.categories?.length && (!myChains.length || [...(e.product.chains ?? []), ...(e.product.chainsLikely ?? [])].some((c: string) => myChains.includes(c))));
  let first: Better | null = null;
  for (const e of sold.slice(0, 10)) {
    const p = e.product, q = e.quality_score ?? p.score?.total, eu = (e.size ?? p.quantity)?.unit, price = e.price_per_100_cents;
    const diff = price != null && op != null && eu && ou && eu === ou ? Math.round((price - op) * 10) : null;
    const dq = typeof q === 'number' && typeof oq === 'number' ? Math.round(q) - Math.round(oq) : null;
    const betterQuality = dq != null && dq > 0, cheaper = diff != null && diff < 0;
    if (!betterQuality && (!cheaper || dq == null || dq < -MAX_QUALITY_LOSS)) continue;
    const row: Better = { product: p, quality: typeof q === 'number' ? Math.round(q) : null, betterQuality, cheaper, diffPerUnitCents: diff, pricePerUnitCents: price != null ? Math.round(price * 10) : null, unit: (eu ?? ou) === 'ml' ? 'L' : 'kg', approx: e.price_source?.source === 'web_search' || r?.original_price?.source?.source === 'web_search' };
    if (dq != null && dq >= 0 && diff != null && diff <= 0) return row;
    first ??= row;
  }
  return first;
}
