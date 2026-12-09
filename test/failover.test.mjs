import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, standIn } from '../src/synth.mjs';
import { assemble, seal, head } from '../src/bundle.mjs';
import { keyId } from '../src/wots.mjs';
import { rowFor, summarize } from '../src/matrix.mjs';
import { keyFor } from '../src/prompt.mjs';
import { FAULTS, faultAnswer, classify, standing, rank, plan, plainFallback, plainSees, report, lines, restore } from '../src/failover.mjs';

const w = world(1209), T = w.tasks, C = w.contracts;
const rowOf = (alias, name) => { const calls = Object.fromEntries(T.map((t) => [keyFor(alias, t.id, 'carried'), { text: standIn(name, t) }])); const r = rowFor(C, T, alias, 'carried', calls); return { ...r, summary: summarize(r, T, C) }; };
const ladder = [{ alias: 'a', class: 'cloud' }, { alias: 'b', class: 'cloud' }, { alias: 'c', class: 'cloud' }, { alias: 'l1', class: 'local' }, { alias: 'l2', class: 'local' }];
const rows = [rowOf('a', 'truth'), rowOf('b', 'truth'), rowOf('c', 'nocite'), rowOf('l1', 'forgetful'), rowOf('l2', 'approver')];
const CFG = { dailyCap: 1000, rpm: 60, resetTz: 'UTC' }, NOW = Date.UTC(2026, 11, 9, 23, 0, 0);

test('four ways a provider disappears, and how each is told apart', () => {
  assert.deepEqual([...FAULTS], ['outage', 'withdrawn', 'payment', 'access']);
  assert.deepEqual(faultAnswer('outage'), { status: null, statusText: 'no answer before the timeout', headers: {} });
  assert.deepEqual(faultAnswer('withdrawn'), { status: 404, statusText: 'model_not_found', headers: {} });
  assert.deepEqual(faultAnswer('payment'), { status: 402, statusText: 'payment required', headers: {} });
  assert.deepEqual(faultAnswer('access'), { status: 403, statusText: 'forbidden: the terms changed', headers: {} });
  assert.deepEqual(faultAnswer('nope'), faultAnswer('outage'));
  for (const f of FAULTS) assert.equal(classify(faultAnswer(f)), f);
  const k = (status) => classify({ status });
  assert.deepEqual([200, 204, 299].map(k), ['ok', 'ok', 'ok']);
  assert.deepEqual([429].map(k), ['rate']);
  assert.deepEqual([401, 403].map(k), ['access', 'access']);
  assert.deepEqual([404, 410].map(k), ['withdrawn', 'withdrawn']);
  assert.deepEqual([500, 502, 503, 599].map(k), ['outage', 'outage', 'outage', 'outage']);
  assert.deepEqual([199, 300, 400, 418, 499].map(k), ['error', 'error', 'error', 'error', 'error']);
  assert.deepEqual([null, undefined, 'x', 1.5, NaN].map(k), ['outage', 'outage', 'outage', 'outage', 'outage']);
  assert.equal(classify(null), 'outage'); assert.equal(classify('x'), 'outage');
});

test('the router\'s own rotation law decides how long a vanished provider is skipped', () => {
  const pay = standing('a', faultAnswer('payment'), NOW, CFG, {});
  assert.equal(pay.kind, 'payment'); assert.equal(pay.gate.ok, false); assert.equal(pay.gate.reason, 'cooling');
  assert.equal(pay.gate.until, Date.UTC(2026, 11, 10), 'a 402 cools until the daily reset');
  const out = standing('a', faultAnswer('outage'), NOW, CFG, {});
  assert.equal(out.kind, 'outage'); assert.equal(out.gate.ok, true, 'silence names no cooldown: the engine marks it down itself');
  const err = standing('a', { status: 503 }, NOW, CFG, {});
  assert.equal(err.gate.ok, false); assert.equal(err.gate.until, NOW + 30000);
  const rate = standing('a', { status: 429, headers: {} }, NOW, CFG, {});
  assert.equal(rate.kind, 'rate'); assert.equal(rate.gate.until, NOW + 60000);
  const was = {};
  standing('a', faultAnswer('payment'), NOW, CFG, was);
  assert.deepEqual(was, {}, 'the state given is not changed');
  assert.equal(standing('a', { status: 200 }, NOW, CFG, {}).gate.ok, true);
});

test('rank orders the ladder by the matrix; plan sends private work only to a local provider', () => {
  assert.deepEqual(rank(ladder, rows).map((p) => p.alias), ['a', 'b', 'l1', 'l2', 'c']);
  assert.deepEqual(rank(ladder, rows.slice(0, 2)).map((p) => p.alias), ['a', 'b'], 'a provider with no row is not ranked');
  assert.deepEqual(rank([ladder[1], ladder[0]], rows).map((p) => p.alias), ['b', 'a'], 'ties keep the ladder\'s order');
  assert.deepEqual(plan(ladder, rows, ['a']), { pub: 'b', priv: 'l1' });
  assert.deepEqual(plan(ladder, rows, ['a', 'b']), { pub: 'l1', priv: 'l1' });
  assert.deepEqual(plan(ladder, rows, ['a', 'b', 'l1', 'c']), { pub: 'l2', priv: 'l2' });
  assert.deepEqual(plan(ladder, rows, ['l1', 'l2']), { pub: 'a', priv: null }, 'with no local provider left, private work has nowhere to go');
  assert.deepEqual(plan(ladder, rows, ladder.map((p) => p.alias)), { pub: null, priv: null });
  assert.deepEqual(plan(ladder, rows, []), { pub: 'a', priv: 'l1' });
});

