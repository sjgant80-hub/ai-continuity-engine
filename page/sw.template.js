// sw.js: the page's service worker. Built by scripts/make-page.mjs from page/sw.template.js with src/offline.mjs inlined.
// The network comes first, so an online reader always gets the current page; the saved copy is for the day with no network.
/*KERNEL*/
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (!keep(r.method, r.url, self.registration.scope)) return;
  e.respondWith(fetch(r).then((res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); } return res; }, () => caches.match(r).then((hit) => (choose(false, hit) === 'cache' ? hit : Response.error()))));
});
