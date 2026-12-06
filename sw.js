/* DM ENTERPRISES — auto-updating service worker
   Strategy: network-first for the app shell, cache only as offline fallback.
   A new deploy is picked up automatically on the next open — no manual cache clear. */

const VERSION = 'dm-ent-v638';
const CACHE = VERSION;

const CORE = [
  './',
  './index.html',
  './manifest.json'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();                       // take over immediately
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(CORE).catch(() => {}))
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      // delete every cache that is not this version
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();           // control open pages right away
    })()
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // let external calls through

  e.respondWith(
    (async () => {
      try {
        // always try the network first → newest file wins
        const fresh = await fetch(req, { cache: 'no-store' });
        if (fresh && fresh.ok) {
          const c = await caches.open(CACHE);
          c.put(req, fresh.clone()).catch(() => {});
          return fresh;
        }
        throw new Error('bad response');
      } catch (err) {
        const hit = await caches.match(req);
        if (hit) return hit;
        if (req.mode === 'navigate') {
          const shell = await caches.match('./index.html');
          if (shell) return shell;
        }
        return new Response('', { status: 504, statusText: 'offline' });
      }
    })()
  );
});

/* the page can ask us to activate a waiting worker immediately */
self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});
