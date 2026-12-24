import { create } from 'zustand';
import { api } from '../api/client';
import { load, save } from '../storage';
import { PARIS_DEFAULT } from '../zones';
import { setStrict } from '../config';
import { chainsFor, COUNTRIES, MARKET, type Country } from '../chains';
import { setMoneyCountry } from '../utils/money';
import { setLocale, type Lang } from '../i18n';

export type Diet = 'omnivore' | 'vegetarian' | 'vegan';
export type Language = Lang;
/** How the value score weighs affordability against nutrition. Budget first by default; the shopper chooses, nobody asks about income. */
export type ValueProfile = 'budget' | 'balanced' | 'nutrition';
export const VALUE_PROFILES: ValueProfile[] = ['budget', 'balanced', 'nutrition'];
export const PRIORITY_KEYS = ['value', 'budget', 'overall', 'sugars', 'protein', 'fibre', 'additives'] as const;
export const ALLERGEN_KEYS = ['gluten', 'milk'] as const; // the two restrictions offered at onboarding; the API accepts all 14 EU allergens

export interface Place { city: string; postcode: string | null; lat?: number; lon?: number; label?: string; exact?: boolean }
interface Profile { onboarded: boolean; priorities: string[]; diet: Diet; allergens: string[]; name?: string; place?: Place | null; chains?: string[]; strictAdditives?: boolean; autoCamera?: boolean; language?: Language; country?: Country }
export interface Zone { lat: number; lon: number; label: string; radius_km: number }
interface State extends Profile {
  estimates: boolean; setEstimates: (v: boolean) => void;
  valueProfile: ValueProfile; setValueProfile: (v: ValueProfile) => void;
  zone: Zone | null; setZone: (z: Zone | null) => void;
  setName: (n: string) => void; setPlace: (p: Place | null) => void; setStrictAdditives: (v: boolean) => void; setAutoCamera: (v: boolean) => void; setLanguage: (l: Language) => void; setCountry: (c: Country) => void; toggleChain: (id: string) => void; removeChain: (id: string) => void; setChains: (ids: string[]) => void; clearChains: () => void; hydrate: () => void; togglePriority: (k: string) => void; setPriorities: (ks: string[]) => void; setDiet: (d: Diet) => void; toggleAllergen: (k: string) => void; finish: () => void; reset: () => void;
  compare: string[]; addCompare: (id: string) => void; toggleCompare: (id: string) => void; removeCompare: (id: string) => void; clearCompare: () => void;
}
const platformOf = (): string => {
  if (typeof navigator === 'undefined') return 'web';
  const nav = navigator as unknown as { userAgent?: string; product?: string };
  if (nav.product === 'ReactNative') return 'native';
  const ua = nav.userAgent ?? '';
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
  return /Android/i.test(ua) ? 'android' : 'web';
};
// Only the first name and city are sent to the server, so the owner can see who uses Mieux without an account.
// Scans, receipts and prices never go through this call. Debounced: the name field saves on every keystroke.
let pushTimer: ReturnType<typeof setTimeout> | null = null;
const pushIdentity = (s: Profile) => {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    api.putIdentity({ name: s.name || null, city: s.place?.city ?? null, postcode: s.place?.postcode ?? null, platform: platformOf() })
      .catch(() => undefined);           // offline or server restarting: the local profile stays the source of truth
  }, 1500);
};
/** First visit: a browser set to US English, or English in a US timezone, starts in the United States, in English. Everyone else starts in France, in French. */
const detectCountry = (): Country => {
  try {
    const lang = (typeof navigator !== 'undefined' && navigator.language) || '';
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const usZone = /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Indiana|Kentucky|Menominee|North_Dakota|Juneau|Sitka|Nome|Adak)|Pacific\/Honolulu)/.test(tz);
    if (COUNTRIES.includes('US') && (/-US$/i.test(lang) || (/^en/i.test(lang) && usZone))) return 'US';
  } catch { /* no Intl: stay with France */ }
  return 'FR';
};
// French by default for everyone (not the browser's language); it is changed in Profil.
const freshProfile = (): Profile => { const country = detectCountry(); return { onboarded: false, priorities: [], diet: 'omnivore', allergens: [], name: '', place: null, chains: [], strictAdditives: true, autoCamera: false, language: 'fr', country }; };
const init: Profile = freshProfile();
// Always use strict mode (Yuka-like) by default
setStrict(true);
const persist = (s: Profile) => {
  save('fiq_profile', { onboarded: s.onboarded, priorities: s.priorities, diet: s.diet, allergens: s.allergens, name: s.name ?? '', place: s.place ?? null, chains: s.chains ?? [], strictAdditives: true, autoCamera: s.autoCamera === true, language: s.language ?? 'fr', country: s.country ?? 'FR' });
  pushIdentity(s);
};

