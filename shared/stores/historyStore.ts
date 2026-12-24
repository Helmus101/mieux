import { create } from 'zustand';
import { load, save } from '../storage';

/* eslint-disable @typescript-eslint/no-explicit-any */
// Everything the user does is also kept on the device (not only in the local server database), so the app works
// offline and a future Expo build can run without a server. Product snapshots allow offline viewing.
export interface ScanEntry { id: string; at: string; product: any }
/** A line of the shopping list. `insteadOf`: the product it replaces. `done`: already in the cart. */
export interface ListEntry extends ScanEntry { insteadOf?: { id: string; name: string }; done?: boolean }
export interface SearchEntry { id: string; at: string; originalId: string; originalName: string; priorities: string[]; mode: string; results: { id: string; name: string; brand: string | null; priceCents: number | null }[] }
export interface CompareEntry { at: string; ids: string[]; names: string[] }
export interface ReceiptEntry { id: string; at: string; retailer: string | null; date: string | null; totalCents: number; items: { raw: string; lineTotalCents: number; matched: string | null }[] }
/** A remembered replacement. `needs`: the diet and allergies it was chosen under; with other ones it is not shown (allergens are hard exclusions). */
export interface SwapEntry extends ScanEntry { needs?: string }

interface State {
  saved: ListEntry[]; swaps: Record<string, SwapEntry>; scans: ScanEntry[]; searches: SearchEntry[]; comparisons: CompareEntry[]; receipts: ReceiptEntry[];
  toggleSaved: (product: any) => void; saveMany: (products: any[]) => void; removeSaved: (id: string) => void; clearSaved: () => void;
  chooseInstead: (product: any, original: { id: string; name: string }, needs?: string) => void; forgetSwap: (originalId: string) => void; toggleDone: (id: string) => void; clearDone: () => void;
  addScan: (product: any) => void; addSearch: (s: Omit<SearchEntry, 'id' | 'at'>) => void; addComparison: (ids: string[], names: string[]) => void; addReceipt: (r: Omit<ReceiptEntry, 'id' | 'at'>) => void;
  productById: (id: string) => any | null; removeScan: (at: string) => void; clear: () => void; exportAll: () => unknown;
}
const MAX_SWAPS = 300;
const now = () => new Date().toISOString();
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

const K = { saved: 'fiq_h_saved', swaps: 'fiq_h_swaps', scans: 'fiq_h_scans', searches: 'fiq_h_searches', comparisons: 'fiq_h_comparisons', receipts: 'fiq_h_receipts' };  // load/save add the account id to every key

const read = () => ({
  saved: load<ListEntry[]>(K.saved, []), swaps: load<Record<string, SwapEntry>>(K.swaps, {}),
  scans: load<ScanEntry[]>(K.scans, []), searches: load<SearchEntry[]>(K.searches, []), comparisons: load<CompareEntry[]>(K.comparisons, []),
  receipts: load<ReceiptEntry[]>(K.receipts, []),
});

export const useHistory = create<State>((set, get) => ({
  ...read(),
  // The saved list ("Ma liste"): kept until the person removes a product; clearing the history does not touch it.
  toggleSaved: (product) => { const cur = get().saved; const l = cur.some((s) => s.id === product.id) ? cur.filter((s) => s.id !== product.id) : [{ id: product.id, at: now(), product }, ...cur]; set({ saved: l }); save(K.saved, l); },
  saveMany: (products) => { const have = new Set(get().saved.map((s) => s.id)); const add = products.filter((p) => p?.id && !have.has(p.id)).map((p) => ({ id: p.id, at: now(), product: p })); if (!add.length) return; const l = [...add, ...get().saved]; set({ saved: l }); save(K.saved, l); },
  removeSaved: (id) => { const l = get().saved.filter((s) => s.id !== id); set({ saved: l }); save(K.saved, l); },
  clearSaved: () => { set({ saved: [] }); save(K.saved, []); },
  // "This one instead of that one": on the list now, and remembered for the next time the replaced product is scanned (it outlives the list).
  chooseInstead: (product, original, needs = '') => {
    const cur = get().saved, old = cur.find((s) => s.id === product.id), at = now();
    const l: ListEntry[] = [{ id: product.id, at, product: { ...old?.product, ...product }, insteadOf: { id: original.id, name: original.name } }, ...cur.filter((s) => s.id !== product.id && s.insteadOf?.id !== original.id)];
    const swaps = Object.fromEntries(Object.entries({ ...get().swaps, [original.id]: { id: product.id, at, product, needs } }).sort((a, b) => b[1].at.localeCompare(a[1].at)).slice(0, MAX_SWAPS));
    set({ saved: l, swaps }); save(K.saved, l); save(K.swaps, swaps);
  },
  forgetSwap: (originalId) => {
    const { [originalId]: _gone, ...swaps } = get().swaps, l = get().saved.filter((s) => s.insteadOf?.id !== originalId);
    set({ saved: l, swaps }); save(K.saved, l); save(K.swaps, swaps);
  },
  toggleDone: (id) => { const l = get().saved.map((s) => (s.id === id ? { ...s, done: !s.done } : s)); set({ saved: l }); save(K.saved, l); },
  clearDone: () => { const l = get().saved.filter((s) => !s.done); set({ saved: l }); save(K.saved, l); },
  addScan: (product) => { const l = [{ id: product.id, at: now(), product }, ...get().scans.filter((s) => s.id !== product.id)].slice(0, 200); set({ scans: l }); save(K.scans, l); },
  addSearch: (s) => { const l = [{ ...s, id: uid(), at: now() }, ...get().searches].slice(0, 60); set({ searches: l }); save(K.searches, l); },
  addComparison: (ids, names) => { const l = [{ at: now(), ids, names }, ...get().comparisons].slice(0, 40); set({ comparisons: l }); save(K.comparisons, l); },
  addReceipt: (r) => { const l = [{ ...r, id: uid(), at: now() }, ...get().receipts]; set({ receipts: l }); save(K.receipts, l); },
  productById: (id) => get().scans.find((s) => s.id === id)?.product ?? null,
  removeScan: (at) => { const l = get().scans.filter((s) => s.at !== at); set({ scans: l }); save(K.scans, l); },
  clear: () => { set({ scans: [], searches: [], comparisons: [], receipts: [] }); [K.scans, K.searches, K.comparisons, K.receipts].forEach((k) => save(k, [])); },
  exportAll: () => { const s = get(); return { saved: s.saved, swaps: s.swaps, scans: s.scans, searches: s.searches, comparisons: s.comparisons, receipts: s.receipts }; },
}));

/** Re-read persisted data after the platform storage adapter or the signed-in account changed. */
export const hydrateHistory = () => useHistory.setState(read());
