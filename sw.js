// sw.js: the page's service worker. Built by scripts/make-page.mjs from page/sw.template.js with src/offline.mjs inlined.
// The network comes first, so an online reader always gets the current page; the saved copy is for the day with no network.
// src/offline.mjs, inlined byte for byte (export removed)
// offline.mjs: what the page's service worker keeps for a day with no network, as two pure rules.
// The worker (sw.js, built from page/sw.template.js with this file inlined) only wires them to the browser.
const CACHE = 'ace-offline-1';
// the files the page needs to open and to run its own checks with the network gone
const CORE = Object.freeze(['./', 'index.html', 'icon.svg', 'manifest.webmanifest', 'data/published.json', 'data/run.json', 'data/rows.json', 'data/bundle.json', 'data/gates.json']);

// keep(method, url, scope): true for a plain GET of something under the worker's own scope, and nothing else
function keep(method, url, scope) {
  if (method !== 'GET' || typeof url !== 'string' || typeof scope !== 'string' || scope === '') return false;
  return url.startsWith(scope) && !url.includes('/../');
}

// choose(net, cached): the network first, so a reader who is online always gets the current page;
// the saved copy only when the network failed; 'none' when there is neither
function choose(net, cached) {
  if (net) return 'net';
  return cached ? 'cache' : 'none';
}
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (!keep(r.method, r.url, self.registration.scope)) return;
  e.respondWith(fetch(r).then((res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); } return res; }, () => caches.match(r).then((hit) => (choose(false, hit) === 'cache' ? hit : Response.error()))));
});
