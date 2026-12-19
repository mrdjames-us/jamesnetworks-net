// Scope is limited to this app. Online requests always prefer the live version.
const version = 'upscores-v1';
const paths = [
  './',
  './board.css',
  './board.js',
  './barlow.woff2',
  './inter.woff2',
  './felt.webp',
  './rack.svg',
];
const urls = paths.map((p) => new URL(p, self.registration.scope).href);
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(urls)));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  url.search = '';
  if (req.method !== 'GET' || !urls.includes(url.href)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(version);
      try {
        const res = await fetch(req);
        if (res.ok && !new URL(req.url).search) await cache.put(url.href, res.clone()).catch(() => {});
        if (res.status < 500) return res;
      } catch {}
      return (await cache.match(url.href)) || Response.error();
    })(),
  );
});
