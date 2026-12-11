import { useEffect, useState } from 'react';
import { api } from '@shared/api/client';
import { t } from '@shared/i18n';
import { formatCents } from '@shared/utils/format';
import { useProfile } from '@shared/stores';
import { chainsFor } from '@shared/chains';
import { directionsUrl } from './place';
import { friendlyError } from './errors';
import StoreMap, { type Pin } from './StoreMap';
import { ChainLogo, Muted, Row, Segmented, haptic } from './ui';

/* eslint-disable @typescript-eslint/no-explicit-any */
const RADIUS = 5; // only branches within 5 km
const sizeLabel = (q: { amount: number; unit: string }) => (q.amount >= 1000 ? `${Math.round(q.amount / 100) / 10} ${q.unit === 'ml' ? 'L' : 'kg'}`.replace('.', ',') : `${Math.round(q.amount)} ${q.unit}`);
const dist = (m: number) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);

/** Where to buy: the chains that list the product, each with its nearest branches. Chain discovery and branch location are separate on the server.
 *  The position (current, else home) is used once for the search and not stored by the app. */
/** The server answer with every list guaranteed to be a list, so a thin or odd response can never crash the page. */
const norm = (d: any) => ({ ...(d ?? {}), retailers: Array.isArray(d?.retailers) ? d.retailers : [], other_chains: Array.isArray(d?.other_chains) ? d.other_chains : [], far_chains: d?.far_chains ?? 0 });

export default function Where({ barcode, liquid }: { barcode: string; liquid?: boolean }) {
  const home = useProfile((st) => st.place);
  const country = useProfile((st) => st.country);
  const mine = (useProfile((st) => st.chains) ?? []).filter((id) => chainsFor(country).some((c) => c.id === id));
  const [res, setRes] = useState<any | null>(null), [useHere, setUseHere] = useState(false);
  const all = false;
  const [view, setView] = useState<'list' | 'map'>('list'), [ref, setRef] = useState<{ lat: number; lon: number } | null>(null), [more, setMore] = useState(false), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const hasHome = home?.lat != null;
  // The map shows the 5 closest branches overall (any chain that lists the product), not one per chain; the server already sends up to 3 branches per chain.
  const pins: Pin[] = (res?.retailers ?? []).flatMap((x: any) => (x.stores ?? []).filter((st: any) => st?.lat != null && st?.lon != null && st?.distance_m != null).map((st: any, i: number) => ({ key: `${x.chain_id}-${i}`, chain_id: x.chain_id, chain: x.chain, lat: st.lat, lon: st.lon, address: st.address, name: st.name, distance_m: st.distance_m as number }))).sort((a: Pin, b: Pin) => (a.distance_m as number) - (b.distance_m as number)).slice(0, 5);
  const run = async (here: boolean, everyChain: boolean) => {
    setBusy(true); setMsg('');
    // the reference point is always where you are now; your home is only the fallback when the position is refused or unavailable (or when you pick "Domicile")
    const wantLive = here || !hasHome;
    const live = wantLive ? await new Promise<GeolocationPosition | null>((ok) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(ok, () => ok(null), { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }) : ok(null)) : null;
    const p = live ? { lat: live.coords.latitude, lon: live.coords.longitude } : hasHome ? { lat: home!.lat!, lon: home!.lon! } : null;
    setUseHere(!!live); setRef(p);
    if (!p) { setMsg(t('where.denied')); setBusy(false); return; }
    try { setRes(norm(await api.retailers(barcode, p.lat, p.lon, RADIUS, everyChain ? [] : mine))); haptic('success'); } catch (e: any) { haptic('error'); const m = friendlyError(e); setMsg(`${m.title} : ${m.why}`); }
    setBusy(false);
  };
  useEffect(() => { run(true, all); }, [barcode]); // auto-load stores around the current position on mount (home only as a fallback)
  return (
    <div>
      <Row wrap>
        {busy && <span className="mut sm"><span className="mini-ring" />{t('where.loading')}</span>}
        {hasHome && <div className="wfrom"><span className="mut sm">{t('where.refLabel')}</span><Segmented value={useHere ? 'here' : 'home'} onChange={(k) => { if (busy) return; setUseHere(k === 'here'); run(k === 'here', all); }} options={[{ key: 'home', label: t('where.refHome') }, { key: 'here', label: t('where.refHere') }]} /></div>}
        </Row>
      {pins.length > 0 && <div className="wview"><Segmented value={view} onChange={(k) => setView(k as 'list' | 'map')} options={[{ key: 'list', label: t('where.viewList') }, { key: 'map', label: t('where.viewMap') }]} /></div>}
      {view === 'map' && pins.length > 0 && <StoreMap pins={pins} me={ref} />}
      {msg && <p style={{ color: 'var(--warn)' }}>{msg}</p>}
      {res && !res.retailers.length && <Muted>{t('where.noChain', { r: RADIUS })}{res.far_chains > 0 ? ` ${t('where.farChains', { n: res.far_chains })}` : ''}</Muted>}
      {view === 'list' && (more ? res?.retailers : res?.retailers.slice(0, 3))?.map((x: any) => {
        const st = (x.stores ?? [])[0];
        return (
          <div className="wrow" key={x.chain_id}>
            <ChainLogo id={x.chain_id} name={x.chain} size={36} />
            <div className="wmain">
              <b>{x.chain}</b>
              {st ? ((st.address || (st.name && st.name !== x.chain ? st.name : '')) ? <span className="mut sm">{st.address || st.name}</span> : null) : <span className="mut sm">{t('where.farOrUnknown', { r: RADIUS })}</span>}
              {st && <a className="wroute" target="_blank" rel="noreferrer" href={directionsUrl({ lat: st.lat, lon: st.lon, name: st.name, address: st.address })}>{t('where.route')}</a>}
            </div>
            <div className="wside">
              <b>{x.nearest_store ? dist(x.nearest_store.distance_m) : '—'}</b>
              {x.price_per100_cents != null && <span className="mut sm">{formatCents(Math.round(x.price_per100_cents * 10))}{liquid ? '/L' : '/kg'}</span>}
              {x.pack_cents != null && res.size?.amount && <span className="mut sm">{formatCents(x.pack_cents)} · {sizeLabel(res.size)}</span>}
            </div>
          </div>);
      })}
      {view === 'list' && res && res.retailers.length > 3 && <button className="linkbtn wmore" onClick={() => { haptic('tap'); setMore(!more); }}>{more ? t('where.fewer') : t('where.moreChains', { n: res.retailers.length - 3 })}</button>}
      {res && <p className="mut sm wnote">{t('where.stockNote')}</p>}
    </div>
  );
}
