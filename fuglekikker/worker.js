// Kjører fuglemodellen utenfor hovedtråden, slik at kamerabildet ikke hakker.
import * as ort from './vendor/ort.wasm.min.mjs';
import { SPECIES } from './species.js?v=2';
import { blend, keep } from './frames.js?v=2';

const CACHE = 'fuglekikker-modell-1';
const FILES = [
  ['model/wingclip_visual_int8.onnx', 14386564],
  ['model/wingclip_visual_int8.data', 25165824],
  ['model/text_classifier_int8.bin', 8488140],
  ['model/taxa.txt', 438298],
];
const TOTAL = FILES.reduce((s, f) => s + f[1], 0);
const DIM = 768, SIDE = 224;
const MEAN = [0.48145466, 0.4578275, 0.40821073], STD = [0.26862954, 0.26130258, 0.27577711];
// Tilpassede konstanter fra WingDex (temperatur og fugl/ikke-fugl-kalibrering).
const TEMPERATURE = 0.007435;
const PROBE = { bias: 1.7004907607405835, a: 1.248338657716024, b: 2.1821600341974303 };
// Skjønnsmessig: hvor mye tydeligere bildet må være for sjeldne og for ikke-norske arter.
const RARE_PENALTY = 2.5, FOREIGN_PENALTY = 5;

let session, scales, q, nSpecies, norse, prior, foreignNames;
let seen = [], seenView = null; // bilder av samme utsnitt, som svaret regnes ut fra

ort.env.wasm.wasmPaths = new URL('./vendor/', import.meta.url).href;
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

