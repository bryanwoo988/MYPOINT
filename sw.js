const V = 'mapnote-v112';
const SHELL = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'vendor/leaflet.css', 'vendor/leaflet.js',
  // sign-in and sync: kept too, so the first launch after an update works offline (your account, shared maps)
  'vendor/firebase-app-compat.js', 'vendor/firebase-auth-compat.js', 'vendor/firebase-firestore-compat.js'];
// install: fetch the shell straight from the server (bypassing the HTTP cache) so a new version is really new
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))));
  self.skipWaiting();
});
// the page asks which version this worker is, to know whether it is already running it
self.addEventListener('message', e => { if (e.data === 'version') e.source?.postMessage({version: V}); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== 'tiles').map(k => caches.delete(k)))));
  self.clients.claim();
});
// offline map tiles: keep the most recent ones only, so the cache can't fill up the phone over time
const TILE_MAX = 3000; let puts = 0;
const trimTiles = () => caches.open('tiles').then(c => c.keys().then(ks => Promise.all(ks.slice(0, Math.max(0, ks.length - TILE_MAX)).map(k => c.delete(k))))).catch(() => {});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  const keep = (cache, req) => r => { if (r.ok) { const c = r.clone(); caches.open(cache).then(x => x.put(req, c)); } return r; };
  if (u.hostname === 'tile.openstreetmap.org' || u.hostname === 'server.arcgisonline.com') {
    // Map tiles: show the saved copy at once (fast start, works offline); fetch a fresh one when it's
    // missing or over two weeks old. Tiles are saved with the time, since maps do change slowly.
    const save = r => { if (r.ok && r.type === 'cors') {
        const h = new Headers(r.headers); h.set('x-saved', Date.now());
        r.clone().blob().then(b => caches.open('tiles').then(c => c.put(e.request, new Response(b, {status: r.status, headers: h})))).catch(() => {});
        if (++puts % 100 === 0) trimTiles(); }
      return r; };
    e.respondWith(caches.open('tiles').then(c => c.match(e.request)).then(hit => {
      if (!hit) return fetch(e.request).then(save);
      if (Date.now() - (+hit.headers.get('x-saved') || 0) > 14 * 864e5) e.waitUntil(fetch(e.request).then(save).catch(() => {}));
      return hit;
    }).catch(() => fetch(e.request)));
  } else if (e.request.mode === 'navigate' && u.origin === location.origin) {
    // Opening the app: the newest page from the server if it answers quickly (so one launch is enough to
    // get a new version), else the saved copy at once: a slow network never keeps you waiting. A new version is then found by
    // the page itself, a moment later.
    const req = new Request(new URL('./', location).href);
    const net = fetch(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}).then(r => r.ok ? keep(V, req)(r) : Promise.reject(r));
    e.waitUntil(net.catch(() => {}));
    const late = new Promise((_, no) => setTimeout(no, 300));
    e.respondWith(Promise.race([net, late]).catch(() => caches.match(req, {ignoreSearch: true}).then(hit => hit || net)));
  } else if (u.origin === location.origin && !u.pathname.startsWith('/__/')) {
    // App files: this version's own copies, fetched new when it was installed. Nothing to ask the server again.
    const req = e.request;
    e.respondWith(caches.open(V).then(c => c.match(req, {ignoreSearch: true})).then(hit => hit || fetch(req.url, {cache: 'no-cache', credentials: 'same-origin'}).then(keep(V, req))));
  }
});

// Phone notifications: shown even when the app is closed; tapping one opens the place (or photo) it is about
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(String(d.title || 'Map Notes'), {body: String(d.body || ''), tag: d.tag || undefined, icon: 'icon-192.png', data: {go: String(d.go || '')}}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const go = /^[\w.~-]{0,400}$/.test(e.notification.data?.go) ? e.notification.data.go : '';
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(async l => {
    const c = l.find(x => x.visibilityState === 'visible') || l[0];
    if (c) { c.postMessage({go}); return c.focus().catch(() => {}); }
    return self.clients.openWindow('./' + (go ? '#go=' + go : ''));
  }));
});
