/* Service worker : usage 100 % hors connexion, avec mise à jour fiable.
   Réseau d'abord (4 s max, sans cache HTTP) puis copie locale : une nouvelle version est donc prise
   dès la prochaine ouverture avec internet. Changez le numéro ci-dessous à chaque mise à jour. */
const CACHE = 'suivi-eau-v11';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return;   // ne jamais intercepter Firebase / Google
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(e.request.url, { cache: 'no-store', signal: ctrl.signal });
      clearTimeout(timer);
      if (res && res.ok) cache.put(e.request, res.clone());
      return res;
    } catch (err) {
      const hit = (await cache.match(e.request, { ignoreSearch: true })) || (await cache.match('./index.html'));
      if (hit) return hit;
      throw err;
    }
  })());
});
