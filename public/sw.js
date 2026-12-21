// Offline support. Bump CACHE to drop old caches after a release.
const CACHE = 'torchdeck-v3';
const STATIC = [
  './', './index.html', './manifest.webmanifest', './favicon.svg', './favicon.ico',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png',
  './brand/lockup-stacked-ember.svg', './brand/lockup-stacked-char.svg', './brand/lockup-stacked-white.svg',
];

// The first visit loads before this worker runs, so precache the built JS/CSS that index.html points at.
async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(STATIC);
  const html = await (await cache.match('./index.html')).text();
  const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(m => m[1]);
  await cache.addAll(assets);
}

self.addEventListener('install', event => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  if (req.mode === 'navigate') {
    // Network first so a new release shows up; the cached page when offline.
    event.respondWith(
      fetch(req)
        .then(res => {
          // Only a real page becomes the offline copy, never a 404 or server error.
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html', { ignoreVary: true })),
    );
    return;
  }

  // Cache first for assets; anything new is added on first fetch.
  // ignoreVary: precached copies were fetched without the Origin header the page's crossorigin script sends.
  event.respondWith(
    caches.match(req, { ignoreVary: true }).then(hit => hit ?? fetch(req).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    })),
  );
});
