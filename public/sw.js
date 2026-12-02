// Optimized PWA Service Worker for Power Hungry Pets
// - Cache-First for immutable /assets/* (card art, MP3 audio, fonts, icons) -> instant repeat loads!
// - Network-First for HTML/CSS/JS so updates arrive immediately
// - Always bypasses /api/* and SSE streams

const CACHE_NAME = 'php-pwa-v2';
const CORE_ASSETS = [
  './',
  './index.html',
  './manual.html',
  './manifest.webmanifest',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/cards/card-back.svg',
  './assets/bg/table-bg.svg'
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

  // Never intercept API, cross-origin, or SSE streams
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    req.headers.get('accept')?.includes('text/event-stream')
  ) {
    return;
  }

  // Cache-First for static media assets (images, audio, fonts)
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(req).then(cached => {
        if (cached) return cached;
        return fetch(req).then(res => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, clone)).catch(() => {});
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-First for HTML/CSS/JS so updates apply cleanly
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
