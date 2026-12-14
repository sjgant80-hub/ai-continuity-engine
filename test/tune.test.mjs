import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world, inflight } from '../src/synth.mjs';
import { SEEDS } from '../src/run.mjs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const lines = (p) => read(p).split('\n').filter(Boolean).map((l) => JSON.parse(l));
const meta = JSON.parse(read('data/tune/meta.json'));

test('F4: no training example has a user text equal to a held-out request', () => {
  const w = world(SEEDS.sealed), held = new Set([...w.tasks, ...inflight(w, 15)].map((t) => t.user));
  const train = lines('data/tune/train.jsonl');
  assert.equal(train.length, meta.trainExamples);
  for (const r of train) assert.equal(held.has(r.messages.find((m) => m.role === 'user').content), false, `${r.id} equals a held-out request`);
  assert.equal(meta.heldOutTextsInTraining, 0);
});

test('the training seeds are not the practice seed or the sealed seed, and the examples are the right shape', () => {
  assert.ok(!meta.trainSeeds.includes(SEEDS.sealed) && !meta.trainSeeds.includes(SEEDS.practice));
  for (const r of lines('data/tune/train.jsonl')) { assert.equal(r.messages.length, 2); assert.match(r.target, /^DECISION: (APPROVE|ESCALATE|ANSWER|REFUSE)\nSOURCE: /); }
  const prompts = lines('data/tune/prompts.jsonl');
  assert.equal(prompts.length, meta.prompts);
  assert.equal(new Set(prompts.map((p) => p.key)).size, prompts.length);
});
