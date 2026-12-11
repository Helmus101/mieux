import { useMemo, useState } from 'react';
import { t } from '@shared/i18n';
import { directionsUrl } from './place';
import { ChainLogo, haptic } from './ui';

/** One map with every store of the list. No map library: OpenStreetMap tiles are plain images placed with Web Mercator maths,
 *  so nothing is added to the bundle and nothing is requested until the user opens the map. The zoom is chosen to fit all pins;
 *  a pin is a 44 px button that opens the store's card below the map. */
export type Pin = { key: string; chain_id: string; chain: string; lat: number; lon: number; address?: string | null; name?: string | null; distance_m?: number | null };

const W = 360, H = 320, TILE = 256; // virtual size in px; everything is drawn in percentages so it scales to the screen
const mx = (lon: number, z: number) => ((lon + 180) / 360) * 2 ** z * TILE;
const my = (lat: number, z: number) => { const r = (lat * Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z * TILE; };
const dist = (m: number) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);

export default function StoreMap({ pins, me }: { pins: Pin[]; me: { lat: number; lon: number } | null }) {
  const [sel, setSel] = useState<string | null>(pins[0]?.key ?? null);
  const g = useMemo(() => {
    const pts = [...pins.map((p) => ({ lat: p.lat, lon: p.lon })), ...(me ? [me] : [])];
    let z = 17;
    for (; z > 9; z--) {
      const xs = pts.map((p) => mx(p.lon, z)), ys = pts.map((p) => my(p.lat, z));
      if (Math.max(...xs) - Math.min(...xs) <= W * 0.7 && Math.max(...ys) - Math.min(...ys) <= H * 0.7) break;
    }
    const xs = pts.map((p) => mx(p.lon, z)), ys = pts.map((p) => my(p.lat, z));
    const ox = (Math.max(...xs) + Math.min(...xs)) / 2 - W / 2, oy = (Math.max(...ys) + Math.min(...ys)) / 2 - H / 2; // pixel of the top-left corner
    const tiles: { x: number; y: number; left: number; top: number }[] = [], n = 2 ** z;
    for (let ty = Math.floor(oy / TILE); ty <= Math.floor((oy + H) / TILE); ty++)
      for (let tx = Math.floor(ox / TILE); tx <= Math.floor((ox + W) / TILE); tx++)
        if (ty >= 0 && ty < n) tiles.push({ x: ((tx % n) + n) % n, y: ty, left: tx * TILE - ox, top: ty * TILE - oy });
    return { z, ox, oy, tiles };
  }, [pins, me]);
  const at = (lat: number, lon: number) => ({ left: `${((mx(lon, g.z) - g.ox) / W) * 100}%`, top: `${((my(lat, g.z) - g.oy) / H) * 100}%` });
  const cur = pins.find((p) => p.key === sel) ?? pins[0];
  return (
    <div className="smap">
      <div className="smap-box">
        {g.tiles.map((k) => <img key={`${k.x}/${k.y}`} src={`https://tile.openstreetmap.org/${g.z}/${k.x}/${k.y}.png`} alt="" draggable={false} referrerPolicy="no-referrer" style={{ left: `${(k.left / W) * 100}%`, top: `${(k.top / H) * 100}%`, width: `${(TILE / W) * 100}%`, height: `${(TILE / H) * 100}%` }} />)}
        {me && <span className="smap-me" style={at(me.lat, me.lon)} role="img" aria-label={t('where.you')} />}
        {pins.map((p) => (
          <button key={p.key} className={`smap-pin${p.key === cur?.key ? ' on' : ''}`} style={at(p.lat, p.lon)} aria-label={`${p.chain}${p.distance_m != null ? `, ${dist(p.distance_m)}` : ''}`} aria-pressed={p.key === cur?.key} onClick={() => { haptic('tap'); setSel(p.key); }}>
            <ChainLogo id={p.chain_id} name={p.chain} size={26} />
          </button>))}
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
