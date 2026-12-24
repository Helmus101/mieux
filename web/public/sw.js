// Service worker: the app opens instantly from the cache and updates itself in the background. API calls always go to the network.
// Bump C on every change to this file: the old cache is dropped on activation.
const C = 'mieux-shell-v9';
const IMG = 'mieux-img-v1';   // product photos: kept between visits, never dropped with the shell cache
const IMG_MAX = 300;
const SHELL = ['/favicon.svg', '/icon-180.png', '/icon-192.png', '/logo.svg', '/manifest.webmanifest'];

// Shown only when a page is requested while offline and nothing is cached yet (first visit without network).
const OFFLINE_PAGE = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Mieux — hors ligne</title>
<style>body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:#fff;color:#14201A;font:16px/1.5 -apple-system,system-ui,sans-serif;text-align:center;padding:24px}
b{font-size:28px;letter-spacing:-1px}i{font-style:normal;color:#F26B3A}p{color:#5A6660;max-width:32ch}
button{font:inherit;font-weight:600;padding:14px 22px;border-radius:8px;border:0;background:#1F4D3A;color:#fff;min-height:48px}</style></head>
<body><div><b>mieux<i>.</i></b><p>Pas de connexion pour l'instant. L'application s'ouvrira dès que le réseau revient.</p><button onclick="location.reload()">Réessayer</button></div></body></html>`;

self.addEventListener('install', (e) => {
  e.waitUntil(Promise.allSettled([...SHELL.map((u) => caches.open(C).then((c) => c.add(u))), saveShell()]));  // a missing icon must not block the install
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C && k !== IMG).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// The page asks for the version to show "new version available" at the right time.
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

// Only real files are kept: after a deploy a missing script can come back as the HTML page, and caching that would freeze the app.
const refresh = (req) => fetch(req).then((r) => {
  const html = (r.headers.get('content-type') || '').includes('text/html');
  const isPage = req.mode === 'navigate' || new URL(req.url).pathname === '/app';
  if (r.ok && (isPage || !html)) { const cp = r.clone(); caches.open(C).then((c) => c.put(req, cp)); }
  return r;
});
// The saved shell is only replaced once every script it needs is on the device too. Otherwise the next opening in a shop would start
// from a page whose files still have to be downloaded over a weak signal. Pages nobody opens in the aisle are left out.
const NOT_IN_SHOP = /\/(BlogPost|Blog|Landing|Legal|Method|Usage)-/;
const ASSET_MAX = 160;
async function saveShell(res) {
  const c = await caches.open(C), page = res || await clean(await fetch('/app', { cache: 'no-cache' }));
  if (!page.ok) return;
  const seen = new Set();
  const take = async (text) => {
    const found = [...new Set([...text.matchAll(/(?:\.?\/)?(?:assets\/)?([\w-]+-[\w-]{8}\.(?:js|css))/g)].map((m) => '/assets/' + m[1]))].filter((u) => !seen.has(u) && !NOT_IN_SHOP.test(u));
    found.forEach((u) => seen.add(u));
    await Promise.all(found.map(async (u) => {
      let f = await c.match(u);
      if (!f) {
        f = (await caches.match(u)) || await fetch(u);
        if (!f.ok || (f.headers.get('content-type') || '').includes('text/html')) throw new Error('missing ' + u);
        await c.put(u, f.clone());
      }
      if (u.endsWith('.js')) await take(await f.text());
    }));
  };
  const had = await c.match('/app');
  try { await take(await page.clone().text()); } catch (err) { if (had) return; }   // keep the complete older version; with none saved, an incomplete one is still better than nothing
  await c.put('/app', page);
  const old = (await c.keys()).filter((k) => { const p = new URL(k.url).pathname; return p.startsWith('/assets/') && !seen.has(p); });
  await Promise.all(old.slice(0, Math.max(0, old.length + seen.size - ASSET_MAX)).map((k) => c.delete(k)));
}
// A navigation must never be answered with a redirected response (the browser turns it into a network error): rebuild it clean.
const clean = (r) => (r && r.redirected ? r.blob().then((b) => new Response(b, { status: r.status, statusText: r.statusText, headers: r.headers })) : r);
const offline = () => new Response(OFFLINE_PAGE, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });

// Product photos (Open Food Facts): served from the device when seen before, otherwise fetched once and kept.
const isPhoto = (u) => u.hostname === 'images.openfoodfacts.org' || u.hostname === 'static.openfoodfacts.org';
async function photo(req) {
  const cache = await caches.open(IMG), hit = await cache.match(req.url);
  if (hit) return hit;
  let r;
  try { r = await fetch(new Request(req.url, { mode: 'cors', credentials: 'omit' })); } catch { r = null; }   // a readable response is cheap to store; an opaque one is padded to megabytes of quota
  if (!r || !r.ok) { try { return await fetch(req); } catch { return Response.error(); } }
  cache.put(req.url, r.clone()).then(async () => { const ks = await cache.keys(); if (ks.length > IMG_MAX) await Promise.all(ks.slice(0, ks.length - IMG_MAX).map((k) => cache.delete(k))); }).catch(() => undefined);
  return r;
}

self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method === 'GET' && req.destination === 'image' && isPhoto(u)) { e.respondWith(photo(req)); return; }
  if (req.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/v1')) return;
  if (req.mode === 'navigate') {  // the shell: the fresh copy when it arrives almost at once, else the saved one. In a shop the network is slow and the shopper is waiting: 250 ms is all it gets.
    const net = fetch('/app', { cache: 'no-cache' }).then(clean);
    e.waitUntil(net.then((r) => (r.ok ? saveShell(r.clone()) : undefined)).catch(() => undefined));
    e.respondWith(caches.match('/app').then((m) => {
      const good = (r) => (r && r.type !== 'error' && (r.ok || r.status === 503) ? r : null);
      if (!m) return net.then((r) => good(r) || offline(), offline);
      const keep = clean(m);
      return Promise.race([net.then((r) => good(r) || keep, () => keep), new Promise((ok) => setTimeout(() => ok(keep), 250))]);
    }).catch(offline));
    return;
  }
  if (u.pathname.startsWith('/assets/')) {  // hashed files never change: cache first
    e.respondWith(caches.match(req).then((m) => m || refresh(req)));
    return;
  }
  e.respondWith(caches.match(req).then((m) => { const net = refresh(req).catch(() => m || Response.error()); return m || net; }));
});
