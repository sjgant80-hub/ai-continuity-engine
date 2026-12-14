// offline.mjs: what the page's service worker keeps for a day with no network, as two pure rules.
// The worker (sw.js, built from page/sw.template.js with this file inlined) only wires them to the browser.
export const CACHE = 'ace-offline-1';
// the files the page needs to open and to run its own checks with the network gone
export const CORE = Object.freeze(['./', 'index.html', 'icon.svg', 'manifest.webmanifest', 'data/published.json', 'data/run.json', 'data/rows.json', 'data/bundle.json', 'data/gates.json']);

// keep(method, url, scope): true for a plain GET of something under the worker's own scope, and nothing else
export function keep(method, url, scope) {
  if (method !== 'GET' || typeof url !== 'string' || typeof scope !== 'string' || scope === '') return false;
  return url.startsWith(scope) && !url.includes('/../');
}

// choose(net, cached): the network first, so a reader who is online always gets the current page;
// the saved copy only when the network failed; 'none' when there is neither
export function choose(net, cached) {
  if (net) return 'net';
  return cached ? 'cache' : 'none';
}
