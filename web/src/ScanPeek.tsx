import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSpringDrag } from './spring';
import { api } from '@shared/api/client';
import { t } from '@shared/i18n';
import { chainsFor } from '@shared/chains';
import { formatCents } from '@shared/utils/format';
import { needsOf, useHistory, useProfile } from '@shared/stores';
import { countScan } from './account';
import { bestAlternative, cachedAlternatives, fetchAlternatives, hasAlternatives } from './alternatives';
import { haptic, Loader, Skeleton } from './ui';
import SaveButton from './SaveButton';
import SwapButton from './SwapButton';
import { routes, useNav } from './nav';
import { PRODUCT_CACHE_MS, prodKey, readCache, writeCache } from './swr';
import { getStrict } from '@shared/config';

/* eslint-disable @typescript-eslint/no-explicit-any */
const ProductPage = lazy(() => import('./screens/Product'));
type Fail = 'notfound' | 'notfood' | 'net' | 'server';
const SLOW_MS = 5000;
const PRICE_WAIT_MS = 12000;   // same ceiling as the product page: after this the value tile stops waiting

/** The answer over the live camera: the product, its two scores, and the first alternative that is really better or cheaper. It stays until the
 *  shopper closes it or scans another product. The full page opens over the scanner, as a history entry, so the phone's back gesture closes it. */
