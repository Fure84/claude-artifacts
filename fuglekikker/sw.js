// Gjør at siden virker uten nett. Nettleserens eget lager spørres aldri uten å sjekke mot serveren,
// ellers kan gamle og nye skript blandes. Modellfilene lagres av worker.js i en egen cache.
const SHELL = 'fuglekikker-skall-2';
const FILES = ['./', 'app.js', 'worker.js', 'frames.js', 'species.js',
  'vendor/ort.wasm.min.mjs', 'vendor/ort-wasm-simd-threaded.mjs', 'vendor/ort-wasm-simd-threaded.wasm'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('fuglekikker-skall-') && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/model/')) return; // worker.js styrer disse selv
  if (url.pathname.includes('/vendor/')) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
    return;
  }
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(SHELL).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => await caches.match(e.request) || caches.match(e.request, { ignoreSearch: true })));
});
