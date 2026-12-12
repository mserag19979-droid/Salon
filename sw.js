/* Salon app - service worker. Bump CACHE when the app file changes. */
const CACHE = 'salon-v16c-1';
const SHELL = ['./index.html', './manifest.json'];
const NET_TIMEOUT = 3500;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function offlinePage() {
  return new Response(
    '<!doctype html><meta charset="utf-8"><title>offline</title>' +
    '<body style="font-family:system-ui;padding:40px;text-align:center;direction:rtl">' +
    '<h2>لا يوجد اتصال بالإنترنت</h2><p>افتح البرنامج مرة واحدة وأنت متصل.</p></body>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const net = await Promise.race([
          fetch(req, { cache: 'no-store' }),
          new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), NET_TIMEOUT))
        ]);
        if (net && net.status === 200) cache.put('./index.html', net.clone());
        return net;
      } catch (err) {
        const hit = await cache.match('./index.html', { ignoreSearch: true });
        return hit || offlinePage();
      }
    })());
    return;
  }

  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => {
      if (r && r.status === 200) {
        const cp = r.clone();
        caches.open(CACHE).then(c => c.put(req, cp));
      }
      return r;
    }))
  );
});
