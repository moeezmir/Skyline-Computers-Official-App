importScripts('push-sw.js');

const CACHE_NAME = 'skyline-student-pwa-final-v2';
const STATIC_ASSETS = [
  './',
  './index.html',
  './study.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon-48.png',
  './image.webp',
  './image-112.webp',
  './assets/css/portal.min.css',
  './assets/css/site.min.css'
];

// Pages/paths that must never be stored by the service worker
const NEVER_CACHE = /(\/admin\.html$|\/sw\.js$|\/push-sw\.js$|\/\.well-known\/)/;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      // add one by one so a single missing file no longer blocks the rest
      Promise.all(STATIC_ASSETS.map((a) => cache.add(a).catch(() => {})))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-first for same-origin static files; falls back to cache when offline.
// Cross-origin requests (Supabase API, auth, storage, CDN) are NOT intercepted,
// so student data, sessions and notices are never stored by this worker.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (NEVER_CACHE.test(url.pathname)) return;
  if (req.headers.has('range') || req.headers.has('authorization')) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((hit) => {
          if (hit) return hit;
          if (req.mode === 'navigate') {
            return caches.match('./index.html').then((p) => p || Response.error());
          }
          return Response.error();
        })
      )
  );
});
