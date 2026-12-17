import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '@shared/api/client';
import { additiveInfo } from '@shared/additives';
import { t } from '@shared/i18n';
import { formatCents, isLiquid } from '@shared/utils/format';
import { useHistory, useProfile } from '@shared/stores';
import { priceHeadline } from '@shared/verdict';
import PqExplain from '../PqExplain';
import { Bar, Brand, Button, Card, Collapsible, EmptyState, haptic, Muted, Pill, Row, Screen, NavBar, Sheet, Skeleton, Loader, ChainLogo, CountUp } from '../ui';
import { routes, useNav } from '../nav';
import SaveButton from '../SaveButton';
import { toast } from '../toast';
import Where from '../Where';
import { FeedbackModal } from '../Feedback';
import { countScan } from '../account';
import { cachedAlternatives, fetchAlternatives, hasAlternatives } from '../alternatives';
import { PRODUCT_CACHE_MS, prodKey, readCache, writeCache } from '../swr';
import { getStrict } from '@shared/config';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Colour class for a score tone (g excellent, g2 good, y average, w poor, b bad). */
const zc = (x?: string | null) => 'z-' + (x === 'g2' || x === 'y' || x === 'w' || x === 'b' ? x : 'g');
/** The barème: a track split into the rating zones (excellent to bad) with a marker where this product sits, and the thresholds listed under it. */
function ScaleBar({ scale }: { scale: any }) {
  const zones = (scale.zones ?? []) as any[], max = scale.max || zones[zones.length - 1]?.to || 1;
  const pos = Math.max(0, Math.min(1, scale.value / max)) * 100;
  const f = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
  return <div className="scalebar">
    <div className="zbar" aria-hidden>{zones.map((z, i) => <span key={i} className={zc(z.tone)} style={{ flex: Math.max(0.0001, z.to - z.from) }} />)}<i className="zmark" style={{ left: pos + '%' }} /></div>
    <div className="zlist">{zones.map((z, i) => <span key={i}><b className={'zdot ' + zc(z.tone)} />{f(z.from)}–{f(z.to)} {scale.unit}</span>)}</div>
  </div>;
}

const PRICE_WAIT_MS = 12000;   // longest the quality and value scores stay hidden while the price is looked up

