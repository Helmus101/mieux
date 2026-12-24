import { useEffect, useRef, useState } from 'react';
import { api } from '@shared/api/client';
import { t } from '@shared/i18n';
import { haptic } from '../ui';
import { scanClick } from '../haptics';
import { routes, useNav } from '../nav';
import ScanPeek from '../ScanPeek';
import { PartnerNote } from '../partner';
import { useHistory } from '@shared/stores';
import { useNavigationType } from 'react-router-dom';
import { cameraAlive, Cancelled, closeCamera, decodeImage, openCamera, preloadDecoder, scanBarcodes, setTorch, torchSupported, type SeenBox } from '../scanner';

/** The card that was open, so coming back from its alternatives shows it again instead of an empty scanner. */
let lastPeek: { code: string; at: number } | null = null;
const AWAKE_MS = 120_000;   // the screen stays on this long after the last scan, then the phone may sleep as usual

// Products are identified by their barcode only: from the live camera or from a photo of the barcode. No typed codes, no name search.
export default function Scan() {
  const { go } = useNav();
  const open = (c: string) => go(routes.product(c));
  const video = useRef<HTMLVideoElement>(null), frame = useRef<HTMLDivElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const stopScan = useRef<(() => void) | null>(null);
  const run = useRef(0);
  const returning = useNavigationType() === 'POP';
  const [peek, setPeekState] = useState<string | null>(() => (returning && lastPeek && Date.now() - lastPeek.at < 10 * 60_000 ? lastPeek.code : null));
  const setPeek = (c: string | null) => { lastPeek = c ? { code: c, at: Date.now() } : null; setPeekState(c); };
  const savedCount = useHistory((s) => s.saved.filter((x) => !x.done).length);
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  useEffect(() => { const f = () => setOnline(navigator.onLine !== false); window.addEventListener('online', f); window.addEventListener('offline', f); return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f); }; }, []);
  const locked = useRef(false);   // the result sheet is open: the camera keeps running but a new barcode must not replace what is being read
  const [box, setBox] = useState<SeenBox | null>(null), [hit, setHit] = useState(false);
  const lost = useRef<number | undefined>(undefined), hitT = useRef<number | undefined>(undefined);
  // The box follows the barcode while it is in view; a frame or two without it does not make it blink (kept 250 ms).
  const seen = (b: SeenBox | null) => {
    if (b) { window.clearTimeout(lost.current); lost.current = undefined; setBox(b); }
    else if (lost.current === undefined) lost.current = window.setTimeout(() => { lost.current = undefined; setBox(null); }, 250);
  };
  const flash = () => { window.clearTimeout(hitT.current); setHit(true); hitT.current = window.setTimeout(() => setHit(false), 700); };
  useEffect(() => () => { window.clearTimeout(lost.current); window.clearTimeout(hitT.current); }, []);
  const [on, setOn] = useState(false), [opening, setOpening] = useState(true), [torch, setTorchOn] = useState(false), [canTorch, setCanTorch] = useState(false), [err, setErr] = useState('');

  const starting = useRef(false), setStarting = (v: boolean) => { starting.current = v; setOpening(v); };
  const stop = () => { run.current++; stopScan.current?.(); stopScan.current = null; closeCamera(stream.current); stream.current = null; setOn(false); setTorchOn(false); setBox(null); };
  const start = async () => {
    stop();   // a restart never leaves the previous camera running
    setErr(''); setStarting(true);
    const id = ++run.current;
    preloadDecoder();  // downloads while the camera starts, not after
    try {
      stream.current = await openCamera(video.current!, () => id === run.current); setOn(true); setStarting(false); setCanTorch(torchSupported(stream.current));
      stream.current.getVideoTracks()[0]?.addEventListener('ended', () => { if (id === run.current && document.visibilityState === 'visible') void start(); });   // taken away by a call or another app
      const stopper = await scanBarcodes(video.current!, (c) => {
        if (locked.current) return;
        scanClick(); haptic('success'); flash();
        setPeek(c);     // keep the camera running; the card shows the product
      }, frame.current, true, seen);
      if (id !== run.current) { stopper(); return; }
      stopScan.current = stopper;
    } catch (e) { if (id === run.current) setStarting(false); if (!(e instanceof Cancelled)) haptic('error'); if (!(e instanceof Cancelled)) setErr(t((e as Error).name === 'NotAllowedError' ? 'scan.camDenied' : (e as Error).name === 'NotFoundError' ? 'scan.camNone' : 'scan.camFail', { e: (e as Error).message })); }
  };
  useEffect(() => { start(); return stop; }, []); // the live camera opens as soon as the screen does
  // Phone locked between two aisles, then taken out again: the picture must be live, not black. A camera that still works is kept (no new
  // permission question on iPhone); one that does not is opened again.
  useEffect(() => {
    const back = async () => {
      if (document.visibilityState !== 'visible') return;
      const id = run.current;
      if (!stream.current && navigator.mediaDevices && !starting.current) { void start(); return; }
      if (stream.current && !(await cameraAlive(stream.current, video.current)) && id === run.current && document.visibilityState === 'visible') void start();
    };
    document.addEventListener('visibilitychange', back); window.addEventListener('pageshow', back);
    return () => { document.removeEventListener('visibilitychange', back); window.removeEventListener('pageshow', back); };
  }, []);
  // Keep the screen on while shopping: unlocking the phone for every product is the slowest part of a scan.
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null, over = false;
    const free = () => { void lock?.release().catch(() => undefined); lock = null; };
    const take = () => { if (!over && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then((l) => { if (over) void l.release(); else lock = l; }).catch(() => undefined); };
    take(); document.addEventListener('visibilitychange', take);
    const end = () => { over = true; free(); document.removeEventListener('visibilitychange', take); };
    const timer = setTimeout(end, AWAKE_MS);
    return () => { clearTimeout(timer); end(); };
  }, [on, peek]);
  const flip = async () => { haptic('tap'); setTorchOn(await setTorch(stream.current, !torch)); };
  const fromPhoto = async (f?: File) => {
    if (!f) return; setErr('');
    const c = await decodeImage(f).catch(() => null);
    if (c) { scanClick(); haptic('success'); api.getWebPriceQuick(c); stop(); open(c); } else { haptic('error'); setErr(t('scan.noCode')); }
  };
  const leave = (to: string) => { haptic('tap'); stop(); go(to); };
  return (
    <main className={'cam' + (peek ? ' has-peek' : '')}>
      <video ref={video} muted playsInline />
      <div className="cam-mask"><div className={'cam-frame' + (on ? ' live' : ' idle') + (box ? ' seen' : '') + (hit ? ' hit' : '')} ref={frame}><i className="cam-laser" aria-hidden /></div></div>
      {box && on && <div className={'cam-box' + (hit ? ' hit' : '')} aria-hidden style={{ transform: `translate(${box.x - 6}px, ${box.y - 6}px)`, width: box.w + 12, height: box.h + 12 }} />}
      <div className="cam-top">
        {canTorch && on && <button className={'cam-btn' + (torch ? ' lit' : '')} onClick={flip} aria-label={t('scan.torch')} aria-pressed={torch}><svg viewBox="0 0 24 24"><path d="M7 3h10l-2 7v3l-3 3-3-3v-3zM12 16v5" /></svg></button>}
      </div>
      <PartnerNote cam />
      {peek && <ScanPeek code={peek} onClose={() => { locked.current = false; setPeek(null); }} onExpandedChange={(v) => { locked.current = v; }} />}
      <div className="cam-bottom">
        {err ? <p className="cam-err" role="alert">{err}</p> : !peek && <p>{!online ? t('net.offline') : on ? t('scan.point') : opening ? t('scan.opening') : t('simple.camNeeded')}</p>}
        {!on && !opening && <button className="cam-main" onClick={start}>{t('scan.open')}</button>}
        {/* Everything the thumb needs is down here: one hand holds the phone, the other pushes the cart. */}
        <div className="cam-bar">
          <label className="cam-btn"><svg viewBox="0 0 24 24" aria-hidden><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.4" /></svg><span className="vh">{t('scan.gallery')}</span><input type="file" accept="image/*" className="vh" onChange={(e) => fromPhoto(e.target.files?.[0])} /></label>
          <button className="cam-btn wide" onClick={() => leave(routes.list)}><svg viewBox="0 0 24 24" aria-hidden><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></svg>{t('tabs.list')}{savedCount > 0 && <b>{savedCount}</b>}</button>
          <button className="cam-btn" onClick={() => leave(routes.profile)} aria-label={t('tabs.profile')}><svg viewBox="0 0 24 24" aria-hidden><path d="M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0" /></svg></button>
        </div>
      </div>
    </main>
  );
}
