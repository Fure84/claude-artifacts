// Gjør at appen åpner uten nett. Øk tallet når du endrer filene.
const V = 'dyrespor-2';
const FILER = ['./', 'index.html', 'app.js?v=2', 'font.woff2', 'ikon.png', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILER))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(n => Promise.all(n.filter(x => x.startsWith('dyrespor-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const lager = r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(V).then(c => c.put(e.request, k))); } return r; };
  if (u.href.startsWith(self.registration.scope))          // egne filer: nett først
    e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(lager).catch(() => caches.match(e.request, { ignoreSearch: true })));
  else if (u.hostname === 'cdn.jsdelivr.net')              // biblioteket har fast versjon: lager først
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(lager)));
});
