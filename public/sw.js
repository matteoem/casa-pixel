// Offline support for the installed app.
// - page, manifest and content.enc: network first (updates arrive as soon as she is online),
//   cached copy when offline;
// - hashed build files (assets/*) and quiz images (quiz/img/*): cache first, they never change;
// - the quiz bank (quiz/bank.json) is cached on first use: the quiz then works offline too.
const CACHE = 'casa-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest'])).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const path = new URL(req.url).pathname;
  // hashed build files and quiz images (named by content hash) never change
  const isAsset = path.includes('/assets/') || path.includes('/quiz/img/');
  event.respondWith(isAsset ? cacheFirst(req) : networkFirst(req));
});

async function cacheFirst(req) {
  const cached = await caches.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
  return res;
}

async function networkFirst(req) {
  try {
    const res = await fetch(req);
    if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
    return res;
  } catch {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;
    throw new Error('offline and not cached');
  }
}
