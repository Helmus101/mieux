import { t } from '@shared/i18n';
import { chainsFor, FR_CHAINS } from '@shared/chains';
import { useProfile } from '@shared/stores';

// A store (or anyone) can hand out a link that opens Mieux with that store already selected in "Mes supermarchés":
//   mieuxmanger.vercel.app/intermarche   (a store's name as the path)   or   …/app?store=intermarche
// Only people who arrive through such a link start with the store; everyone else is untouched. It is a starting point, shown plainly
// and one tap to change: it limits which alternatives are listed, never a score or the order. It never overrides a store choice already made.
const KEY = 'mx_start_store';   // the store this person's link preselected (kept so the note can say so)
const get = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

/** The store a link asks for, if it names a known chain: the first path segment (/intermarche) or ?store=. */
function requested(): string | null {
  const seg = location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  const q = (new URLSearchParams(location.search).get('store') ?? '').toLowerCase();
  const id = FR_CHAINS.some((c) => c.id === seg) ? seg : q;
  return FR_CHAINS.some((c) => c.id === id) ? id : null;
}

/** Runs once at startup, before the first render. A /<store> path is rewritten to /app so the app opens on it. */
export function applyPartnerLink(): void {
  try {
    const id = requested();
    if (!id) return;
    const prof = useProfile.getState();
    if (chainsFor(prof.country).some((c) => c.id === id) && !(prof.chains ?? []).length) {
      prof.setChains([id]);
      try { localStorage.setItem(KEY, id); } catch { /* storage unavailable */ }
    }
    const q = new URLSearchParams(location.search); q.delete('store');
    const rest = q.toString();
    const onChainPath = location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase() === id;
    history.replaceState(null, '', (onChainPath ? '/app' : location.pathname) + (rest ? '?' + rest : '') + location.hash);
  } catch { /* never blocks the app */ }
}

/** The plain statement shown while the link's store is the only selected store. Gone as soon as the person changes their stores. */
export function PartnerNote({ onChange }: { onChange?: () => void }) {
  const chains = useProfile((s) => s.chains) ?? [];
  const id = get();
  const name = FR_CHAINS.find((c) => c.id === id)?.name;
  if (!id || !name || chains.length !== 1 || chains[0] !== id) return null;
  return (
    <div className="partner-note" role="note">
      <span>{t('partner.note', { name })}</span>
      {onChange && <button type="button" onClick={onChange}>{t('partner.change')}</button>}
    </div>
  );
}
