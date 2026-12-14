import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(root + p, 'utf8');

test('the follow-up, made again from the committed replies with the sealed code, is the committed one', () => {
  const r = spawnSync(process.execPath, ['scripts/followup.mjs', '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('the follow-up reports every bar as it came out, and the sealed run is untouched', () => {
  const f = JSON.parse(read('data/followup/followup.json')), sealed = JSON.parse(read('data/run.json'));
  assert.equal(f.sealedRunSha.length, 64);
  assert.equal(f.untuned.tasksWorse, sealed.summary.k4.sovereign.tasksWorse.length);
  for (const id of ['F1', 'F2', 'F3']) assert.equal(typeof f.bars[id].pass, 'boolean');
  const L = f.sizes.large;
  assert.equal(f.bars.F1.pass, L.sovereign.tasksWorse.length < f.untuned.tasksWorse);
  assert.equal(f.bars.F2.pass, L.sovereign.contractsWorse.length < f.untuned.contractsWorse);
  assert.equal(f.bars.F3.pass, L.sovereign.inflight.carried >= 2);
  assert.equal(L.replies, 78);
});
