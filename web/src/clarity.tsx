// Microsoft Clarity (session replay and heatmaps), in its cookieless mode (no tracking cookie, no cross-visit identity). During the pilot it started
// without asking; since the wider launch (2026-12-24) nothing loads before the person says yes. The question comes once, after a few scans and
// never over the scanner; the answer is remembered and can be changed on the privacy page.
import { useState } from 'react';
import Clarity from '@microsoft/clarity';
import { t } from '@shared/i18n';

const ID: string = (import.meta.env.VITE_CLARITY_ID as string | undefined)?.trim() || 'zsza9hwlhy';
const KEY = 'mx_clarity';   // 'yes' | 'no'
const choice = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

let loaded = false;
function load() {
  if (loaded || !ID || !/^[a-z0-9]{6,20}$/i.test(ID)) return;
  loaded = true;
  Clarity.init(ID);   // no consent call: cookieless mode
}

/** A named moment (scan, alternatives, feedback…) so recordings can be filtered by it. Does nothing without consent. */
export const clarityEvent = (name: string) => { if (loaded) { try { Clarity.event(name); } catch { /* recorder not ready */ } } };

/** Starts recording at startup when the person already agreed. */
export const startClarityIfAllowed = () => { if (choice() === 'yes') load(); };
export const clarityAvailable = () => !!ID;
export const clarityChoice = choice;
export function setClarity(on: boolean) {
  try { localStorage.setItem(KEY, on ? 'yes' : 'no'); } catch { /* storage unavailable */ }
  if (on) load(); else if (loaded) location.reload();   // stopping a running recorder: reload without it
}

/** A small card asking once whether Mieux may record the session. Shown in the app only, never over the scanner. */
export function ClarityAsk() {
  const [gone, setGone] = useState(false);
  if (gone || !ID || choice()) return null;
  const pick = (on: boolean) => { setClarity(on); setGone(true); };
  return (
    <div role="dialog" aria-labelledby="cl-t" className="cl-ask">
      <b id="cl-t">{t('clarity.title')}</b>
      <p>{t('clarity.body')} <a href="/confidentialite">{t('clarity.more')}</a></p>
      <div className="cl-btns">
        <button type="button" className="btn" onClick={() => pick(false)}>{t('clarity.no')}</button>
        <button type="button" className="btn primary" onClick={() => pick(true)}>{t('clarity.yes')}</button>
      </div>
    </div>
  );
}
