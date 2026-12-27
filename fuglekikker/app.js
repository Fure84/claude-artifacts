const $ = id => document.getElementById(id);
const stage = $('stage'), video = $('video'), still = $('still');
const NOT_BIRD = 0.374; // WingDex sin grense for «dette er ikke en fugl»
const MAX_ZOOM = 8;

let mode = 'none';               // 'live' | 'photo'
let ready = false, busy = false, reqId = 0, last = null;
let track = null, hwZoom = 1, zoomCaps = null;
let zoom = 1, center = { x: 0, y: 0 }, hinted = false;
let min = 70;
try { min = Math.min(95, Math.max(10, +localStorage.getItem('fk-min') || 70)); } catch {}

/* ---------- Modellen ---------- */
const worker = new Worker('./worker.js', { type: 'module' });
worker.onmessage = ({ data: m }) => {
  if (m.type === 'progress') {
    const f = m.done / m.total;
    document.querySelector('#bar i').style.transform = `scaleX(${f})`;
    $('loadtext').textContent = f < 1
      ? `Henter fuglemodellen … ${Math.round(m.done / 1e6)} av ${Math.round(m.total / 1e6)} MB`
      : 'Gjør modellen klar …';
    if (!ready) message(f < 1 ? `Henter modellen … ${Math.round(f * 100)} %` : 'Gjør modellen klar …');
  } else if (m.type === 'ready') {
    ready = true;
    $('loadtext').textContent = `Klar. Kjenner ${m.species} norske arter.`;
    message(mode === 'none' ? '' : 'Ser etter fugl …');
    tick();
  } else if (m.type === 'result') {
    busy = false;
    window.__last = m;
    if (m.id === reqId) { last = m; render(); }
    if (mode === 'live') setTimeout(tick, 60);
    else if (m.id !== reqId) tick();
  } else if (m.type === 'error') {
    busy = false;
    const text = m.during === 'load'
      ? 'Fikk ikke lastet fuglemodellen. Sjekk nettet og last siden på nytt.'
      : 'Klarte ikke å lese bildet. Prøv igjen.';
    $('loadtext').textContent = `${text} (${m.message})`;
    message(text, m.message);
  }
};
worker.onerror = e => {
  $('loadtext').textContent = `Nettleseren klarte ikke å starte modellen. (${e.message || 'ukjent feil'})`;
};
worker.postMessage({ type: 'load' });

/* ---------- Visning: kilden plasseres så `center` havner midt i ringen ---------- */
const source = () => mode === 'live' ? video : still;
const size = () => mode === 'live' ? { w: video.videoWidth, h: video.videoHeight } : { w: still.width, h: still.height };
const ringBox = () => {
  const w = stage.clientWidth, h = stage.clientHeight;
  return { w, h, d: Math.min(w * 0.84, h * 0.84, 560) };
};
function scale() {
  const { w, h, d } = ringBox(), s = size();
  if (!s.w) return 1;
  return mode === 'live'
    ? Math.max(w / s.w, h / s.h) * (zoom / hwZoom)
    : d / Math.min(s.w, s.h) * zoom;
}
function layout() {
  const { w, h, d } = ringBox();
  for (const c of ['c0', 'c1', 'c2']) {
    $(c).setAttribute('cx', w / 2); $(c).setAttribute('cy', h / 2); $(c).setAttribute('r', d / 2);
  }
  $('c2').setAttribute('transform', `rotate(-90 ${w / 2} ${h / 2})`);
  const a = min / 100 * 2 * Math.PI - Math.PI / 2;
  const at = r => [w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r];
  const [x1, y1] = at(d / 2 - 9), [x2, y2] = at(d / 2 + 9);
  for (const [k, v] of Object.entries({ x1, y1, x2, y2 })) $('notch').setAttribute(k, v);

  const s = size();
  if (mode === 'none' || !s.w) return;
  const k = scale(), half = d / 2 / k;
  if (mode === 'live') center = { x: s.w / 2, y: s.h / 2 };
  else {
    center.x = Math.min(s.w - half, Math.max(half, center.x));
    center.y = Math.min(s.h - half, Math.max(half, center.y));
  }
  const el = source();
  el.style.width = s.w + 'px'; el.style.height = s.h + 'px';
  el.style.transform = `translate(${w / 2 - center.x * k}px,${h / 2 - center.y * k}px) scale(${k})`;
  $('zoom').textContent = `${zoom.toFixed(zoom % 1 ? 1 : 0).replace('.', ',')}×`;
}
addEventListener('resize', layout);
new ResizeObserver(layout).observe(stage);
video.addEventListener('resize', layout);

