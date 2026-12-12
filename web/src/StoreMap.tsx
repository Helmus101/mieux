import { useEffect, useMemo, useRef, useState } from 'react';
import { t } from '@shared/i18n';
import { directionsUrl } from './place';
import { ChainLogo, haptic } from './ui';

/** One map with every store of the list. No map library: OpenStreetMap tiles are plain images placed with Web Mercator maths,
 *  so nothing is added to the bundle and nothing is requested until the user opens the map.
 *  The view (centre + fractional zoom) starts fitted to all pins and can be changed with the + / − buttons, by dragging, or by pinching.
 *  A pin is a 44 px button that opens the store's card below the map. */
export type Pin = { key: string; chain_id: string; chain: string; lat: number; lon: number; address?: string | null; name?: string | null; distance_m?: number | null };

const W = 360, H = 320, TILE = 256, ZMIN = 3, ZMAX = 18; // virtual size in px; everything is drawn in percentages so it scales to the screen
const nx = (lon: number) => (lon + 180) / 360;
const ny = (lat: number) => { const r = (lat * Math.PI) / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2; };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const dist = (m: number) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
type View = { z: number; x: number; y: number }; // fractional zoom, centre in 0..1 world coordinates

/** The view that shows every point with a margin. */
function fit(pts: { lat: number; lon: number }[]): View {
  const xs = pts.map((p) => nx(p.lon)), ys = pts.map((p) => ny(p.lat));
  let z = 17;
  for (; z > 9; z--) { const s = 2 ** z * TILE; if ((Math.max(...xs) - Math.min(...xs)) * s <= W * 0.7 && (Math.max(...ys) - Math.min(...ys)) * s <= H * 0.7) break; }
  return { z, x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 };
}

