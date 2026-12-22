// Offline support. The build replaces 'dev' with a hash of the shipped files (scripts/stamp-sw.ts),
// so every release installs a fresh cache and drops the old one.
const CACHE = 'torchdeck-dev';
const SLOW_MS = 3000; // how long opening the page waits for the network before using the saved copy
const STATIC = [
  './', './index.html', './manifest.webmanifest', './favicon.svg', './favicon.ico',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png',
  './brand/lockup-stacked-ember.svg', './brand/lockup-stacked-char.svg', './brand/lockup-stacked-white.svg',
];

// The first visit loads before this worker runs, so precache the built JS/CSS that index.html points at.
// 'reload' skips the browser's own cache, which could still hold the previous release.
async function precache() {
  const fresh = url => new Request(url, { cache: 'reload' });
  const cache = await caches.open(CACHE);
  await cache.addAll(STATIC.map(fresh));
  const html = await (await cache.match('./index.html')).text();
  const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(m => m[1]);
  await cache.addAll(assets.map(fresh));
}

self.addEventListener('install', event => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      // Other projects on the same github.io origin share this list: only touch our own.
      .then(keys => Promise.all(keys.filter(k => k.startsWith('torchdeck-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  if (req.mode === 'navigate') {
    // Network first so a new release shows up; the saved page when offline or too slow.
    // The page is only saved by precache(), together with the JS and CSS it needs.
    const stop = new AbortController();
    let answered = false;
    const network = fetch(req, { signal: stop.signal }).then(res => { answered = true; return res; });
    const saved = () => caches.match('./index.html', { ignoreVary: true });
    const slow = new Promise(done => setTimeout(done, SLOW_MS)).then(saved).then(hit => {
      if (!hit) return network;
      // Drop a stalled request, or the browser queues the next visit behind it. Never cut off a page that is arriving.
      if (!answered) stop.abort();
      return hit;
    });
    event.respondWith(Promise.race([network, slow]).catch(saved));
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
