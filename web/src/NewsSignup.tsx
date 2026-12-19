import { useState } from 'react';
import { api } from '@shared/api/client';
import { clarityEvent } from './clarity';

const KEY = 'mx_news';   // 'done' once an address has been saved
export const newsState = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const setDone = () => { try { localStorage.setItem(KEY, 'done'); } catch { /* storage unavailable */ } };
const LATER = 'mx_news_later';   // scan count at which the person last chose "Plus tard"
const laterAt = () => { try { return Number(localStorage.getItem(LATER)) || 0; } catch { return 0; } };
export const WALL_AT = 40, WALL_AGAIN = 25;
/** Soft wall: first shown at 40 scans; after "Plus tard", again every 25 scans. Never blocks the app. */
export const wallDue = (scans: number, later = laterAt()) => scans >= WALL_AT && (!later || scans >= later + WALL_AGAIN);

/** The e-mail popup. `required`: the soft wall after 40 scans (title and "Plus tard" button; it can always be closed).
 *  Otherwise (opened from Profile) it can be closed with the × or by tapping outside. */
export function NewsModal({ required, count = 40, onClose, onLater }: { required?: boolean; count?: number; onClose: () => void; onLater?: () => void }) {
  const [email, setEmail] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState<string | null>(null), [ok, setOk] = useState(false);
  const valid = /^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$/.test(email.trim());

  const send = async () => {
    setBusy(true); setMsg(null);
    try { await api.subscribeNews(email.trim(), true); setDone(); setOk(true); clarityEvent('email_saved'); setTimeout(onClose, 1400); }
    catch (e: unknown) { setMsg((e as { response?: { status?: number } })?.response?.status === 422 ? 'Vérifiez l\'adresse e-mail.' : 'Impossible d\'enregistrer pour l\'instant, réessayez.'); }
    finally { setBusy(false); }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="news-title" onClick={() => (required ? onLater ?? onClose : onClose)()}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(20,32,26,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ position: 'relative', width: '100%', maxWidth: 420, background: 'var(--card, #fff)', borderRadius: 18, padding: '24px 20px 20px', boxShadow: '0 20px 60px rgba(0,0,0,.25)' }}>
        {!required && <button type="button" aria-label="Fermer" onClick={onClose} style={{ position: 'absolute', top: 6, right: 6, width: 44, height: 44, border: 0, background: 'none', fontSize: 26, lineHeight: 1, color: 'var(--mut)', cursor: 'pointer' }}>×</button>}
        {ok ? (
          <><b id="news-title" style={{ fontSize: 20 }}>Merci !</b><p style={{ margin: '8px 0 0', color: 'var(--mut)' }}>Votre adresse est enregistrée.</p></>
        ) : (
          <>
            <b id="news-title" style={{ fontSize: 20 }}>{required ? `Déjà ${count} produits scannés !` : 'Recevoir les nouveautés de Mieux'}</b>
            <p style={{ margin: '8px 0 14px', color: 'var(--mut)', fontSize: 14.5, lineHeight: 1.5 }}>
              {required ? 'Laissez votre e-mail pour suivre les nouveautés de Mieux. ' : ''}Nous l'utilisons uniquement pour vous écrire quand Mieux évolue, jamais pour autre chose, et nous ne le partageons avec personne. Désinscription à tout moment (<a href="/confidentialite">confidentialité</a>).
            </p>
            <input type="email" inputMode="email" autoComplete="email" autoFocus placeholder="vous@exemple.fr" value={email} onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && valid && !busy) send(); }}
              style={{ width: '100%', boxSizing: 'border-box', padding: '13px 14px', borderRadius: 10, border: '1px solid var(--line)', font: 'inherit', fontSize: 16 }} />
            <button type="button" className="btn primary" disabled={busy || !valid} onClick={send} style={{ width: '100%', marginTop: 12 }}>{required ? 'Continuer' : 'S\'inscrire'}</button>
            {required && <button type="button" className="btn" onClick={onLater ?? onClose} style={{ width: '100%', marginTop: 8, minHeight: 44 }}>Plus tard</button>}
            {msg && <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--bad)' }}>{msg}</p>}
          </>
        )}
      </div>
    </div>
  );
}

/** Soft wall after 40 scanned products, until an address is saved; "Plus tard" postpones it by 25 scans. */
export function NewsPrompt({ scans }: { scans: number }) {
  const [done, setDone2] = useState(false);
  if (done || newsState() || !wallDue(scans)) return null;
  const later = () => { try { localStorage.setItem(LATER, String(scans)); } catch { /* storage unavailable */ } setDone2(true); };
  return <NewsModal required count={scans} onClose={() => setDone2(true)} onLater={later} />;
}
