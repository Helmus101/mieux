import { t } from '@shared/i18n';
import { chainsFor, FR_CHAINS } from '@shared/chains';
import { useProfile } from '@shared/stores';
import { ChainLogo } from './ui';
import { routes, useNav } from './nav';

// A store (or anyone) can hand out a link that opens Mieux with that store already selected in "Mes supermarchés":
//   mieuxmanger.vercel.app/intermarche   (a store's name as the path)   or   …/app?store=intermarche
// Only people who arrive through such a link start with the store; everyone else is untouched. It is a starting point, shown plainly
// and one tap to change: it limits which alternatives are listed, never a score or the order. It never overrides a store choice already made.
const KEY = 'mx_start_store';   // the store this person's link preselected (kept so the note can say so)
const get = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

/** Spellings and formats people put in a link, by chain id. Every id and every name is accepted too (accents, dots and dashes ignored). */
export const ALIASES: Record<string, string[]> = {
  carrefour: ['carrefour-market', 'carrefour-city', 'carrefour-express', 'carrefour-contact', 'carrefour-bio'],
  leclerc: ['e-leclerc', 'eleclerc', 'leclerc-drive', 'leclercdrive', 'e-leclerc-drive'],
  intermarche: ['intermarche-super', 'intermarche-hyper', 'intermarche-express', 'intermarche-contact', 'netto', 'les-mousquetaires'],
  auchan: ['auchan-supermarche', 'auchan-drive', 'my-auchan'],
  lidl: [],
  monoprix: ['monop', 'monoprix-bio', 'naturalia-monoprix'],
  superu: ['super-u', 'systeme-u', 'hyper-u', 'u-express', 'marche-u', 'coursesu'],
  aldi: ['aldi-france'],
  franprix: ['franprix-city'],
  casino: ['casino-supermarche', 'geant-casino', 'petit-casino', 'vival', 'spar', 'casino-shop'],
  picard: ['picard-surgeles'],
  biocoop: ['bio-coop'],
  naturalia: [],
  lavieclaire: ['la-vie-claire', 'vieclaire'],
  grandfrais: ['grand-frais'],
  cora: [],
  match: ['supermarche-match'],
};
const slug = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
const LOOKUP = new Map<string, string>();
for (const c of FR_CHAINS) for (const k of [c.id, c.name, ...(ALIASES[c.id] ?? [])]) LOOKUP.set(slug(k), c.id);
/** The chain id a path segment or ?store= value stands for, or null. */
export const chainOf = (x: string): string | null => { let v = x; try { v = decodeURIComponent(x); } catch { /* keep as is */ } return LOOKUP.get(slug(v)) ?? null; };

/** The store a link asks for: the first path segment (/intermarche) or ?store=. */
function requested(): { id: string; onPath: boolean } | null {
  const seg = location.pathname.replace(/^\/+|\/+$/g, '');
  if (seg && !seg.includes('/')) { const id = chainOf(seg); if (id) return { id, onPath: true }; }
  const q = new URLSearchParams(location.search).get('store');
  const id = q ? chainOf(q) : null;
  return id ? { id, onPath: false } : null;
}

/** The note belongs to the link, not to the selection: as soon as the person's stores are anything other than the link's store, the mark is
 *  dropped for good, so choosing that one store again later by hand does not bring the note back. */
let watching = false;
function watchSelection(): void {
  if (watching) return;
  watching = true;
  const check = (chains: string[] | undefined) => {
    const id = get();
    if (id && !((chains ?? []).length === 1 && (chains ?? [])[0] === id)) { try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ } }
  };
  check(useProfile.getState().chains);
  useProfile.subscribe((st) => check(st.chains));
}

/** Runs once at startup, before the first render. A /<store> path is rewritten to /app so the app opens on it. */
export function applyPartnerLink(): void {
  try {
    watchSelection();
    const req = requested();
    if (!req) return;
    const { id, onPath } = req;
    const prof = useProfile.getState();
    if (chainsFor(prof.country).some((c) => c.id === id) && !(prof.chains ?? []).length) {
      prof.setChains([id]);
      try { localStorage.setItem(KEY, id); } catch { /* storage unavailable */ }
    }
    const q = new URLSearchParams(location.search); q.delete('store');
    const rest = q.toString();
    history.replaceState(null, '', (onPath ? '/app' : location.pathname) + (rest ? '?' + rest : '') + location.hash);
  } catch { /* never blocks the app */ }
}

/** Shown while the link's store is the only selected store: its logo and name, what that means, and one tap to the settings where the stores are chosen.
 *  Gone as soon as the person changes their stores (here or in Profil). */
export function PartnerNote({ cam, compact }: { cam?: boolean; compact?: boolean }) {
  const chains = useProfile((s) => s.chains) ?? [];
  const { go } = useNav();
  const openSettings = () => go(routes.profile);   // the stores are chosen in Profil, under "Mes supermarchés"
  const id = get();
  const name = FR_CHAINS.find((c) => c.id === id)?.name;
  if (!id || !name || chains.length !== 1 || chains[0] !== id) return null;
  if (cam) return (   // over the camera: a dark pill
    <div className="partner-cam" role="note">
      <ChainLogo id={id} name={name} size={28} />
      <span>{t('partner.cam', { name })}</span>
      <button type="button" onClick={openSettings}>{t('partner.allShort')}</button>
    </div>
  );
  if (compact) return (   // a single light row, for pages where the store is context, not the subject
    <div className="partner-note compact" role="note">
      <ChainLogo id={id} name={name} size={28} />
      <span>{t('partner.cam', { name })}</span>
      <button type="button" onClick={openSettings}>{t('partner.allShort')}</button>
    </div>
  );
  return (
    <div className="partner-note" role="note">
      <ChainLogo id={id} name={name} size={40} />
      <b>{name}</b>
      <span>{t('partner.sub')}</span>
      <button type="button" onClick={openSettings}>{t('partner.all')}</button>
    </div>
  );
}
