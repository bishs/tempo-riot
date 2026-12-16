// sw.js — TEMPO RIOT service worker (template; tools/build-pwa.mjs fills in VERSION and ASSETS).
// Strategy: the whole game is one HTML file, so precache it and serve it cache-first.
// A new deploy changes VERSION, the new worker installs in the background and takes over;
// the next launch gets the new game. Google Fonts are cached on first use (stale-while-revalidate),
// and the game has fallback fonts, so offline play works even before they are cached.
const VERSION = '753fd9e0f567';
const CORE = 'tr-core-' + VERSION;
const FONTS = 'tr-fonts';
const ASSETS = ["./","index.html","manifest.webmanifest","icons/icon-192.png","icons/icon-512.png","icons/icon-180.png","icons/icon.svg"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CORE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tr-core-') && k !== CORE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // Page loads (any path in scope) get the cached game page.
    const key = req.mode === 'navigate' ? './' : req;
    e.respondWith(
      caches.open(CORE).then((c) => c.match(key, { ignoreSearch: true }).then((hit) => hit || fetch(req)))
    );
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(FONTS).then((c) => c.match(req).then((hit) => {
        const net = fetch(req).then((res) => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      }))
    );
  }
});