async function load() {
  let done = 0;
  const cache = await caches.open(CACHE).catch(() => null);
  const out = [];
  for (const [path, size] of FILES) {
    const url = new URL(path, import.meta.url).href;
    const hit = cache && await cache.match(url).catch(() => null);
    let buf;
    if (hit) {
      buf = new Uint8Array(await hit.arrayBuffer());
      done += size;
      postMessage({ type: 'progress', done, total: TOTAL });
    }
    if (!buf || buf.length !== size) {
      if (hit) done -= size;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Fikk ikke hentet ${path} (${res.status})`);
      buf = new Uint8Array(size);
      let at = 0;
      const reader = res.body.getReader();
      for (;;) {
        const { done: end, value } = await reader.read();
        if (end) break;
        if (at + value.length > size) throw new Error(`Uventet størrelse på ${path}`);
        buf.set(value, at);
        at += value.length;
        postMessage({ type: 'progress', done: done + at, total: TOTAL });
      }
      if (at !== size) throw new Error(`Nedlastingen av ${path} ble avbrutt`);
      done += size;
      if (cache) await cache.put(url, new Response(buf)).catch(() => {});
    }
    out.push(buf);
  }
  const [graph, data, text, taxa] = out;

  // int8-matrise fulgt av én float32-skala per rad. Siste rad er fugl/ikke-fugl-testen.
  const rows = text.length / (DIM + 4);
  q = new Int8Array(text.buffer, 0, rows * DIM);
  scales = new Float32Array(text.buffer.slice(rows * DIM));
  nSpecies = rows - 1;

  const names = new TextDecoder().decode(taxa).split('\n').map(l => l.split('|'));
  if (names.length !== nSpecies) throw new Error('Artslisten passer ikke til modellen');
  foreignNames = names;
  const bySci = new Map(names.map((n, i) => [n[0], i]));
  prior = new Float32Array(nSpecies).fill(-FOREIGN_PENALTY);
  norse = new Map();
  for (const s of SPECIES) {
    const i = bySci.get(s.sci);
    if (i === undefined) { console.warn('Mangler i modellen:', s.sci); continue; }
    norse.set(i, s);
    prior[i] = s.rare ? -RARE_PENALTY : 0;
  }

  session = await ort.InferenceSession.create(graph, {
    executionProviders: ['wasm'],
    externalData: [{ path: 'wingclip_visual_int8.data', data }],
  });
  postMessage({ type: 'ready', species: norse.size });
}

// Bikubisk nedskalering med strukket kjerne, slik modellen ble trent (PIL).
const cubic = x => {
  x = Math.abs(x);
  if (x < 1) return (1.5 * x - 2.5) * x * x + 1;
  if (x < 2) return ((x - 5) * x + 8) * x * -0.5 + 2;
  return 0;
};
let kernelFor = 0, kernel;
function kernels(n) {
  if (n === kernelFor) return kernel;
  const scale = n / SIDE, fs = Math.max(scale, 1), sup = 2 * fs;
  kernel = Array.from({ length: SIDE }, (_, d) => {
    const c = (d + 0.5) * scale;
    const lo = Math.max(0, Math.floor(c - sup + 0.5)), hi = Math.min(n, Math.ceil(c + sup - 0.5));
    const w = [];
    let sum = 0;
    for (let k = lo; k < hi; k++) { const v = cubic((k + 0.5 - c) / fs); w.push(v); sum += v; }
    return { lo, w: w.map(v => v / sum) };
  });
  kernelFor = n;
  return kernel;
}
function toTensor(px, n) {
  const K = kernels(n);
  const mid = new Float32Array(SIDE * n * 3);
  for (let y = 0; y < n; y++) for (let x = 0; x < SIDE; x++) {
    const { lo, w } = K[x];
    let r = 0, g = 0, b = 0;
    for (let k = 0; k < w.length; k++) {
      const p = (y * n + lo + k) * 4, v = w[k];
      r += v * px[p]; g += v * px[p + 1]; b += v * px[p + 2];
    }
    const o = (y * SIDE + x) * 3;
    mid[o] = r; mid[o + 1] = g; mid[o + 2] = b;
  }
  const out = new Float32Array(3 * SIDE * SIDE);
  for (let y = 0; y < SIDE; y++) {
    const { lo, w } = K[y];
    for (let x = 0; x < SIDE; x++) for (let c = 0; c < 3; c++) {
      let v = 0;
      for (let k = 0; k < w.length; k++) v += w[k] * mid[((lo + k) * SIDE + x) * 3 + c];
      v = Math.min(255, Math.max(0, Math.round(v)));
      out[c * SIDE * SIDE + y * SIDE + x] = (v / 255 - MEAN[c]) / STD[c];
    }
  }
  return out;
}

const sigmoid = x => 1 / (1 + Math.exp(-x));
const logit = p => { p = Math.min(1 - 1e-7, Math.max(1e-7, p)); return Math.log(p / (1 - p)); };
const rowDot = (r, e) => {
  let s = 0;
  for (let i = 0, b = r * DIM; i < DIM; i++) s += q[b + i] * e[i];
  return s * scales[r];
};

async function identify({ view, pixels, n, sharp, live }) {
  const t0 = performance.now();
  const input = new ort.Tensor('float32', toTensor(new Uint8ClampedArray(pixels), n), [1, 3, SIDE, SIDE]);
  const res = await session.run({ [session.inputNames[0]]: input });
  const e = Float32Array.from(res[session.outputNames[0]].data);
  const norm = Math.hypot(...e) || 1;
  for (let i = 0; i < DIM; i++) e[i] /= norm;

  const pBird = sigmoid(PROBE.a * logit(sigmoid(rowDot(nSpecies, e) + PROBE.bias)) + PROBE.b);
  const p = new Float32Array(nSpecies);
  let max = -Infinity;
  for (let s = 0; s < nSpecies; s++) { p[s] = rowDot(s, e) / TEMPERATURE + prior[s]; if (p[s] > max) max = p[s]; }
  let sum = 0;
  for (let s = 0; s < nSpecies; s++) sum += (p[s] = Math.exp(p[s] - max));
  // Prosenten er P(fugl) × P(art | fugl), som snitt over de skarpeste bildene av utsnittet.
  const one = new Float32Array(nSpecies);
  for (let s = 0; s < nSpecies; s++) one[s] = p[s] / sum * pBird;
  if (view !== seenView) { seen = []; seenView = view; }
  const at = performance.now();
  seen.push({ p: one, bird: pBird, sharp, at });
  if (live) seen = keep(seen, at);
  const { p: mean, bird } = blend(seen);

  let foreign = 0, fi = -1;
  const top = [];
  for (let s = 0; s < nSpecies; s++) {
    if (norse.has(s)) top.push([mean[s], s]);
    else { foreign += mean[s]; if (fi < 0 || mean[s] > mean[fi]) fi = s; }
  }
  top.sort((a, b) => b[0] - a[0]);
  postMessage({
    type: 'result', view, live, frames: seen.length, bird, foreign,
    foreignName: foreignNames[fi][1],
    top: top.slice(0, 4).map(([v, s]) => ({ ...norse.get(s), p: v })),
    ms: Math.round(performance.now() - t0),
  });
}

onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') await load();
    else await identify(data);
  } catch (err) {
    postMessage({ type: 'error', during: data.type, message: String(err && err.message || err) });
  }
};
