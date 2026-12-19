import { useEffect, useRef, useState } from 'react';
import { api } from '@shared/api/client';
import { t } from '@shared/i18n';
import { haptic } from '../ui';
import { scanClick } from '../haptics';
import { routes, useNav } from '../nav';
import ScanPeek from '../ScanPeek';
import { PartnerNote } from '../partner';
import { Cancelled, closeCamera, decodeImage, openCamera, preloadDecoder, scanBarcodes, setTorch, torchSupported, type SeenBox } from '../scanner';

// Products are identified by their barcode only: from the live camera or from a photo of the barcode. No typed codes, no name search.
export default function Scan() {
  const { go } = useNav();
  const open = (c: string) => go(routes.product(c));
  const video = useRef<HTMLVideoElement>(null), frame = useRef<HTMLDivElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const stopScan = useRef<(() => void) | null>(null);
  const run = useRef(0);
  const [peek, setPeek] = useState<string | null>(null);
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
  const [on, setOn] = useState(false), [starting, setStarting] = useState(true), [torch, setTorchOn] = useState(false), [canTorch, setCanTorch] = useState(false), [err, setErr] = useState('');

  const stop = () => { run.current++; stopScan.current?.(); stopScan.current = null; closeCamera(stream.current); stream.current = null; setOn(false); };
  const start = async () => {
    if (starting && stream.current === null && run.current > 0 && !err) return;  // a camera request is already under way
    setErr(''); setStarting(true);
    const id = ++run.current;
    preloadDecoder();  // downloads while the camera starts, not after
    try {
      stream.current = await openCamera(video.current!, () => id === run.current); setOn(true); setStarting(false); setCanTorch(torchSupported(stream.current));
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
  const flip = async () => { haptic('tap'); setTorchOn(await setTorch(stream.current, !torch)); };
  const fromPhoto = async (f?: File) => {
    if (!f) return; setErr('');
    const c = await decodeImage(f).catch(() => null);
    if (c) { scanClick(); haptic('success'); api.getWebPriceQuick(c); stop(); open(c); } else { haptic('error'); setErr(t('scan.noCode')); }
  };
  const close = () => { haptic('tap'); stop(); go(routes.list); };
  return (
    <main className="cam">
      <video ref={video} muted playsInline />
      <div className="cam-mask"><div className={'cam-frame' + (on ? ' live' : ' idle') + (box ? ' seen' : '') + (hit ? ' hit' : '')} ref={frame}><i className="cam-laser" aria-hidden /></div></div>
      {box && on && <div className={'cam-box' + (hit ? ' hit' : '')} aria-hidden style={{ transform: `translate(${box.x - 6}px, ${box.y - 6}px)`, width: box.w + 12, height: box.h + 12 }} />}
      <div className="cam-top">
        <button className="cam-btn" onClick={close} aria-label={t('common.back')}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
        {canTorch && on && <button className={'cam-btn' + (torch ? ' lit' : '')} onClick={flip} aria-label={t('scan.torch')}><svg viewBox="0 0 24 24"><path d="M7 3h10l-2 7v3l-3 3-3-3v-3zM12 16v5" /></svg></button>}
      </div>
      <PartnerNote cam onChange={() => go(routes.profile)} />
      {peek && <ScanPeek code={peek} onClose={() => { locked.current = false; setPeek(null); }} onExpandedChange={(v) => { locked.current = v; }} />}
      <div className="cam-bottom">
        {err ? <p className="cam-err">{err}</p> : <p>{on ? t('scan.point') : starting ? t('scan.opening') : t('simple.camNeeded')}</p>}
        {!on && !starting && <button className="cam-main" onClick={start}>{t('scan.open')}</button>}
        <label className="cam-link">{t('scan.gallery')}<input type="file" accept="image/*" hidden onChange={(e) => fromPhoto(e.target.files?.[0])} /></label>
      </div>
    </main>
  );
}