export default function ScanPeek({ code, onExpandedChange, onClose }: { code: string; onExpandedChange?: (open: boolean) => void; onClose: () => void }) {
  const [d, setD] = useState<any>(null), [fail, setFail] = useState<Fail | null>(null), [stale, setStale] = useState(false), [slow, setSlow] = useState(false), [tries, setTries] = useState(0);
  const lastDrag = useRef(0);
  const { go } = useNav(), navigate = useNavigate();
  const sheet = (useLocation().state as { sheet?: string } | null)?.sheet === code;
  const [expanded, setExpanded] = useState(false), [shown, setShown] = useState(false), isOpen = useRef(false);
  const body = useRef<HTMLDivElement>(null), touch = useRef({ y: 0, top: 0 });
  const expand = () => { haptic('tap'); navigate(routes.scan, { state: { sheet: code } }); };
  const collapse = () => { if (sheet) navigate(-1); };
  useEffect(() => {
    if (sheet) {
      isOpen.current = true; setExpanded(true); onExpandedChange?.(true);
      let b = 0; const a = requestAnimationFrame(() => { b = requestAnimationFrame(() => setShown(true)); });
      return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); };
    }
    if (!isOpen.current) return;
    // Closing the opened product (swipe down, back) closes the card as well: the scanner is clean again.
    isOpen.current = false; setShown(false); onExpandedChange?.(false);
    const done = setTimeout(() => { setExpanded(false); onClose(); }, 360);
    return () => clearTimeout(done);
  }, [sheet, code]);
  useEffect(() => () => onExpandedChange?.(false), []);   // closing the card unlocks the scanner
  const [priceDone, setPriceDone] = useState(false), [webV, setWebV] = useState<number | null>(null);   // value score from the web price, when the stored data had no price
  const addScan = useHistory((s) => s.addScan);
  // Dragged down it follows the finger, and a flick throws it off screen (momentum-projected); a short pull springs back.
  const { ref, set } = useSpringDrag<HTMLDivElement>({
    axis: 'y', response: 0.3, bounce: 0.1, snaps: () => [0, 220],
    onMove: (y) => { if (y) lastDrag.current = performance.now(); if (ref.current) ref.current.style.opacity = String(1 - Math.min(1, Math.max(0, y) / 160)); },
    onSettle: (pt) => { if (pt > 0) onClose(); },
  });
  const tapped = () => performance.now() - lastDrag.current > 200;   // the end of a drag is not a tap

  useEffect(() => {
    let live = true;
    // A product seen before shows at once, and stays if the network does not answer.
    const known = readCache<any>(prodKey(code, false, getStrict()), PRODUCT_CACHE_MS);
    const snap = useHistory.getState().productById(code);
    setD(known); setFail(null); setStale(false); setSlow(false); set(0); setPriceDone(false); setWebV(null); if (!sheet) setExpanded(false);
    const slowT = setTimeout(() => { if (live) setSlow(true); }, SLOW_MS);
    // Both requests start together: the price endpoint loads the product itself, so there is nothing to wait for.
    // PRICE_WAIT_MS bounds the whole wait from the scan, not from the product fetch.
    const giveUp = setTimeout(() => { if (live) setPriceDone(true); }, PRICE_WAIT_MS);
    const failed = (kind: Fail) => {
      if (!live) return;
      setPriceDone(true);
      if (kind === 'net' || kind === 'server') { if (known) { setStale(true); return; } if (snap) { setD({ product: snap, fit: [] }); setStale(true); return; } }
      setD(null); setFail(kind);
    };
    if (navigator.onLine === false) failed('net');   // no point in letting the shopper wait for the retries
    else {
      api.getWebPriceQuick(code).then((w: any) => { if (live && w?.value_score != null) setWebV(w.value_score); }).catch(() => undefined).finally(() => { if (live) { clearTimeout(giveUp); setPriceDone(true); } });
      api.getProduct(code).then((x: any) => {
        if (!live) return;
        setD(x); setStale(false); setFail(null); writeCache(prodKey(code, false, getStrict()), x); addScan(x.product); api.addScan(code).catch(() => undefined); countScan(code);
      }).catch((e: any) => { const st = e?.response?.status; failed(!e?.response ? 'net' : st === 404 ? (e.response.data?.detail === 'not_food' ? 'notfood' : 'notfound') : 'server'); }).finally(() => clearTimeout(slowT));
    }
    return () => { live = false; clearTimeout(giveUp); clearTimeout(slowT); };
  }, [code, tries]);
  // The signal comes and goes between the aisles: ask again by itself when it returns.
  useEffect(() => {
    if (fail !== 'net' && !stale) return;
    const again = () => setTries((n) => n + 1);
    window.addEventListener('online', again);
    return () => window.removeEventListener('online', again);
  }, [fail, stale]);

  const p = d?.product, sc = p?.score;
  // The better option, on the card itself. Asked for once the product is known, with the very request the alternatives screen makes (shared answer).
  const vp = useProfile((s) => s.valueProfile) ?? 'budget', country = useProfile((s) => s.country);
  const myChains = (useProfile((s) => s.chains) ?? []).filter((id) => chainsFor(country).some((c) => c.id === id));
  const [alts, setAlts] = useState<{ code: string; r: any } | null>(null), [altsDone, setAltsDone] = useState(false);
  const ready = !!p && !stale;
  useEffect(() => {
    if (!ready) return;
    let live = true;
    const c = cachedAlternatives(code);
    setAlts(c ? { code, r: c } : null); setAltsDone(false);
    fetchAlternatives(code).then((r) => { if (live && hasAlternatives(r)) setAlts({ code, r }); }).catch(() => undefined).finally(() => { if (live) setAltsDone(true); });
    return () => { live = false; };
  }, [code, ready]);
  const found = alts?.code === code ? alts.r : null;
  const best = found ? bestAlternative(found, vp, myChains) : null;
  const toAlts = () => { if (!tapped()) return; haptic('tap'); go(routes.alternatives(code)); };

  const conflict = (d?.fit ?? []).some((x: any) => (x.priority.startsWith('allergen:') || x.priority.startsWith('diet:')) && x.status === 'conflict');
  const tone = conflict ? 'b' : sc?.tone;
  const color = tone === 'b' ? 'var(--bad)' : tone === 'w' ? 'var(--warn)' : 'var(--accent)';
  const pq: number | null = d?.price_context?.value?.value_score ?? webV;
  // Another product is only pushed when this one is weak: a score that is not green, or something the shopper cannot eat. A good product is left
  // alone, with a quiet way to the list. Until the price is known the card waits rather than showing one and then the other.
  const weak = conflict || sc?.tone === 'w' || sc?.tone === 'b' || (pq != null && pq < 65), undecided = !weak && pq == null && !priceDone;
  // Chosen on an earlier trip: shown at once, before any answer and without a network. This is the memory the shopper does not need to have.
  const needs = useProfile(needsOf), swap = useHistory((s) => s.swaps[code]), mine = swap && (swap.needs ?? '') === needs ? swap : undefined;
  const option = mine?.product ?? (best && weak ? { ...best.product, savedPrice: best.pricePerUnitCents != null ? { perKgCents: best.pricePerUnitCents, liquid: best.unit === 'L', estimate: best.approx } : undefined } : null);
  const optionQ = mine ? mine.product.score?.total : best?.quality;
  const optionWhy = mine ? 'scan.altMine' : best?.betterQuality && best.cheaper ? 'scan.altBoth' : best?.betterQuality ? 'scan.altQuality' : 'scan.altCheaper';
  const optionPrice = mine ? (mine.product.savedPrice?.perKgCents > 0 ? `${mine.product.savedPrice.estimate ? '~ ' : ''}${formatCents(mine.product.savedPrice.perKgCents)}/${mine.product.savedPrice.liquid ? 'L' : 'kg'}` : '')
    : best?.diffPerUnitCents ? `${best.approx ? '~ ' : ''}${best.diffPerUnitCents < 0 ? '−' : '+'}${formatCents(Math.abs(best.diffPerUnitCents))}/${best.unit}` : '';
  const verdict = conflict ? t('scan.peekConflict') : sc ? t('score.' + sc.band) : t('score.na');
  const failText: Record<Fail, [string, string]> = {
    notfound: [t('scan.peekFailed'), t('scan.peekNotIn')], notfood: [t('product.nf.foodTitle'), t('product.nf.food')],
    net: [t('scan.netTitle'), t('scan.netBody')], server: [t('product.nf.srvTitle'), t('product.nf.srv')],
  };
  return (
    <>
    <section ref={ref} className={'peek' + (expanded ? ' peek-hidden' : '')} aria-label={p?.name ?? t('tabs.scan')}
      onTouchStart={(e) => { touch.current.y = e.touches[0].clientY; }} onTouchEnd={(e) => { if (p && touch.current.y - e.changedTouches[0].clientY > 36) expand(); }}>
      <button type="button" className="peek-close" aria-label={t('scan.close')} onClick={() => { if (tapped()) { haptic('tap'); onClose(); } }}><i aria-hidden /></button>
      {fail ? <div className="peek-fail" role="alert">
          <div className="peek-fail-top">
            <span className="peek-fail-ico" aria-hidden><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{fail === 'net' ? <path d="M3 3l18 18M8.5 16a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 5-2.7M19 12.5a10 10 0 0 0-3-2M2 9a15 15 0 0 1 4-2.6M22 9a15 15 0 0 0-11-4M12 20h.01" /> : <><circle cx="11" cy="11" r="7" /><path d="M16.5 16.5 21 21" /></>}</svg></span>
            <div><b>{failText[fail][0]}</b><span className="mut sm">{failText[fail][1]}</span></div>
          </div>
          {fail === 'net' || fail === 'server'
            ? <button type="button" className="peek-cta" onClick={() => { haptic('tap'); setTries((n) => n + 1); }}>{t('common.retry')}</button>
            : <span className="peek-fail-code">{code}</span>}
        </div>
        : !p ? <div role="status" aria-label={t('common.loading')}><div className="peek-top"><Skeleton h={64} w={64} /><div className="peek-main" style={{ gap: 8 }}><Skeleton h={18} w="80%" /><Skeleton h={14} w="40%" /></div></div><div className="peek-scores" style={{ marginTop: 14 }}><Skeleton h={76} /><Skeleton h={76} /></div>{slow && <p className="peek-slow">{t('scan.slow')}</p>}</div> : <>
        <div className="peek-id">
          <button type="button" className="peek-top" onClick={() => { if (tapped()) expand(); }}>
            {p.imageUrl && <img src={p.imageUrl} alt="" width={56} height={56} />}
            <span className="peek-main"><b>{p.name}</b><span className="mut sm">{stale ? t('history.offline') : p.brand && p.brand.toLowerCase() !== (p.name ?? '').toLowerCase() ? p.brand.split(',')[0] : ''}</span></span>
          </button>
          {!option && !(ready && (!altsDone || undecided)) && <SaveButton product={p} />}
        </div>
        <button type="button" className="peek-scores" onClick={() => { if (tapped()) expand(); }}>
          <span className="ptile"><span className="peek-cap">{t('score.quality')}</span><span className="peek-n" style={{ color }}>{sc ? sc.total : '–'}<i>/100</i></span><small style={conflict ? { color: 'var(--bad)', fontWeight: 700 } : undefined}>{verdict}</small></span>
          <span className="ptile" aria-live="polite" aria-busy={!priceDone}><span className="peek-cap">{t('score.value')}</span><span className="peek-n" style={{ color: pq == null ? 'var(--mut)' : pq >= 65 ? 'var(--accent)' : pq >= 40 ? 'var(--warn)' : 'var(--bad)' }}>{pq != null ? <>{pq}<i>/100</i></> : priceDone ? '–' : <span className="mini-ring" aria-hidden />}</span><small>{pq == null && priceDone ? t('score.pqNone') : pq == null ? t('alt.pricing') : t(pq >= 65 ? 'score.pqGood' : pq >= 40 ? 'score.pqOk' : 'score.pqLow')}</small></span>
        </button>
        {option ? (
          <div className="peek-alt">
            <button type="button" className="peek-alt-go" onClick={toAlts}>
              {option.imageUrl ? <img src={option.imageUrl} alt="" width={44} height={44} /> : null}
              <span className="peek-alt-t">
                <small>{t(optionWhy)}</small>
                <b>{option.name}</b>
                <span>{[optionQ != null ? `${t('score.quality')} ${Math.round(optionQ)}` : '', optionPrice].filter(Boolean).join(' · ')}</span>
              </span>
            </button>
            <SwapButton product={option} original={{ id: p.id, name: p.name }} />
          </div>
        ) : found && !undecided ? <button type="button" className={'peek-cta' + (weak ? '' : ' quiet')} onClick={toAlts}>{t('scan.altSee')}</button>
          : ready && (!altsDone || undecided) ? <div className="peek-alt wait" role="status"><span className="mini-ring" aria-hidden />{t('scan.altWait')}</div>
          : <button type="button" className="peek-cta quiet" onClick={() => { if (tapped()) expand(); }}>{t('scan.peekOpen')}</button>}
      </>}
    </section>
      {expanded && (
        <div className={'peek-sheet' + (shown ? ' open' : '')}
          onTouchStart={(e) => { touch.current = { y: e.touches[0].clientY, top: body.current?.scrollTop ?? 0 }; }}
          onTouchEnd={(e) => { if (touch.current.top <= 0 && e.changedTouches[0].clientY - touch.current.y > 80) collapse(); }}>
          <button type="button" className="peek-handle" onClick={collapse} aria-label={t('common.back')}><i /></button>
          <div className="peek-body" ref={body}>
            <Suspense fallback={<Loader />}><ProductPage barcode={code} onBack={collapse} /></Suspense>
          </div>
        </div>
      )}
    </>
  );
}