export const useProfile = create<State>((set, get) => {
  const loaded = load<Profile>('fiq_profile', init); if (loaded.country && !COUNTRIES.includes(loaded.country)) loaded.country = 'FR';
  if (loaded.chains) { const known = new Set(chainsFor(loaded.country ?? 'FR').map((x) => x.id)); loaded.chains = loaded.chains.filter((id) => known.has(id)); }   // a chain the app no longer has (Cora, Match, Grand Frais) drops out of a saved selection
  api.setCountry(loaded.country ?? 'FR'); setMoneyCountry(loaded.country);
  setLocale(loaded.language ?? 'fr');   // before the first render: every string of the first screen is drawn in the saved language
  return {
    ...loaded,
    estimates: load<boolean>('fiq_estimates', false), // real data only unless the user opts in
    setEstimates: (v) => { set({ estimates: v }); save('fiq_estimates', v); },
    valueProfile: load<ValueProfile>('fiq_value_profile', 'budget'),
    setValueProfile: (v) => { set({ valueProfile: v }); save('fiq_value_profile', v); },
    zone: load<Zone | null>('fiq_zone', PARIS_DEFAULT), // Paris by default
    setZone: (z) => { set({ zone: z }); save('fiq_zone', z); },
    compare: load<string[]>('fiq_compare', []),
    // At most two priorities: picking a third replaces the oldest.
    setName: (n) => { set({ name: n }); persist({ ...get(), name: n }); },
    setAutoCamera: (v) => { set({ autoCamera: v }); persist({ ...get(), autoCamera: v }); },
    setLanguage: (l) => { setLocale(l); set({ language: l }); persist({ ...get(), language: l }); },
    // Switching country drops chains that do not exist there, so a French chain never filters US results.
    setCountry: (c) => { const ids = new Set(chainsFor(c).map((x) => x.id)); const chains = (get().chains ?? []).filter((id) => ids.has(id)); const language: Language = MARKET[c].autoLanguage ?? get().language ?? 'fr';  // choosing the United States switches the app to English; the language can still be changed afterwards
      api.setCountry(c); setMoneyCountry(c); setLocale(language); set({ country: c, chains, language }); persist({ ...get(), country: c, chains, language }); },
    setStrictAdditives: () => { setStrict(true); set({ strictAdditives: true }); persist({ ...get(), strictAdditives: true }); },
    toggleChain: (id) => { const cur = get().chains ?? []; const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]; set({ chains: next }); persist({ ...get(), chains: next }); },
    removeChain: (id) => { const cur = get().chains ?? []; const next = cur.filter((x) => x !== id); set({ chains: next }); persist({ ...get(), chains: next }); },
    setChains: (ids) => { set({ chains: ids }); persist({ ...get(), chains: ids }); },
    clearChains: () => { set({ chains: [] }); persist({ ...get(), chains: [] }); },
    setPlace: (p) => { set({ place: p }); persist({ ...get(), place: p }); },
    hydrate: () => { const p = load<Profile>('fiq_profile', init); if (p.country && !COUNTRIES.includes(p.country)) p.country = 'FR'; api.setCountry(p.country ?? 'FR'); setMoneyCountry(p.country); setStrict(true); set({ ...p, zone: load<Zone | null>('fiq_zone', PARIS_DEFAULT), estimates: load<boolean>('fiq_estimates', false), compare: load<string[]>('fiq_compare', []), priorities: p.priorities ?? [], strictAdditives: true, autoCamera: p.autoCamera === true, language: p.language ?? 'fr', country: p.country ?? 'FR' }); },
    togglePriority: (k) => { if (k === 'eco') return; const p = get().priorities; const n = p.includes(k) ? p.filter((x) => x !== k) : [...p, k].slice(-2); set({ priorities: n }); persist({ ...get(), priorities: n }); },
    setPriorities: (ks) => { set({ priorities: ks }); persist({ ...get(), priorities: ks }); },
    setDiet: (d) => { set({ diet: d }); persist({ ...get(), diet: d }); },
    toggleAllergen: (k) => { const a = get().allergens; const n = a.includes(k) ? a.filter((x) => x !== k) : [...a, k]; set({ allergens: n }); persist({ ...get(), allergens: n }); },
    finish: () => { set({ onboarded: true }); persist({ ...get(), onboarded: true }); },
    reset: () => { set({ ...init, onboarded: false }); persist({ ...init, onboarded: false }); },
    addCompare: (id) => { const c = get().compare.includes(id) ? get().compare : [...get().compare, id].slice(-3); set({ compare: c }); save('fiq_compare', c); },
    toggleCompare: (id) => { const c = get().compare; const n = c.includes(id) ? c.filter((x) => x !== id) : [...c.filter((x) => x !== id), id].slice(-3); set({ compare: n }); save('fiq_compare', n); },
    removeCompare: (id) => { const c = get().compare.filter((x) => x !== id); set({ compare: c }); save('fiq_compare', c); },
    clearCompare: () => { set({ compare: [] }); save('fiq_compare', []); },
  };
});

/** Diet and allergies as one text: a remembered choice only counts while they are the same. */
export const needsOf = (p: { diet?: string; allergens?: string[] }) => `${p.diet ?? 'omnivore'}|${[...(p.allergens ?? [])].sort().join()}`;

/** What the API needs, derived from the saved profile (budget/overall/additives are ranking priorities, the rest are fit checks). */
export const apiPrefs = (p: Pick<Profile, 'priorities' | 'diet' | 'allergens'>) => ({ diet: p.diet, priorities: p.priorities, allergens: p.allergens });

/** Reload the profile for a specific account (called when account changes). */
export const hydrateProfile = () => {
  const p = load<Profile>('fiq_profile', init);
  setStrict(true);
  setLocale(p.language ?? 'fr');
  useProfile.setState({
    ...p,
    zone: load<Zone | null>('fiq_zone', PARIS_DEFAULT),
    estimates: load<boolean>('fiq_estimates', false),
    compare: load<string[]>('fiq_compare', []),
    priorities: p.priorities ?? [],
    strictAdditives: true,
    autoCamera: p.autoCamera === true,
    language: p.language ?? 'fr'
  });
};
