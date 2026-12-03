const V = 'mapnote-v36';
const SHELL = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'vendor/leaflet.css', 'vendor/leaflet.js'];
// install: fetch the shell straight from the server (bypassing the HTTP cache) so a new version is really new
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== 'tiles').map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  const keep = (cache, req) => r => { if (r.ok) { const c = r.clone(); caches.open(cache).then(x => x.put(req, c)); } return r; };
  if (u.hostname === 'tile.openstreetmap.org' || u.hostname === 'server.arcgisonline.com') {
    e.respondWith(fetch(e.request).then(keep('tiles', e.request)).catch(() => caches.match(e.request)));
  } else if (u.origin === location.origin && !u.pathname.startsWith('/__/')) {
    // App files: answer instantly from the cache (no white screen while the network is slow) and
    // refresh the cache in the background. New versions arrive with a new service worker, which
    // reloads the page once.
    const req = e.request.mode === 'navigate' ? new Request(new URL('./', location).href) : e.request;
    const fresh = fetch(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}).then(keep(V, req));
    e.waitUntil(fresh.catch(() => {}));
    e.respondWith(caches.match(req, {ignoreSearch: true}).then(hit => hit || fresh));
  }
});