/* ---------- Gjenkjenning ---------- */
const crop = document.createElement('canvas');
const cropCtx = crop.getContext('2d', { willReadFrequently: true });
function tick() {
  if (!ready || busy || mode === 'none' || document.hidden) return;
  if (mode === 'live' && (video.readyState < 2 || !video.videoWidth)) return void setTimeout(tick, 150);
  const side = ringBox().d / scale();
  if (!(side > 0)) return void setTimeout(tick, 150);
  const n = Math.round(Math.min(448, Math.max(32, side)));
  crop.width = crop.height = n;
  cropCtx.imageSmoothingQuality = 'high';
  cropCtx.drawImage(source(), center.x - side / 2, center.y - side / 2, side, side, 0, 0, n, n);
  const px = cropCtx.getImageData(0, 0, n, n).data.buffer;
  busy = true;
  worker.postMessage({ type: 'identify', id: ++reqId, pixels: px, n, live: mode === 'live' }, [px]);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
let pending;
function photoChanged() { // vent til fingeren er i ro
  clearTimeout(pending);
  pending = setTimeout(() => { reqId++; tick(); }, 180);
}

/* ---------- Svar ---------- */
const pct = p => p < 0.01 ? '<1 %' : p > 0.99 ? '99 %' : `${Math.round(p * 100)} %`;
const cap = s => s[0].toUpperCase() + s.slice(1);
function message(title, sub = '') {
  $('name').textContent = title; $('name').className = 'quiet';
  $('pct').textContent = ''; $('sub').textContent = sub; $('others').replaceChildren();
  gauge(0, false);
}
function gauge(p, ok) {
  $('c2').setAttribute('stroke-dasharray', `${Math.min(100, p * 100)} 100`);
  $('c2').setAttribute('stroke', ok ? '#e3d64a' : '#a9bac6');
}
function render() {
  if (!last) return;
  const { bird, foreign, foreignName, top } = last, best = top[0];
  if (bird < NOT_BIRD) return message('Ingen fugl i ringen', mode === 'live' ? 'Zoom inn til fuglen fyller ringen.' : 'Dra og zoom til fuglen fyller ringen.');
  if (foreign > best.p) return message('Ligner ingen norsk art', `Kan være ${foreignName} (engelsk navn), ${pct(foreign)}.`);
  const ok = Math.round(best.p * 100) >= min;
  $('name').textContent = ok ? cap(best.no) : `Usikker, kanskje ${best.no}`;
  $('name').className = ok ? '' : 'quiet';
  $('pct').textContent = pct(best.p); $('pct').className = ok ? '' : 'low';
  const i = document.createElement('i'); i.textContent = best.sci;
  const a = document.createElement('a');
  a.textContent = 'Les mer'; a.target = '_blank'; a.rel = 'noopener';
  a.href = 'https://no.wikipedia.org/w/index.php?search=' + encodeURIComponent(best.sci);
  $('sub').replaceChildren(i, best.rare ? ' · sjelden i Norge · ' : ' · ', a);
  $('others').replaceChildren(...top.slice(1, 3).filter(t => t.p >= 0.01).map(t => {
    const li = document.createElement('li'), b = document.createElement('b');
    b.textContent = pct(t.p); li.append(cap(t.no), b); return li;
  }));
  gauge(best.p, ok);
}

/* ---------- Kilder ---------- */
function hint(text) {
  if (hinted) return;
  hinted = true;
  $('hint').firstElementChild.textContent = text; $('hint').hidden = false;
  setTimeout(() => { $('hint').hidden = true; }, 5000);
}
function enter(next) {
  mode = next; zoom = 1; last = null; reqId++;
  worker.postMessage({ type: 'reset' });
  $('start').hidden = true;
  video.hidden = next !== 'live'; still.hidden = next !== 'photo';
  $('shot').textContent = next === 'live' ? 'Frys bildet' : 'Tilbake til kamera';
  if (ready) message(next === 'live' ? 'Ser etter fugl …' : 'Ser på bildet …');
}
function stopCamera() {
  if (video.srcObject) for (const t of video.srcObject.getTracks()) t.stop();
  video.srcObject = null; track = null; zoomCaps = null; hwZoom = 1;
}
async function startCamera() {
  stopCamera();
  try {
    if (!navigator.mediaDevices) throw Object.assign(new Error(), { name: 'NoCamera' });
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
    video.srcObject = stream;
    track = stream.getVideoTracks()[0];
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    zoomCaps = caps.zoom && caps.zoom.max > 1 ? caps.zoom : null;
    enter('live');
    await video.play().catch(() => {});
    layout(); tick();
    hint('Zoom inn til fuglen fyller ringen');
  } catch (e) {
    const why = {
      NotAllowedError: 'Siden har ikke tilgang til kameraet. Gi tilgang i nettleserens innstillinger, eller velg et bilde.',
      NotFoundError: 'Fant ikke noe kamera. Du kan velge et bilde i stedet.',
      NotReadableError: 'Kameraet er i bruk av en annen app. Lukk den og prøv igjen.',
    }[e.name] || 'Fikk ikke startet kameraet. Du kan velge et bilde i stedet.';
    if ($('start').hidden) message('Kameraet startet ikke', why); else { $('loadtext').textContent = why; }
  }
}
function showPhoto(w, h, draw, at) {
  still.width = w; still.height = h;
  draw(still.getContext('2d'));
  enter('photo');
  if (at) { zoom = at.zoom; center = at.center; } else center = { x: w / 2, y: h / 2 };
  layout(); tick();
}
function freeze() {
  const s = size();
  if (!s.w) return;
  // Behold nøyaktig samme utsnitt som i direktebildet.
  const side = ringBox().d / scale(), at = { zoom: Math.max(1, Math.min(s.w, s.h) / side), center: { ...center } };
  showPhoto(s.w, s.h, c => c.drawImage(video, 0, 0, s.w, s.h), at);
  stopCamera();
}
$('go').onclick = startCamera;
$('shot').onclick = () => mode === 'live' ? freeze() : startCamera();
$('file').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    showPhoto(w, h, c => { c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, w, h); });
    stopCamera();
    hint('Dra og zoom til fuglen fyller ringen');
  } catch {
    const text = 'Klarte ikke å åpne bildet. Prøv et JPG- eller PNG-bilde.';
    if ($('start').hidden) message('Kunne ikke åpnes', text); else $('loadtext').textContent = text;
  } finally { URL.revokeObjectURL(url); }
};

