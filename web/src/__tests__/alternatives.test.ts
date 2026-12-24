import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@shared/api/client';
import { bestAlternative, fetchAlternatives, slim } from '../alternatives';

const row = (id: string, price: number | null, q: number | null, unit = 'g', chains = ['carrefour']) => ({ product: { id, barcode: id, name: id, chains, categories: ['en:x'] }, price_per_100_cents: price, quality_score: q, size: { amount: 500, unit } });
const answer = (...value: unknown[]) => ({ original: { score: { total: 60 } }, original_price: { per100_cents: 100, source: { source: 'open_prices' } }, original_size: { amount: 500, unit: 'g' }, rankings: { value } });

describe('the better option on the scan card', () => {
  it('prefers a win without a loss over the first ranked', () => {
    expect(bestAlternative(answer(row('cheap-but-worse', 40, 30), row('both', 80, 70)), 'budget')).toMatchObject({ product: { id: 'both' }, betterQuality: true, cheaper: true, diffPerUnitCents: -200, unit: 'kg', approx: false });
  });
  it('falls back to a one-sided win, with both figures', () => { expect(bestAlternative(answer(row('a', 40, 50)), 'budget')).toMatchObject({ cheaper: true, betterQuality: false, quality: 50 }); });
  it('does not put forward a cheaper product that is much worse', () => { expect(bestAlternative(answer(row('a', 40, 30)), 'budget')).toBeNull(); });
  it('never calls an unknown price or score better', () => { expect(bestAlternative(answer(row('a', null, null), row('b', 120, 50)), 'budget')).toBeNull(); });
  it('does not compare a price per kilo with a price per litre', () => { expect(bestAlternative(answer(row('a', 10, 50, 'ml')), 'budget')).toBeNull(); });
  it('skips a product nothing says the kind of', () => { const r = row('a', 80, 70); r.product.categories = []; expect(bestAlternative(answer(r), 'budget')).toBeNull(); });
  it('keeps to the chosen shops', () => { expect(bestAlternative(answer(row('a', 80, 70, 'g', ['lidl'])), 'budget', ['carrefour'])).toBeNull(); });
});

describe('a dropped request', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  it('is asked again instead of returning the same failure', async () => {
    const spy = vi.spyOn(api, 'getAlternatives').mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({ alternatives: [] });
    await expect(fetchAlternatives('123')).rejects.toThrow('network');
    await expect(fetchAlternatives('123')).resolves.toEqual({ alternatives: [] });
    expect(spy).toHaveBeenCalledTimes(2);
  });
});

describe('the copy kept on the phone', () => {
  it('leads with the same product and fits the cache', () => {
    const heavy = (r: any) => ({ ...r, value_detail: 'x'.repeat(500), product: { ...r.product, brand: 'b', ingredientsText: 'x'.repeat(2000), score: { total: 70, tone: 'g', dimensions: 'x'.repeat(7000) } } });
    const full = answer(...Array.from({ length: 100 }, (_, i) => heavy(row('p' + i, 80 + i, 70))));
    const kept = slim(full);
    expect(JSON.stringify(kept).length).toBeLessThan(100_000);
    expect(bestAlternative(kept, 'budget')?.product.id).toBe(bestAlternative(full, 'budget')?.product.id);
  });
});