export default function StoreMap({ pins, me, meLabel }: { pins: Pin[]; me: { lat: number; lon: number } | null; meLabel: string }) {
  const [sel, setSel] = useState<string | null>(pins[0]?.key ?? null);
  // The parent rebuilds `pins` on every render, so the view resets only when the stores or the position really change.
  const sig = pins.map((p) => `${p.key}:${p.lat},${p.lon}`).join('|') + (me ? `@${me.lat},${me.lon}` : '');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const start = useMemo(() => fit([...pins, ...(me ? [me] : [])]), [sig]);
  const [v, setV] = useState<View>(start);
  useEffect(() => { setV(start); setSel(pins[0]?.key ?? null); }, [start]); // a new search resets the view
  const box = useRef<HTMLDivElement>(null), ptrs = useRef(new Map<number, { x: number; y: number }>()), g = useRef<{ d0: number; z0: number; moved: boolean }>({ d0: 0, z0: 0, moved: false });

  const S = 2 ** v.z * TILE;                       // world size in px at the current zoom
  const zt = clamp(Math.round(v.z), ZMIN, ZMAX), k = 2 ** (v.z - zt); // tiles come from the nearest whole zoom and are scaled by k
  const ox = v.x * S - W / 2, oy = v.y * S - H / 2; // top-left corner of the view in px
  const tiles: { x: number; y: number; left: number; top: number }[] = [], n = 2 ** zt, ts = TILE * k;
  for (let ty = Math.floor(oy / ts); ty <= Math.floor((oy + H) / ts); ty++)
    for (let tx = Math.floor(ox / ts); tx <= Math.floor((ox + W) / ts); tx++)
      if (ty >= 0 && ty < n) tiles.push({ x: ((tx % n) + n) % n, y: ty, left: tx * ts - ox, top: ty * ts - oy });
  const at = (lat: number, lon: number) => ({ left: `${((nx(lon) * S - ox) / W) * 100}%`, top: `${((ny(lat) * S - oy) / H) * 100}%` });
  const zoom = (d: number) => { haptic('tap'); setV((c) => ({ ...c, z: clamp(Math.round(c.z) + d, ZMIN, ZMAX) })); };

  const scale = () => (box.current ? W / box.current.getBoundingClientRect().width : 1); // screen px -> virtual px
  const down = (e: React.PointerEvent) => { ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); g.current.moved = false; if (ptrs.current.size === 2) { const [a, b] = [...ptrs.current.values()]; g.current.d0 = Math.hypot(a.x - b.x, a.y - b.y); g.current.z0 = v.z; } };
  const move = (e: React.PointerEvent) => {
    const prev = ptrs.current.get(e.pointerId); if (!prev) return;
    if (ptrs.current.size === 2) {
      ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...ptrs.current.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (g.current.d0 > 0) { g.current.moved = true; setV((c) => ({ ...c, z: clamp(g.current.z0 + Math.log2(d / g.current.d0), ZMIN, ZMAX) })); }
      return;
    }
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    if (!g.current.moved && Math.hypot(dx, dy) < 4) return;
    if (!g.current.moved) box.current?.setPointerCapture(e.pointerId); // from here the drag belongs to the map, a plain tap still reaches the pin
    g.current.moved = true; ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const k2 = scale();
    setV((c) => { const s = 2 ** c.z * TILE; return { ...c, x: clamp(c.x - (dx * k2) / s, 0, 1), y: clamp(c.y - (dy * k2) / s, 0, 1) }; });
  };
  const up = (e: React.PointerEvent) => { ptrs.current.delete(e.pointerId); if (ptrs.current.size === 0) g.current.moved = false; setV((c) => (Math.abs(c.z - Math.round(c.z)) < 0.05 ? { ...c, z: Math.round(c.z) } : c)); };

  const cur = pins.find((p) => p.key === sel) ?? pins[0];
  return (
    <div className="smap">
      <div className="smap-box" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {tiles.map((q) => <img key={`${zt}/${q.x}/${q.y}/${q.left}`} src={`https://tile.openstreetmap.org/${zt}/${q.x}/${q.y}.png`} alt="" draggable={false} referrerPolicy="no-referrer" style={{ left: `${(q.left / W) * 100}%`, top: `${(q.top / H) * 100}%`, width: `${(ts / W) * 100}%`, height: `${(ts / H) * 100}%` }} />)}
        {me && <span className="smap-me" style={at(me.lat, me.lon)} role="img" aria-label={meLabel} />}
        {pins.map((p) => (
          <button key={p.key} className={`smap-pin${p.key === cur?.key ? ' on' : ''}`} style={at(p.lat, p.lon)} aria-label={`${p.chain}${p.distance_m != null ? `, ${dist(p.distance_m)}` : ''}`} aria-pressed={p.key === cur?.key} onClick={() => { haptic('tap'); setSel(p.key); }}>
            <ChainLogo id={p.chain_id} name={p.chain} size={26} />
          </button>))}
        <div className="smap-ctl">
          <button aria-label={t('where.zoomIn')} disabled={v.z >= ZMAX} onClick={() => zoom(1)}>+</button>
          <button aria-label={t('where.zoomOut')} disabled={v.z <= ZMIN} onClick={() => zoom(-1)}>−</button>
          <button aria-label={t('where.recenter')} onClick={() => { haptic('tap'); setV(start); }}>⌖</button>
        </div>
        <span className="smap-credit">© OpenStreetMap</span>
      </div>
      {cur && (
        <div className="smap-card">
          <ChainLogo id={cur.chain_id} name={cur.chain} size={36} />
          <div className="wmain"><b>{cur.chain}</b><span className="mut sm">{cur.address || (cur.name && cur.name !== cur.chain ? cur.name : '')}</span></div>
          <div className="wside">{cur.distance_m != null && <b>{dist(cur.distance_m)}</b>}<a className="wroute" target="_blank" rel="noreferrer" href={directionsUrl({ lat: cur.lat, lon: cur.lon, name: cur.name, address: cur.address })}>{t('where.route')}</a></div>
        </div>)}
    </div>
  );
}
