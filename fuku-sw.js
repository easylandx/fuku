/* Fuku service worker: offline shell + share target (Android "Share to Fuku") */
const V = 'fuku-v3';
const SHELL = ['./', 'index.html', 'fuku.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'favicon-32.png', 'favicon-48.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  /* only old app-shell caches are removed; 'fuku-share' (incoming shared items) is kept */
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => /^fuku-v\d+$/.test(k) && k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function handleShare(req) {
  const scope = self.registration.scope;
  try {
    const fd = await req.formData(), c = await caches.open('fuku-share');
    await c.put(new Request(new URL('shared/meta', scope)), new Response(JSON.stringify({
      title: fd.get('title') || '', text: fd.get('text') || '', url: fd.get('url') || ''
    }), { headers: { 'content-type': 'application/json' } }));
    let n = 0;
    for (const f of fd.getAll('files')) {
      if (!(f instanceof File)) continue;
      await c.put(new Request(new URL('shared/f' + (n++), scope)), new Response(f, {
        headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name) }
      }));
    }
  } catch (err) { /* fall through: open the app anyway */ }
  return Response.redirect(new URL('./?shared=1', scope).href, 303);
}

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === 'POST' && u.pathname.endsWith('/share-target')) { e.respondWith(handleShare(r)); return; }
  if (r.method !== 'GET' || u.origin !== location.origin) return; /* worker, fonts and other sites go straight to the network */

  if (r.mode === 'navigate') { /* network first so updates arrive, cache when offline */
    e.respondWith(fetch(r).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put('./', copy)); }
      return res;
    }).catch(() => caches.match('./').then(x => x || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(r).then(hit => {
    const net = fetch(r).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(r, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