/* ---------- Zoom og flytting ---------- */
let zoomBusy = false;
async function applyHwZoom() {
  if (!zoomCaps || zoomBusy) return;
  zoomBusy = true;
  try {
    for (;;) {
      const want = Math.min(zoomCaps.max, Math.max(1, zoomCaps.min, zoom));
      if (!track || Math.abs(want - hwZoom) < 0.05) break;
      await track.applyConstraints({ advanced: [{ zoom: want }] });
      hwZoom = want; layout();
    }
  } catch { zoomCaps = null; hwZoom = 1; layout(); }
  zoomBusy = false;
}
function setZoom(z) {
  zoom = Math.min(MAX_ZOOM, Math.max(1, z));
  layout();
  if (mode === 'live') applyHwZoom(); else photoChanged();
}
$('zoom').onclick = () => setZoom(zoom < 1.95 ? 2 : zoom < 3.95 ? 4 : zoom < 7.95 ? 8 : 1);
const pts = new Map();
const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
stage.addEventListener('pointerdown', e => {
  if (e.target.id === 'zoom') return;
  pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId);
  if (!p) return;
  if (pts.size === 2) {
    const before = spread();
    p.x = e.clientX; p.y = e.clientY;
    if (before > 0) setZoom(zoom * spread() / before);
  } else {
    if (mode === 'photo') {
      const k = scale();
      center.x -= (e.clientX - p.x) / k; center.y -= (e.clientY - p.y) / k;
      layout(); photoChanged();
    }
    p.x = e.clientX; p.y = e.clientY;
  }
});
for (const t of ['pointerup', 'pointercancel']) stage.addEventListener(t, e => pts.delete(e.pointerId));
stage.addEventListener('wheel', e => { e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY / 400)); }, { passive: false });

/* ---------- Minste sikkerhet ---------- */
$('min').value = min; $('minout').textContent = `${min} %`;
$('min').oninput = e => {
  min = +e.target.value;
  $('minout').textContent = `${min} %`;
  try { localStorage.setItem('fk-min', min); } catch {}
  layout(); render();
};
layout();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
