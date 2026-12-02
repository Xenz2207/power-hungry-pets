// Lightweight PWA Service Worker for Power Hungry Pets
// Caches core static shell & app icons for installability (PWA / iPhone / Android APK TWA)
// Always bypasses /api/* and real-time SSE streams!

const CACHE_NAME = 'php-pwa-v1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manual.html',
  './manifest.webmanifest',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Never intercept API or SSE streams
  if (url.pathname.startsWith('/api/') || req.headers.get('accept')?.includes('text/event-stream')) {
    return;
  }
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok && url.origin === self.location.origin) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
