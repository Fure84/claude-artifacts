import test from 'node:test';
import assert from 'node:assert/strict';
import { sharpness, sharpest, blend, keep, photoMaxZoom, nextZoom, photoShrink } from '../frames.js';

const image = (n, f) => {
  const px = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) px.set([f(x, y), f(x, y), f(x, y), 255], (y * n + x) * 4);
  return px;
};

test('skarp kant gir høyere skarphet enn myk kant', () => {
  const hard = image(32, x => x < 16 ? 0 : 255);
  const soft = image(32, x => Math.max(0, Math.min(255, (x - 8) * 16)));
  assert.ok(sharpness(hard, 32) > 5 * sharpness(soft, 32));
});
test('ensfarget bilde har skarphet 0', () => assert.equal(sharpness(image(32, () => 90), 32), 0));

test('sharpest velger de skarpeste, skarpest først, uten å endre lista', () => {
  const all = [{ sharp: 1 }, { sharp: 9 }, { sharp: 4 }, { sharp: 7 }];
  assert.deepEqual(sharpest(all, 3).map(f => f.sharp), [9, 7, 4]);
  assert.equal(all[0].sharp, 1);
});

test('blend er snittet av de tre skarpeste', () => {
  const f = (sharp, a, bird) => ({ sharp, p: Float32Array.of(a, 1 - a), bird });
  const r = blend([f(1, 0, 0), f(5, 0.75, 1), f(6, 0.5, 0.5), f(7, 0.25, 0.75)]);
  assert.deepEqual([...r.p], [0.5, 0.5]);
  assert.equal(r.bird, 0.75);
});
test('blend av ett bilde er bildet selv', () => {
  const r = blend([{ sharp: 0, p: Float32Array.of(0.25, 0.5), bird: 0.75 }]);
  assert.deepEqual([...r.p], [0.25, 0.5]);
  assert.equal(r.bird, 0.75);
});

test('keep beholder høyst seks, og ingen eldre enn tre sekunder', () => {
  const seen = Array.from({ length: 9 }, (_, i) => ({ at: 1000 + i * 100 }));
  assert.deepEqual(keep(seen, 1800).map(f => f.at), [1300, 1400, 1500, 1600, 1700, 1800]);
  assert.deepEqual(keep([{ at: 0 }, { at: 1000 }, { at: 3500 }], 3500).map(f => f.at), [1000, 3500]);
});

test('zoomen kan gå til ringen dekker 64 piksler, men minst 8×', () => {
  assert.equal(3024 / photoMaxZoom(4032, 3024), 64);
  assert.equal(photoMaxZoom(400, 300), 8);
});
test('zoomknappen dobler til grensen og starter på nytt', () => {
  const steps = [1];
  while (steps.length < 7) steps.push(nextZoom(steps.at(-1), 47.25));
  assert.deepEqual(steps, [1, 2, 4, 8, 16, 32, 1]);
  assert.equal(nextZoom(8, 8), 1);
  assert.equal(nextZoom(1.96, 8), 4);
});

test('photoShrink holder bildet innenfor canvas-grensen', () => {
  assert.equal(photoShrink(4032, 3024), 1);
  for (const [w, h] of [[8064, 6048], [5000, 5000], [12000, 1000]]) {
    const k = photoShrink(w, h);
    assert.ok(w * k <= 4096.001 && h * k <= 4096.001 && w * h * k * k <= 16777217);
  }
});
