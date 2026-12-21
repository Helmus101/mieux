import { describe, expect, it } from 'vitest';
import { FR_CHAINS } from '@shared/chains';
import { ALIASES, chainOf } from '../partner';

describe('store links', () => {
  it('every chain is reachable by its id and by its name', () => {
    for (const c of FR_CHAINS) { expect(chainOf(c.id)).toBe(c.id); expect(chainOf(c.name)).toBe(c.id); }
  });
  it('every declared alias reaches its chain', () => {
    for (const [id, list] of Object.entries(ALIASES)) for (const a of list) expect(chainOf(a), a).toBe(id);
  });
  it('ignores case, accents, dots, dashes and underscores', () => {
    expect(chainOf('Intermarché')).toBe('intermarche'); expect(chainOf('intermarch%C3%A9')).toBe('intermarche');
    expect(chainOf('E.Leclerc')).toBe('leclerc'); expect(chainOf('Super_U')).toBe('superu'); expect(chainOf('SYSTEME-U')).toBe('superu');
    expect(chainOf('La-Vie-Claire')).toBe('lavieclaire'); expect(chainOf('grand_frais')).toBeNull(); expect(chainOf('cora')).toBeNull(); expect(chainOf('match')).toBeNull();   // removed chains: their links preselect nothing expect(chainOf('Carrefour-Market')).toBe('carrefour');
  });
  it('does not match words that are not a store', () => {
    for (const x of ['', 'app', 'stats', 'blog', 'methode', 'nonsense', 'u', 'market']) expect(chainOf(x), x).toBeNull();
  });
  it('no two chains share an alias', () => {
    const seen = new Map<string, string>();
    for (const [id, list] of Object.entries(ALIASES)) for (const a of list) { const k = a.replace(/[^a-z0-9]/gi, ''); expect(seen.get(k) ?? id, a).toBe(id); seen.set(k, id); }
  });
});
