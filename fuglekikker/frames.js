// Velger ut og slår sammen flere bilder av samme fugl, siden mobilbilder ofte er uskarpe.
export const BURST = 6;
const BEST = 3, MAX_AGE = 3000;
export const LIVE_MAX_ZOOM = 8;
const MIN_RING = 64;
const MAX_SIDE = 4096, MAX_PIXELS = 4096 * 4096; // canvas-grensen på iOS

// Variansen til Laplace-filteret: høy når bildet har tydelige kanter.
// Kan bare sammenlignes mellom bilder med samme utsnitt og størrelse.
export function sharpness(px, n) {
  const g = new Float32Array(n * n);
  for (let i = 0; i < g.length; i++) g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  let sum = 0, sq = 0;
  for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
    const i = y * n + x, v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - n] - g[i + n];
    sum += v; sq += v * v;
  }
  const count = (n - 2) ** 2;
  return Math.max(0, sq / count - (sum / count) ** 2);
}

export const sharpest = (items, k = BEST) => [...items].sort((a, b) => b.sharp - a.sharp).slice(0, k);

// Snitt av prosentene fra de skarpeste bildene.
export function blend(seen) {
  const best = sharpest(seen);
  const p = new Float32Array(best[0].p.length);
  let bird = 0;
  for (const f of best) {
    for (let i = 0; i < p.length; i++) p[i] += f.p[i] / best.length;
    bird += f.bird / best.length;
  }
  return { p, bird };
}

// Direktebilde: glem gamle bilder, så svaret følger med når kameraet flyttes.
export const keep = (seen, now) => seen.slice(-BURST).filter(f => now - f.at <= MAX_AGE);

export const photoMaxZoom = (w, h) => Math.max(LIVE_MAX_ZOOM, Math.min(w, h) / MIN_RING);
export function nextZoom(zoom, max) {
  const next = 2 ** (Math.floor(Math.log2(zoom * 1.026)) + 1);
  return next <= max ? next : 1;
}
export const photoShrink = (w, h) => Math.min(1, MAX_SIDE / Math.max(w, h), Math.sqrt(MAX_PIXELS / (w * h)));