/** `barcode` and `onBack` let the scanner show this same page inside its expandable sheet; as a route both come from the URL and history. */
export default function Product({ barcode: barcodeProp, onBack }: { barcode?: string; onBack?: () => void } = {}) {
  const params = useParams<{ barcode: string }>();
  const barcode = barcodeProp ?? params.barcode;
  const { go, back: navBack } = useNav();
  const back = onBack ?? navBack;
  const estimates = useProfile((s) => s.estimates);
  const country = useProfile((s) => s.country);
  const hist = useHistory();
  const [d, setD] = useState<any>(() => (barcode ? readCache(prodKey(barcode, estimates, getStrict()), PRODUCT_CACHE_MS) : null)), [err, setErr] = useState<{ kind: 'notfound' | 'notfood' | 'invalid' | 'server' | 'network' | 'rate' | 'auth'; msg: string } | null>(null), [attempt, setAttempt] = useState(0), [offline, setOffline] = useState(false), [sheet, setSheet] = useState<string | null>(null), [fb, setFb] = useState(false), autoTries = useRef(0);
  useEffect(() => {
    if (!barcode) return;
    setD(readCache(prodKey(barcode, estimates, getStrict()), PRODUCT_CACHE_MS)); setErr(null); setOffline(false);   // the scan peek's answer shows at once while this refetches
    let cancelled = false, retryTimer: ReturnType<typeof setTimeout> | undefined;
    api.getProduct(barcode, estimates).then((x: any) => { setD(x); writeCache(prodKey(barcode, estimates, getStrict()), x); hist.addScan(x.product); api.addScan(barcode).catch(() => undefined); countScan(barcode); })
      .catch((e: any) => { if (!cancelled && autoTries.current < 2 && e?.response?.status !== 400 && !(e?.response && ![404, 502, 503, 504].includes(e.response.status))) { autoTries.current += 1; retryTimer = setTimeout(() => setAttempt((n) => n + 1), 1200); return; } const snap = useHistory.getState().productById(barcode); if (snap && e?.response?.status !== 404) { setD({ product: snap, fit: [], price_context: null }); setOffline(true); } else setErr(e?.response?.status === 404 ? { kind: e.response.data?.detail === 'not_food' ? 'notfood' : 'notfound', msg: '' } : e?.response?.status === 400 ? { kind: 'invalid', msg: '' } : e?.response?.status === 429 ? { kind: 'rate', msg: '' } : e?.response?.status === 401 ? { kind: 'auth', msg: 'HTTP 401' } : e?.response ? { kind: 'server', msg: `HTTP ${e.response.status}${typeof e.response.data?.detail === 'string' ? ' · ' + e.response.data.detail : ''}` } : { kind: 'network', msg: e.message }); });
    return () => { cancelled = true; if (retryTimer) clearTimeout(retryTimer); };
  }, [barcode, estimates, attempt]);
  // Started the moment the barcode is known, in parallel with the product fetch itself (the server loads the product
  // for this search on its own, so there is nothing here to wait for): the same request the alternatives screen will
  // make, so that screen opens with the list ready and the server has already stored the prices it found.
  const [hasAlts, setHasAlts] = useState<boolean | null>(null);   // null = still checking: the button shows at once and is only taken away once the server says there is nothing
  useEffect(() => {
    if (!barcode) return;
    let gone = false; setHasAlts(hasAlternatives(cachedAlternatives(barcode)) ? true : null);
    // The button appears only once there is something to show (at once from a cached answer), never while the search runs:
    // tapping it then could open an empty screen. An empty answer is asked once more (a slow moment is not "none").
    fetchAlternatives(barcode).then((x: any) => (hasAlternatives(x) ? x : fetchAlternatives(barcode))).then((x: any) => { if (!gone) setHasAlts(hasAlternatives(x)); }).catch(() => undefined);
    return () => { gone = true; };
  }, [barcode]);
  useEffect(() => { autoTries.current = 0; }, [barcode]);
  const pageName: string | undefined = d?.product?.name;
  useEffect(() => {   // the browser tab, history and shares carry the product and the brand
    if (!pageName) return;
    const prev = document.title;
    document.title = `${pageName} · mieux.`;
    return () => { document.title = prev; };
  }, [pageName]);
  const [webP, setWebP] = useState<any>(null), [webPriceLoading, setWebPriceLoading] = useState(false);       // hooks stay above every early return
  // The scores wait for the price: they appear together once it is found, once the search ends without one, or after PRICE_WAIT_MS at most.
  // Both markers hold the barcode they belong to, so opening another product starts waiting again in the same render (no flash of the scores).
  const [priceSettledFor, setPriceSettledFor] = useState<string | null>(null), [priceGaveUpFor, setPriceGaveUpFor] = useState<string | null>(null);
  const headKind = d ? priceHeadline(d.price_context).kind : null;
  useEffect(() => {          // no observed price: one search for an approximate price and where it is sold
    let live = true, giveUp: ReturnType<typeof setTimeout> | undefined;
    setWebP(null);
    const shouldLookUp = !!barcode && !!d && headKind === 'none';
    setWebPriceLoading(shouldLookUp);
    if (shouldLookUp) {
      giveUp = setTimeout(() => { if (live) setPriceGaveUpFor(barcode!); }, PRICE_WAIT_MS);
      api.getWebPriceQuick(barcode!).then((w: any) => { if (live && w) setWebP(w); }).finally(() => { if (live) { setWebPriceLoading(false); setPriceSettledFor(barcode!); } });
    }
    return () => { live = false; if (giveUp) clearTimeout(giveUp); };
  }, [barcode, d?.product?.id, headKind]);
  if (err) {
    const title = t(err.kind === 'rate' ? 'product.nf.rateTitle' : err.kind === 'auth' ? 'product.nf.authTitle' : err.kind === 'notfood' ? 'product.nf.foodTitle' : err.kind === 'notfound' ? 'product.nf.title' : err.kind === 'invalid' ? 'product.nf.invalidTitle' : err.kind === 'network' ? 'product.nf.netTitle' : 'product.nf.srvTitle');
    const body = err.kind === 'notfound' ? t('product.nf.notIn')
      : err.kind === 'notfood' ? t('product.nf.food') : err.kind === 'rate' ? t('product.nf.rate') : err.kind === 'auth' ? t('product.nf.auth')
      : err.kind === 'invalid' ? t('product.nf.invalid', { c: barcode ?? '' }) : err.kind === 'network' ? t('net.down') : t('product.nf.srv');
    const icon = err.kind === 'notfound' ? 'search' : err.kind === 'notfood' ? 'basket' : err.kind === 'invalid' ? 'barcode' : err.kind === 'rate' ? 'clock' : 'alert';
    const retry = err.kind === 'server' || err.kind === 'network' || err.kind === 'rate' || err.kind === 'auth';
    return (
      <Screen>
        <NavBar onBack={back} />
        <EmptyState icon={icon} title={title} code={err.kind === 'notfound' ? barcode ?? undefined : undefined} tips={err.kind === 'notfound' ? [t('product.nf.tip1'), t('product.nf.tip2'), t('product.nf.tip3')] : undefined}
          actions={<>
            {retry && <Button primary onPress={() => setAttempt((n) => n + 1)}>{t('common.retry')}</Button>}
            <Button primary={!retry} onPress={() => go(routes.scan)}>{t('product.nf.scanAgain')}</Button>
            {err.kind === 'notfound' && <Button plain onPress={() => setAttempt((n) => n + 1)}>{t('common.retry')}</Button>}
          </>}>
          {body}
        </EmptyState>
        {err.msg && (err.kind === 'server' || err.kind === 'auth') && <p className="mut sm" style={{ opacity: .7, textAlign: 'center' }}>{err.msg}</p>}
      </Screen>
    );
  }
  if (!d) return (
    <Screen>
      <NavBar onBack={back} />
      <div className="skel-prod" aria-hidden><div className="skel skel-img" /><div><Skeleton h={14} w="35%" /><Skeleton h={30} w="90%" /><Skeleton h={30} w="55%" /></div></div>
      <div className="skel-card" aria-hidden><div><Skeleton h={14} w="40%" /><Skeleton h={72} w="70%" /><Skeleton h={14} w="55%" /></div><div><Skeleton h={14} w="40%" /><Skeleton h={72} w="70%" /><Skeleton h={14} w="55%" /></div></div>
      <div className="skel skel-cta" aria-hidden />
      <Loader quiet steps={t('common.stepsProduct').split('|')} onRetry={() => setAttempt((n) => n + 1)} />
    </Screen>
  );

  const p = d.product, pc = d.price_context;
  const head = priceHeadline(pc);
  const pricePending = head.kind === 'none' && priceSettledFor !== barcode && priceGaveUpFor !== barcode;
  const usualOnly = !pc?.value && webP?.value_score == null && !webPriceLoading && !pricePending && !!pc?.typical;   // no price and no score: the tile shows the usual-price range under a "Prix" caption
  const packOf = (perKgCents?: number | null, explicit?: number | null) => (explicit != null && explicit > 0 ? explicit : (perKgCents != null && perKgCents > 0 && p.quantity?.amount ? Math.round(perKgCents * p.quantity.amount / 1000) : null));
  const packTxt = (c: number | null) => (c != null && c > 0 ? <span className="mut"> · {t('score.packPrice', { p: formatCents(c) })}</span> : null);
  const webPerKg = webP?.per100_cents > 0 ? Math.round(webP.per100_cents * 10) : null;
  const webPack = webP?.pack_cents > 0 ? webP.pack_cents : null;
  const info = sheet ? additiveInfo(sheet) : null;
  const sItem = sheet ? ((p.score?.additives?.items ?? []) as any[]).find((x) => x.code === sheet) : null;
  return (
    <Screen>
      <NavBar onBack={back} title={p.name} right={<SaveButton product={head.kind !== 'none' && head.perKgCents ? { ...p, savedPrice: { perKgCents: head.perKgCents, liquid: isLiquid(p), estimate: head.kind === 'estimate' } } : p} />} />
      {offline && <Pill tone="w">{t('history.offline')}</Pill>}
      {p.soldInFrance !== true && <Card><Pill tone="w">{p.soldInFrance === false ? t(country === 'US' ? 'simple.notUs' : 'simple.notFr') : t(country === 'US' ? 'simple.usUnknown' : 'simple.frUnknown')}</Pill></Card>}

      {(() => {
        const rf = (d.fit ?? []).filter((x: any) => x.priority.startsWith('allergen:') || x.priority.startsWith('diet:'));
        if (!rf.length) return null;
        const key = (x: any) => x.priority.split(':')[1];
        const nm = (x: any) => t((x.priority.startsWith('allergen:') ? 'restr.a_' : 'restr.d_') + key(x));
        const has = rf.filter((x: any) => x.priority.startsWith('allergen:') && x.status === 'conflict' && p.allergens.includes(key(x))).map(nm);
        const tr2 = rf.filter((x: any) => x.priority.startsWith('allergen:') && x.status === 'conflict' && !p.allergens.includes(key(x))).map(nm);
        const dietBad = rf.filter((x: any) => x.priority.startsWith('diet:') && x.status === 'conflict').map(nm);
        const unk = rf.filter((x: any) => x.status === 'unknown').map(nm);
        const lines = [has.length ? t('restr.contains', { x: has.join(', ') }) : '', tr2.length ? t('restr.traces', { x: tr2.join(', ') }) : '', ...dietBad.map((x: string) => t('restr.notDiet', { x })), unk.length ? t('restr.unknown', { x: unk.join(', ') }) : ''].filter(Boolean);
        const bad = has.length + tr2.length + dietBad.length > 0;
        return <Card><div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}><span style={{ fontSize: 22, lineHeight: 1.2, color: bad ? 'var(--bad)' : lines.length ? 'var(--warn)' : 'var(--accent)' }}>{bad ? '✗' : lines.length ? '!' : '✓'}</span>
          <div>{lines.length ? lines.map((l) => <p key={l} style={{ margin: '0 0 4px', fontWeight: 600, color: bad ? 'var(--bad)' : 'var(--ink)' }}>{l}</p>) : <p style={{ margin: '0 0 4px', fontWeight: 600 }}>{t('restr.ok')}</p>}<p className="mut sm" style={{ margin: 0 }}>{t('restr.check')}</p></div></div></Card>;
      })()}
      <section className="phead">
        <div className="pid">
          {p.imageUrl && <img src={p.imageUrl} alt="" decoding="async" fetchPriority="high" width={96} height={96} />}
          <div className="pname">
            {p.brand && p.brand.toLowerCase() !== (p.name || '').toLowerCase() && <span className="pbrand">{p.brand}</span>}
            <h1>{p.name}</h1>
            {p.quantityText && <span className="mut sm">{p.quantityText}</span>}
          </div>
        </div>
        {head.kind !== 'none' ? <p className="pprice"><b>{t(isLiquid(p) ? 'simple.perL' : 'simple.perKg', { p: formatCents(head.perKgCents!) })}</b>{packTxt(packOf(head.perKgCents))}{head.kind === 'estimate' && <> <Pill tone="w">{t('est.pill')}</Pill></>}</p> : webPerKg != null ? <p className="pprice"><b>{t(isLiquid(p) ? 'simple.perL' : 'simple.perKg', { p: formatCents(webPerKg) })}</b>{packTxt(packOf(webPerKg, webPack))} <Pill tone="w">{t('score.webPrice')}</Pill>{webP.chains?.length > 0 && <span className="logos" style={{ marginLeft: 8 }}>{webP.chains.slice(0, 5).map((c: string) => <ChainLogo key={c} id={c} size={20} />)}</span>}</p> : <p className="pprice mut">{webPriceLoading ? <><span className="mini-ring" />{t('alt.pricing')}</> : <>{!p.score && t('simple.noPrice')}{webP?.chains?.length > 0 && <span className="logos" style={{ marginLeft: 8 }}>{webP.chains.slice(0, 5).map((c: string) => <ChainLogo key={c} id={c} size={20} />)}</span>}</>}</p>}
        {p.score ? (<>
          <div className="twoscores">
            <div><span className="scorecap">{t('score.quality')}</span><div className={'stile ' + (p.score.tone === 'b' ? 'b' : p.score.tone === 'w' ? 'w' : 'g')}><CountUp plain value={p.score.total} format={(x) => String(Math.round(x))} /><small>{t('score.outOf')}</small></div><b>{t('score.' + p.score.band)}</b><span className="mut sm scoredef">{t('score.defQuality')}</span></div>
            <div title={usualOnly ? undefined : t('score.pqHint')} aria-live="polite" aria-busy={webPriceLoading || pricePending}><span className="scorecap">{usualOnly ? t('score.priceCap') : t('score.value')} <PqExplain usual={usualOnly} /></span>{pc?.value ? <><div className={'stile ' + (pc.value.value_score >= 65 ? 'g' : pc.value.value_score >= 40 ? 'w' : 'b')}><CountUp plain delay={140} value={pc.value.value_score} format={(x) => String(Math.round(x))} /><small>{t('score.outOf')}</small></div><b>{pc.value.value_score >= 65 ? t('score.pqGood') : pc.value.value_score >= 40 ? t('score.pqOk') : t('score.pqLow')}</b>{pc.value.approximate && (pc.value.basis_pack_cents != null ? <div className="mut sm">{t('score.pqApprox', { p: formatCents(pc.value.basis_pack_cents) })}</div> : pc.value.basis_per100_cents != null ? <div className="mut sm">{formatCents(Math.round(pc.value.basis_per100_cents * 10))}/kg</div> : null)}</> : webP?.value_score != null ? <><div className={'stile ' + (webP.value_score >= 65 ? 'g' : webP.value_score >= 40 ? 'w' : 'b')}>{webP.value_score}<small>{t('score.outOf')}</small></div><b>{webP.value_score >= 65 ? t('score.pqGood') : webP.value_score >= 40 ? t('score.pqOk') : t('score.pqLow')}</b>{webPack != null ? <div className="mut sm">{t('score.pqApprox', { p: formatCents(webPack) })}</div> : webPerKg != null ? <div className="mut sm">{formatCents(webPerKg)}/kg</div> : null}</> : (webPriceLoading || pricePending) ? <><div className="scorebig" style={{ color: 'var(--mut)' }}>–</div><b className="mut"><span className="mini-ring" />{t('score.pricingShort')}</b></> : pc?.typical ? <><div className="typhero" aria-label={t('score.pqNone')}>≈ {Math.round(pc.typical.per_kg_cents.low / 100)}–{Math.round(pc.typical.per_kg_cents.high / 100)}<small>€{t(isLiquid(p) ? 'score.perLUnit' : 'score.perKgUnit')}</small></div><small className="typnote">{t('score.priceEstimated')}</small></> : <><div className="scorebig" style={{ color: 'var(--mut)' }}>–</div><b className="mut">{t('score.pqNone')}</b></>}{!usualOnly && <span className="mut sm scoredef">{t('score.defValue')}</span>}</div>
          </div>
          <ul className="fl">
            {(p.score.flags ?? []).slice(0, 3).map((f: any) => <li key={f.key} className={f.level === 'bad' ? 'b' : 'w'}>{t('flag.' + f.key)}</li>)}
            {((p.score.additives?.items ?? []) as any[]).filter((x) => x.level === 'C' || x.level === 'D').slice(0, 3).map((x) => <li key={x.code} className={x.level === 'D' ? 'b' : 'w'} role="button" tabIndex={0} onClick={() => setSheet(x.code)} onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setSheet(x.code); } }} style={{ cursor: 'pointer' }}>{x.code.toUpperCase()}{x.name ? ' · ' + x.name.split(' (')[0] : ''}</li>)}
            {p.score.incomplete && <li className="g">{t('sdim.incomplete')}</li>}
          </ul>
        </>) : <Muted>{t('score.na')}</Muted>}
      </section>
      {hasAlts !== false && <button className="altcta" onClick={() => { haptic('tap'); go(routes.alternatives(p.id)); }}><span><b>{t('simple.findBetter')}</b><small>{t('simple.findBetterSub')}</small></span><i aria-hidden>→</i></button>}

      {p.score && (() => {
        const s = p.score, dims = ((s.dimensions ?? []) as any[]).filter((d) => d.relevant !== false && d.key !== 'micro' && !d.missing && d.score != null);
        const num = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');
        return <Collapsible open={false} title={`${t('sdim.title')} · ${s.total}${t('score.outOf')}`}>
          <p className="mut sm" style={{ margin: '0 0 10px' }}>{t('sdim.profile', { x: t('prof.' + s.profile) })}{s.confidence ? ' · ' + t('sdim.confidence', { x: t('sdim.conf_' + s.confidence.level), p: s.confidence.pct }) : ''}{s.incomplete ? ' · ' + t('sdim.incomplete') : ''}</p>
          {((s.parts ?? []) as any[]).map((x) => <div key={x.key} style={{ margin: '10px 0' }}><Row spread><b>{t('score.part_' + x.key)}</b><Muted>{num(x.got)} / {x.of} {t('score.pts')}</Muted></Row><div className={'cbar ' + zc(x.of && x.got / x.of >= 0.8 ? 'g' : x.of && x.got / x.of >= 0.6 ? 'g2' : x.of && x.got / x.of >= 0.4 ? 'y' : x.of && x.got / x.of >= 0.2 ? 'w' : 'b')}><i style={{ width: Math.max(2, x.of ? 100 * x.got / x.of : 0) + '%' }} /></div></div>)}
          <h4 style={{ margin: '16px 0 4px' }}>{t('sdim.nutritional')}</h4>
          {dims.filter((d) => d.group === 'nutrition').map((d) => <div key={d.key} style={{ margin: '10px 0' }}>
            <Row spread><span>{t('sdim.' + d.key)}{d.scale?.estimated ? ' *' : ''}</span>{d.missing ? <Muted>{t('sdim.missing')}</Muted> : <b className={'ztxt ' + zc(d.scale?.tone ?? d.tone)}>{d.scale ? `${num(d.scale.value)} ${d.scale.unit}` : ''}{d.scale?.tier ? ' · ' + t('tier.' + d.scale.tier) : ''}</b>}</Row>
            {!d.missing && d.scale?.zones?.length ? <ScaleBar scale={d.scale} /> : !d.missing && d.score != null ? <div className={'cbar ' + zc(d.tone)}><i style={{ width: Math.max(2, d.score) + '%' }} /></div> : null}
            {d.key === 'fat' && d.detail?.sat != null && <p className="mut sm" style={{ margin: '2px 0 0' }}>{t('sdim.fatDetail', { s: num(d.detail.sat), f: num(d.detail.total ?? 0) })}</p>}
          </div>)}
          <h4 style={{ margin: '16px 0 4px' }}>{t('sdim.ingredient')}</h4>
          {dims.filter((d) => d.group === 'ingredients').map((d) => <div key={d.key} style={{ margin: '10px 0' }}>
            <Row spread><span>{t('sdim.' + d.key)}</span>{d.score != null ? <b className={'ztxt ' + zc(d.tone)}>{d.score}/100</b> : <Muted>{t('sdim.missing')}</Muted>}</Row>
            {d.score != null && <div className={'cbar ' + zc(d.tone)}><i style={{ width: Math.max(2, d.score) + '%' }} /></div>}
          </div>)}
          <p className="mut sm">{t('score.indicative')}</p>
        </Collapsible>;
      })()}
      {p.nutriments && (() => {
        const n = p.nutriments, liq = isLiquid(p);
        const rows: [string, number | null | undefined, string, boolean?][] = [
          ['energy', n.energyKcal100g, 'kcal'], ['fat', n.fat100g, 'g'], ['sat', n.saturatedFat100g, 'g', true], ['carbs', n.carbohydrates100g, 'g'],
          ['sugars', n.sugars100g, 'g', true], ['fibre', n.fiber100g, 'g'], ['protein', n.protein100g, 'g'], ['salt', n.salt100g, 'g'],
        ];
        return <Collapsible open={false} title={liq ? t('product.nutrition').replace('100g / 100ml', '100ml') : t('product.nutrition')}>
          {rows.map(([k, v, u, sub]) => <Row key={k} spread><span style={{ paddingLeft: sub ? 14 : 0 }} className={sub ? 'mut' : undefined}>{t('product.' + k)}</span><b>{v == null ? '–' : `${Math.round(v * 10) / 10} ${u}`.replace('.', ',')}</b></Row>)}
          <p className="mut sm">{t('product.nutriNote')}</p>
        </Collapsible>;
      })()}
      {p.score && (() => {
        const all = [...(p.score.additives?.items ?? [])] as any[];
        const items = all.filter((x) => x.known || !all.some((o) => o !== x && x.code.startsWith(o.code))).sort((x, y) => y.level.localeCompare(x.level) || x.code.localeCompare(y.code));
        const risky = items.filter((x) => x.level === 'C' || x.level === 'D');
        if (!items.length) return null;
        return <Collapsible open={false} title={`${t('addl.title')} · ${items.length ? t('addl.count', { n: items.length }) + (risky.length ? ' · ' + t('addl.bad', { n: risky.length }) : '') : t('addl.none')}`}>
          {items.length === 0 && <p className="mut">{t('addl.none')}</p>}
          {items.map((a: any) => {
            const hi = a.level === 'C' || a.level === 'D';
            const nm = a.name || additiveInfo(a.code)?.name || '';
            return <div className="risk" key={a.code} role="button" tabIndex={0} onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setSheet(a.code); } }} onClick={() => { haptic('tap'); setSheet(a.code); }} style={{ cursor: 'pointer' }}>
              <div className="addhead"><span className={'dot ' + (a.level === 'D' ? 'b' : a.level === 'C' ? 'w' : 'g')} /><b>{a.code.toUpperCase()}</b><span className="addname">{nm}</span><span className="chev">›</span></div>
              {hi && a.note && <p className="mut sm">{a.note}</p>}
            </div>;
          })}
        </Collapsible>;
      })()}
      <Collapsible open={false} title={t('where.title')}><Where barcode={p.id} liquid={isLiquid(p)} /></Collapsible>
      {p.micronutrients?.length > 0 && <Collapsible title={t('simple.microSec')}>
        {p.micronutrients.map((m: any) => <div key={m.key} style={{ margin: '10px 0' }}><Row spread><span>{t('micro.' + m.key)}</span><Muted>{m.amount} {m.unit} · {m.nrv_pct}%</Muted></Row><Bar value={Math.min(1, m.nrv_pct / 100)} /></div>)}
        <p className="mut sm">{t('micro.note')}</p>
      </Collapsible>}
      <Collapsible title={t('simple.ingSec')}>
        {(() => {
          const raw = String(p.ingredientsText || '').trim();
          const m = raw.match(/\s*(?:traces?(?:\s+[ée]ventuelles?)?|peut\s+contenir|may\s+contain)\b[\s:]*(?:de\s+|d['’]\s*|du\s+|des\s+|of\s+)?/i);
          const ing = (m && m.index != null ? raw.slice(0, m.index) : raw).replace(/[.\s]+$/, ''), traces = m && m.index != null ? raw.slice(m.index + m[0].length).replace(/[.\s]+$/, '') : '';
          const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
          return <div className="ing">
            <h4>{t('ing.list')}</h4>
            <p>{ing ? cap(ing) + '.' : t('product.noIng')}</p>
            {p.allergens.length > 0 && <><h4>{t('ing.allergens')}</h4><p className="ing-al">{p.allergens.map((a: string) => { const k = 'restr.a_' + a.replace(/^en:/, ''), v = t(k); return v === k ? a : v; }).join(', ')}</p></>}
            {p.allergens.length === 0 && <p className="mut sm">{raw ? t('product.allergenNone') : t('product.allergenMissing')}</p>}
            {traces && <><h4>{t('ing.traces')}</h4><p>{cap(traces) + '.'}</p></>}
          </div>;
        })()}
        <a target="_blank" rel="noreferrer" href={`https://world.openfoodfacts.org/product/${p.id}`}>{t('product.correct')}</a>
      </Collapsible>
      <p className="mut sm" style={{ textAlign: 'center', margin: '4px 0 0' }}><a href="#" onClick={(e) => { e.preventDefault(); haptic('tap'); api.flagCategory(p.id).then(() => toast(t('flagcat.thanks'))).catch(() => undefined); }}>{t('flagcat.btn')}</a></p>
      <p className="mut sm" style={{ textAlign: 'center', margin: '4px 0 0' }}><a href="#" onClick={(e) => { e.preventDefault(); setFb(true); }}>{t('fb.product')}</a></p>
      {fb && <FeedbackModal barcode={p.id} kind="price" onClose={() => setFb(false)} />}

      <p className="brandsign"><Brand size={18} /><span>{t('brand.tagline')}</span></p>

      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={sheet ? sheet.toUpperCase() + (info ? ' · ' + info.name : sItem?.name ? ' · ' + sItem.name : '') : ''}>
        {(sItem?.use || sItem?.found) && <>{sItem.use && <><h3 aria-level={2}>{t('add.use')}</h3><p>{sItem.use}</p></>}{sItem.found && <><h3 aria-level={2}>{t('add.found')}</h3><p>{sItem.found}</p></>}</>}
        {info ? <>{!sItem?.use && <><h3 aria-level={2}>{t('add.why')}</h3><p>{info.why}</p></>}<h3 aria-level={2}>{t('add.evidence')}</h3><p>{info.evidence}</p><h3 aria-level={2}>{t('add.regulation')}</h3><p>{info.regulation}</p><h3 aria-level={2}>{t('add.advice')}</h3><p>{info.advice}</p>
          <p className="mut sm">{t('add.source')} : <a target="_blank" rel="noreferrer" href={info.source}>EFSA / UE</a></p></>
          : sItem?.known ? <><p><span className={'pill ' + (sItem.level === 'D' ? 'b' : sItem.level === 'C' ? 'w' : 'g')}>{t('addl.' + sItem.level)}</span></p>{sItem.note && <><h3 aria-level={2}>{t('add.health')}</h3><p>{sItem.note}</p></>}
            <p className="mut sm"><a target="_blank" rel="noreferrer" href="https://food.ec.europa.eu/food-safety/food-improvement-agents/additives/database_en">{t('add.euDb')}</a></p></>
          : <><p className="mut">{t('add.unknown')}</p><a target="_blank" rel="noreferrer" href="https://food.ec.europa.eu/food-safety/food-improvement-agents/additives/database_en">{t('add.euDb')}</a></>}
        <Button onPress={() => setSheet(null)}>{t('common.done')}</Button>
      </Sheet>
    </Screen>
  );
}
