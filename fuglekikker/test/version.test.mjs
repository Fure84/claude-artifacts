import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
// Uten samme ?v= overalt kan mobilen blande ny app.js med gammel worker.js, og da kommer det aldri noe svar.
test('alle egne skript lastes med samme versjonsnummer', () => {
  const refs = [
    ...read('index.html').matchAll(/<script[^>]*src="(app\.js[^"]*)"/g),
    ...read('app.js').matchAll(/'\.\/((?:frames|worker)\.js[^']*)'/g),
    ...read('worker.js').matchAll(/'\.\/((?:frames|species)\.js[^']*)'/g),
  ].map(m => m[1]);
  assert.equal(refs.length, 5);
  const versions = refs.map(r => r.match(/\?v=(\d+)$/)?.[1]);
  assert.ok(versions[0] && versions.every(v => v === versions[0]), refs.join(', '));
});
