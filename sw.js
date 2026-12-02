const V = 'mapnote-v12';
const SHELL = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'vendor/leaflet.css', 'vendor/leaflet.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== 'tiles').map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  const keep = (cache) => r => { if (r.ok) { const c = r.clone(); caches.open(cache).then(x => x.put(e.request, c)); } return r; };
  if ((u.hostname === 'tile.openstreetmap.org' || u.hostname === 'server.arcgisonline.com')) {
    e.respondWith(fetch(e.request).then(keep('tiles')).catch(() => caches.match(e.request)));
  } else if (u.origin === location.origin && !u.pathname.startsWith('/__/')) {   // app files: network first, offline fallback
    // cache: 'no-cache' revalidates with the server, so a new deploy shows up on the next open
    e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(keep(V))
      .catch(() => caches.match(e.request, { ignoreSearch: true })));
  }
});