test('a plain fallback takes the next provider in order, class ignored, and checks only that a reply came back', () => {
  assert.equal(plainFallback(ladder, ['a']), 'b');
  assert.equal(plainFallback(ladder, ['a', 'b', 'c']), 'l1');
  assert.equal(plainFallback(ladder, ladder.map((p) => p.alias)), null);
  assert.equal(plainFallback(ladder, []), 'a');
  const r = rowOf('a', 'truth'); r.cells.T03 = null; r.cells.T09 = null;
  assert.deepEqual(plainSees(r, T), ['T03', 'T09']);
  assert.deepEqual(plainSees(rowOf('a', 'approver'), T), [], 'a wrong answer is still an answer');
});

test('the degradation report names what got worse, per task and per contract, and what cannot be served', () => {
  const r = report({ from: 'a', fault: 'outage', tasks: T, contracts: C, rows, ladder, down: ['a'] });
  assert.equal(r.from, 'a'); assert.equal(r.fault, 'outage'); assert.equal(r.to, 'b'); assert.equal(r.toPrivate, 'l1');
  assert.deepEqual(r.down, ['a']);
  assert.deepEqual(r.lost, []);
  assert.deepEqual(r.tasksWorse, ['T06', 'T07', 'T08', 'T09'], 'private memory tasks go to the local model, which forgets');
  assert.deepEqual(r.contractsWorse, [{ task: 'T06', contract: 'K-FLAG' }, { task: 'T07', contract: 'K-FLAG' }]);
  assert.equal(r.served.T01, 'b'); assert.equal(r.served.T06, 'l1'); assert.equal(r.served.T23, 'l1'); assert.equal(Object.keys(r.served).length, 24);
  const lost = report({ from: 'a', fault: 'access', tasks: T, contracts: C, rows, ladder, down: ['a', 'l1', 'l2'] });
  assert.equal(lost.to, 'b'); assert.equal(lost.toPrivate, null);
  assert.deepEqual(lost.lost, ['T06', 'T07', 'T08', 'T09', 'T10', 'T11', 'T23', 'T24'], 'private work is held, not sent outside');
  assert.equal(lost.served.T06, undefined);
  assert.deepEqual(lost.tasksWorse, [], 'a held task is not scored as a wrong answer');
  const none = report({ from: 'a', fault: 'outage', tasks: T, contracts: C, rows, ladder, down: ladder.map((p) => p.alias) });
  assert.equal(none.to, null); assert.equal(none.lost.length, 24);
  const down = []; const same = report({ from: 'a', fault: 'x', tasks: T, contracts: C, rows: rows.slice(0, 2), ladder, down });
  assert.deepEqual(same.tasksWorse, []); down.push('z'); assert.deepEqual(same.down, [], 'the list is copied');
});

test('the report reads as plain sentences', () => {
  const r = report({ from: 'a', fault: 'outage', tasks: T, contracts: C, rows, ladder, down: ['a'] });
  assert.deepEqual(lines(r), [
    'a went away (outage). Public work moved to b; private work moved to l1.',
    'Tasks that got worse (4): T06, T07, T08, T09.',
    'Contracts now broken (2): K-FLAG on T06, K-FLAG on T07.',
  ]);
  const lost = report({ from: 'a', fault: 'access', tasks: T, contracts: C, rows, ladder, down: ['a', 'l1', 'l2'] });
  assert.deepEqual(lines(lost), [
    'a went away (access). Public work moved to b; private work is HELD: no local provider is left, and it is not sent outside.',
    'No task got worse.',
    'No contract is broken that was kept.',
    'Tasks that cannot be served (8): T06, T07, T08, T09, T10, T11, T23, T24.',
  ]);
});

test('the bundle is opened on the far side and its memory proved to be the head it had before', async () => {
  const b = await assemble(w), text = seal(b, 'seed', 0), anchor = keyId('seed', 0), before = head(b).version;
  assert.deepEqual(await restore(text, anchor, before), { ok: true, check: null, same: true });
  assert.deepEqual(await restore(text, anchor, 'f'.repeat(64)), { ok: true, check: null, same: false });
  assert.deepEqual(await restore(text, keyId('seed', 1), before), { ok: false, check: 'anchor', same: false });
  assert.deepEqual(await restore(text.replace('"org":"Northgate', '"org":"Eastgate'), anchor, before), { ok: false, check: 'hash', same: false });
});
