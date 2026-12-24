import { beforeEach, describe, expect, it } from 'vitest';

const store: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } };

describe('history without an account', () => {
  beforeEach(() => { Object.keys(store).forEach((k) => delete store[k]); });
  it('keeps a scanned product, newest first, once, and persists it', async () => {
    const { useHistory } = await import('@shared/stores/historyStore');
    useHistory.getState().clear();
    useHistory.getState().addScan({ id: '1', name: 'Houmous', brand: 'X' });
    useHistory.getState().addScan({ id: '2', name: 'Cheerios', brand: 'General Mills' });
    useHistory.getState().addScan({ id: '1', name: 'Houmous', brand: 'X' });          // scanned again: moves to the top, no duplicate
    expect(useHistory.getState().scans.map((s) => s.id)).toEqual(['1', '2']);
    expect(useHistory.getState().productById('2')?.name).toBe('Cheerios');
    expect(Object.keys(store).some((k) => k.includes('fiq_h_scans'))).toBe(true);     // written to the device
  });
});

describe('saved list', () => {
  beforeEach(() => { Object.keys(store).forEach((k) => delete store[k]); });
  it('saves, toggles, saves many without duplicates, survives clearing the history, and persists', async () => {
    const { useHistory } = await import('@shared/stores/historyStore');
    const h = () => useHistory.getState();
    h().clearSaved();
    h().toggleSaved({ id: '1', name: 'A' });
    h().saveMany([{ id: '1', name: 'A' }, { id: '2', name: 'B' }, { id: '3', name: 'C' }, { name: 'no id' }]);
    expect(h().saved.map((s) => s.id).sort()).toEqual(['1', '2', '3']);
    h().toggleSaved({ id: '2', name: 'B' });                                           // toggling a saved product removes it
    expect(h().saved.map((s) => s.id).sort()).toEqual(['1', '3']);
    h().addScan({ id: '9', name: 'scanned' }); h().clear();                           // clearing the history keeps the saved list
    expect(h().saved).toHaveLength(2);
    expect(Object.keys(store).some((k) => k.includes('fiq_h_saved'))).toBe(true);
    h().removeSaved('1');
    expect(h().saved.map((s) => s.id)).toEqual(['3']);
  });
});

describe('remembered swaps and the shopping list', () => {
  beforeEach(() => { Object.keys(store).forEach((k) => delete store[k]); });
  it('puts the chosen product on the list and remembers it after the list is emptied', async () => {
    const { useHistory, hydrateHistory } = await import('@shared/stores/historyStore');
    const h = () => useHistory.getState();
    hydrateHistory();
    h().chooseInstead({ id: 'b', name: 'Fromage frais' }, { id: 'a', name: 'Boursin' });
    expect(h().saved).toMatchObject([{ id: 'b', insteadOf: { id: 'a', name: 'Boursin' } }]);
    h().chooseInstead({ id: 'c', name: 'Autre' }, { id: 'a', name: 'Boursin' });                  // changed their mind: one line, not two
    expect(h().saved.map((s) => s.id)).toEqual(['c']);
    h().toggleDone('c'); expect(h().saved[0].done).toBe(true);
    h().toggleSaved({ id: 'd', name: 'Lait' }); h().clearDone();
    expect(h().saved.map((s) => s.id)).toEqual(['d']);
    hydrateHistory();                                                                            // the app is closed and opened again
    expect(h().swaps.a.product.name).toBe('Autre');
    h().forgetSwap('a'); expect(h().swaps.a).toBeUndefined();
    expect(h().saved.map((s) => s.id)).toEqual(['d']);
  });
  it('keeps the diet and allergies a choice was made under', async () => {
    const { useHistory, needsOf } = await import('@shared/stores');
    useHistory.getState().chooseInstead({ id: 'b', name: 'B' }, { id: 'a', name: 'A' }, needsOf({ diet: 'omnivore', allergens: ['nuts', 'milk'] }));
    expect(useHistory.getState().swaps.a.needs).toBe(needsOf({ diet: 'omnivore', allergens: ['milk', 'nuts'] }));   // order does not matter
    expect(useHistory.getState().swaps.a.needs).not.toBe(needsOf({ diet: 'omnivore', allergens: ['milk', 'nuts', 'eggs'] }));
  });
  it('reads a list saved before swaps existed', async () => {
    const { useHistory, hydrateHistory } = await import('@shared/stores/historyStore');
    const { save } = await import('@shared/storage');
    save('fiq_h_saved', [{ id: 'x', at: '2026-12-01', product: { id: 'x', name: 'Vieux' } }]);
    hydrateHistory();
    useHistory.getState().toggleDone('x');
    expect(useHistory.getState().saved[0]).toMatchObject({ id: 'x', done: true });
    expect(useHistory.getState().swaps).toEqual({});
  });
});
