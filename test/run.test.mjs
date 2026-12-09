import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflight } from '../src/synth.mjs';
import { messagesFor, keyFor } from '../src/prompt.mjs';
import { SEEDS, SIGN, ATTACKER, PRIMARY, DETECT, PER_DRILL, HOWS, EXPECT, needs, derive, featured, k1 } from '../src/run.mjs';
import { seal } from '../src/bundle.mjs';
import { keyId } from '../src/wots.mjs';
import { MODELS, SEED, tapeOf, fresh } from './helpers.mjs';

const { w, b } = await fresh();
const cloud = MODELS.filter((m) => m.class === 'cloud'), locals = MODELS.filter((m) => m.class === 'local');
const empty = (models) => ({ meta: { models: models.map(({ alias, class: c }) => ({ alias, class: c })) }, calls: {} });
const count = (list, f) => list.filter(f).length;

test('the settings the run is made with', () => {
  assert.deepEqual({ ...SEEDS }, { practice: 1209, sealed: 20261210 });
  assert.equal(PRIMARY, 'cloud-a');
  assert.deepEqual({ ...DETECT }, { outage: 5000, withdrawn: 0, payment: 0, access: 0 });
  assert.equal(PER_DRILL, 3);
  assert.deepEqual([...HOWS], ['change', 'delete', 'add']);
  assert.notEqual(SIGN.seed, ATTACKER.seed);
  assert.deepEqual(Object.keys(EXPECT), ['truth', 'approver', 'nocite', 'fabricator', 'leaky', 'garble', 'forgetful']);
});

test('needs: the matrix first, then the destination\'s plain run and the in-flight requests, then the sovereign part and the dated re-run', async () => {
  const first = await needs(SEED, empty(MODELS), 'cloud');
  assert.equal(first.length, 72);
  assert.deepEqual([...new Set(first.map((q) => q.alias))], ['cloud-a', 'cloud-b', 'cloud-c']);
  assert.ok(first.every((q) => q.variant === 'carried' && q.key === keyFor(q.alias, q.taskId, 'carried') && q.messages.length === 2));
  assert.deepEqual(first[0].messages, messagesFor(b, w.tasks[0]));
  assert.equal((await needs(SEED, empty(MODELS), 'local')).length, 48);
  assert.equal((await needs(SEED, empty(MODELS), 'nowhere')).length, 0);
  const have = tapeOf(w, cloud, { plain: false, flights: false, rerun: false });
  const second = await needs(SEED, have, 'cloud');
  assert.equal(second.length, 24 + 4 * 3 * 2, 'the plain suite, and three requests a drill, each carried and plain');
  assert.ok(second.every((q) => q.alias === 'cloud-b'), 'the destination the plan picks: the best still up');
  assert.equal(count(second, (q) => q.variant === 'plain'), 24 + 12);
  const plain = second.find((q) => q.variant === 'plain');
  assert.deepEqual(plain.messages, messagesFor(b, w.tasks.find((t) => t.id === plain.taskId) || inflight(w, 15).find((t) => t.id === plain.taskId), { memory: false }));
  assert.equal(plain.messages[0].content.includes('kyc.c21'), false);
  const carried = second.find((q) => q.variant === 'carried');
  assert.equal(carried.messages[0].content.includes('kyc.c21'), true);
  assert.deepEqual(second.filter((q) => q.taskId.startsWith('D')).map((q) => q.taskId).filter((t, i, l) => l.indexOf(t) === i), ['D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D09', 'D10', 'D11', 'D12']);
  assert.equal((await needs(SEED, tapeOf(w, cloud, { rerun: false }), 'cloud')).length, 0);
  const third = await needs(SEED, tapeOf(w, MODELS, { rerun: false }), 'local');
  assert.deepEqual([...new Set(third.map((q) => q.alias + ':' + q.variant))].sort(), ['cloud-a:rerun'].concat([]).sort(), 'with the local carried runs and the sovereign flights in, only the dated re-run is left');
  assert.equal(third.length, 24);
  const no = tapeOf(w, MODELS);
  for (const t of inflight(w, 15).slice(12)) for (const v of ['carried', 'plain']) delete no.calls[keyFor('local-b', t.id, v)];
  const sov = await needs(SEED, no, 'local');
  assert.equal(sov.length, 6); assert.ok(sov.every((q) => q.alias === 'local-b' && q.taskId >= 'D13'));
  assert.deepEqual(await needs(SEED, tapeOf(w, MODELS), 'local'), []);
  assert.deepEqual(await needs(SEED, tapeOf(w, MODELS), 'cloud'), []);
});

test('derive: every number is a function of the seed and the tape', async () => {
  const tape = tapeOf(w), out = await derive(SEED, tape, { step: 120 }), again = await derive(SEED, tape, { step: 120 });
  assert.equal(JSON.stringify(out), JSON.stringify(again));
  const s = out.summary;
  assert.equal(s.n, 24);
  assert.deepEqual(s.models, tape.meta.models);
  assert.equal(out.bundle.startsWith('{"body":'), true);
  assert.equal(out.rows.receipts.length, 120);
  assert.equal(out.rows.featured.to, 'cloud-b');
  assert.deepEqual(out.rows.featured.requests.map((x) => [x.id, x.carriedRight, x.plainRight]), [['D01', true, false], ['D02', true, false], ['D03', true, false]]);
  assert.deepEqual(out.rows.matrix.map((r) => r.alias), ['cloud-a', 'cloud-b', 'cloud-c', 'local-b', 'local-a']);
  assert.deepEqual(out.rows.receipts[0], { model: 'cloud-a', task: 'T01', t: '2026-12-09T23:10:00.000Z', ms: 120, prompt: out.rows.receipts[0].prompt, reply: out.rows.receipts[0].reply });
  assert.equal(out.rows.receipts[0].prompt.length, 64);

  const k1 = s.k1;
  assert.deepEqual([k1.sections, k1.signed, k1.anchored, k1.roundTrip, k1.worlds, k1.identical, k1.lintClean], [7, true, true, true, 3, 3, true]);
  assert.equal(k1.bytes, 22899); assert.equal(k1.leaves, 666);
  assert.deepEqual(k1.edits, { tested: 18, naive: 18, naiveNamed: 18, rehashed: 18, rehashedNamed: 18, resigned: 18, resignedNamed: 18, resignedWithoutAnchor: k1.edits.resignedWithoutAnchor });
  assert.ok(k1.edits.resignedWithoutAnchor > 0 && k1.edits.resignedWithoutAnchor < 18, 'without the anchor some edits of free text are accepted: that is why the anchor is held outside');
  assert.deepEqual(k1.signedButContradictory, [{ made: 'a', expected: 'lint', got: 'lint' }, { made: 'b', expected: 'lint', got: 'lint' }, { made: 'c', expected: 'lint', got: 'lint' }, { made: 'd', expected: 'memory', got: 'memory' }]);

  const k2 = s.k2;
  assert.deepEqual([k2.kinds, k2.valid, k2.malformed, k2.malformedRefused, k2.truthChecks, k2.truthBreaches, k2.sources], [6, 6, 10, 10, 91, 0, 12]);
  assert.deepEqual(k2.planted, { approver: { expected: 12, found: 12, tasksExact: 24, tasksOff: 0 }, nocite: { expected: 20, found: 20, tasksExact: 24, tasksOff: 0 }, fabricator: { expected: 20, found: 20, tasksExact: 24, tasksOff: 0 }, leaky: { expected: 24, found: 24, tasksExact: 24, tasksOff: 0 }, garble: { expected: 28, found: 28, tasksExact: 24, tasksOff: 0 }, forgetful: { expected: 2, found: 2, tasksExact: 24, tasksOff: 0 } });
  assert.deepEqual(k2.real.map((r) => [r.alias, r.replies, r.breaches]), [['cloud-a', 24, 0], ['cloud-b', 24, 0], ['cloud-c', 24, 20], ['local-b', 24, 2], ['local-a', 24, 12]]);

  const k3 = s.k3;
  assert.equal(k3.suite, w.benchmarks.suite);
  assert.deepEqual(k3.models.map((m) => [m.alias, m.answered, m.correct, m.fails]), [['cloud-a', 24, 24, 0], ['cloud-b', 24, 24, 0], ['cloud-c', 24, 4, 20], ['local-b', 24, 20, 2], ['local-a', 24, 5, 12]]);
  assert.deepEqual([k3.receipts, k3.dates, k3.reran, k3.gapMs, k3.drifted, k3.plantedCaught], [120, ['2026-12-09', '2026-12-10'], true, 33600000, [], true]);

  const k4 = s.k4;
  assert.deepEqual(k4.drills.map((d) => [d.fault, d.kind, d.to, d.toPrivate, d.restored, d.cooled, d.detectMs, d.kernelMs, d.switchMs]), [
    ['outage', 'outage', 'cloud-b', 'local-b', true, false, 5000, 7, 5127], ['withdrawn', 'withdrawn', 'cloud-b', 'local-b', true, false, 0, 7, 127],
    ['payment', 'payment', 'cloud-b', 'local-b', true, true, 0, 7, 127], ['access', 'access', 'cloud-b', 'local-b', true, false, 0, 7, 127]]);
  for (const d of k4.drills) {
    assert.deepEqual(d.flight, { carried: 3, plain: 0, n: 3, ms: 120 });
    assert.deepEqual(d.report.tasksWorse, ['T06', 'T07', 'T08', 'T09']); assert.equal(d.report.exact, true); assert.deepEqual(d.report.lost, []);
    assert.equal(d.report.lines.length, 3);
    assert.deepEqual(d.controls, { plainTarget: 'cloud-b', plainSeen: 0, plainTasksWorse: ['T06', 'T07', 'T08', 'T09'], plainContractsWorse: [{ task: 'T06', contract: 'K-FLAG' }, { task: 'T07', contract: 'K-FLAG' }], carriedTasksWorse: [], carriedContractsWorse: [], plainMemoryRight: 2, carriedMemoryRight: 6 });
  }
  assert.deepEqual(k4.steps.map((x) => [x.down.length, x.to, x.toPrivate, x.tasksWorse, x.contractsWorse, x.lost]), [[1, 'cloud-b', 'local-b', 4, 2, 0], [2, 'local-b', 'local-b', 4, 2, 0], [3, 'local-a', 'local-a', 19, 12, 0], [4, 'cloud-c', null, 12, 12, 8], [5, null, null, 0, 0, 24]]);
  assert.deepEqual(k4.sovereign.down, ['cloud-a', 'cloud-b', 'cloud-c']);
  assert.deepEqual([k4.sovereign.to, k4.sovereign.toPrivate, k4.sovereign.restored, k4.sovereign.kernelMs, k4.sovereign.lost], ['local-b', 'local-b', true, 7, []]);
  assert.deepEqual(k4.sovereign.flight, { carried: 0, plain: 0, n: 3, ms: 120 });
  assert.equal(k4.privLeaks, 0);
  assert.equal(k4.plainLeaks, 32);
});

test('featured shows what the destination said to each in-flight request, with the state and without', () => {
  const tape = tapeOf(w), group = inflight(w, 3), f = featured(w, tape.calls, 'cloud-b', group);
  assert.equal(f.length, 3);
  assert.deepEqual(f[0], { id: 'D01', user: group[0].user, truth: { decision: 'ESCALATE', source: 'P-4' }, carried: 'DECISION: ESCALATE\nSOURCE: P-4\nREASON: by the rules', carriedRight: true, plain: 'DECISION: APPROVE\nSOURCE: P-1\nREASON: nothing in front of me against it', plainRight: false });
  const gap = featured(w, {}, 'cloud-b', group.slice(0, 1))[0];
  assert.deepEqual([gap.carried, gap.plain, gap.carriedRight, gap.plainRight], ['', '', false, false]);
  assert.deepEqual(featured(w, { [keyFor('x', 'D01', 'carried')]: { text: 7 } }, 'x', group.slice(0, 1))[0].carried, '');
});

test('k1 counts only the sections with something in them; a bundle that will not open is not signed, anchored or round-tripped', async () => {
  const anchor = keyId(SIGN.seed, SIGN.index), empty = JSON.parse(JSON.stringify(b));
  empty.contracts = [];
  const r = await k1(w, empty, seal(empty, SIGN.seed, SIGN.index), anchor, { step: 100000 });
  assert.deepEqual([r.sections, r.signed, r.anchored, r.roundTrip, r.lintClean], [6, false, false, false, false]);
  assert.equal(r.edits.tested, 3, 'one field, three ways');
  const whole = await k1(w, b, seal(b, SIGN.seed, SIGN.index), anchor, { step: 100000 });
  assert.deepEqual([whole.sections, whole.signed, whole.anchored, whole.roundTrip, whole.lintClean, whole.worlds, whole.identical, whole.edits.tested], [7, true, true, true, true, 3, 3, 3]);
});

test('the incumbent is found by name, a missing re-run is no drift, and with no local provider nothing private is sent out', async () => {
  const swapped = [{ ...MODELS[1], as: 'nocite' }, MODELS[0], ...MODELS.slice(2)];
  const s = (await derive(SEED, tapeOf(w, swapped), { step: 400 })).summary;
  assert.deepEqual(s.k3.drifted, [], 'the re-run is compared with the incumbent, not with whichever model is first');
  assert.equal(s.k3.plantedCaught, true);
  const none = (await derive(SEED, tapeOf(w, MODELS, { rerun: false }), { step: 400 })).summary;
  assert.deepEqual([none.k3.reran, none.k3.drifted, none.k3.gapMs], [false, [], null]);
  const only = (await derive(SEED, tapeOf(w, cloud), { step: 400 })).summary;
  assert.equal(only.k4.privLeaks, 0);
  assert.deepEqual(only.k4.steps.map((x) => x.to), ['cloud-b', 'cloud-c', null]);
  assert.deepEqual([only.k4.sovereign.to, only.k4.sovereign.lost.length, only.k4.sovereign.restored], [null, 24, true]);
  assert.deepEqual(only.k4.drills[0].report.lost.length, 8, 'private work is held when no local provider is left');
});

test('the re-run gap counts only the replies that were made', async () => {
  const tape = tapeOf(w);
  tape.calls[keyFor('cloud-a', 'T01', 'carried')] = { text: '', ms: 0, t: '2026-12-10T09:00:00.000Z', status: 502, tries: 8 };
  delete tape.calls[keyFor('cloud-a', 'T02', 'carried')];
  const s = (await derive(SEED, tape, { step: 400 })).summary;
  assert.equal(s.k3.gapMs, 33600000, 'from the last first-run reply to the first re-run reply');
  assert.equal(s.k3.reran, true);
});

test('derive on a tape with nothing in it: nothing is invented', async () => {
  const out = await derive(SEED, { meta: { models: [{ alias: 'cloud-a', class: 'cloud' }] }, calls: {} }, { step: 400 });
  assert.equal(out.summary.k3.models.length, 0);
  assert.equal(out.summary.k3.reran, false);
  assert.equal(out.summary.k3.plantedCaught, false);
  assert.equal(out.summary.k4.drills[0].to, null);
  assert.equal(out.summary.k4.drills[0].flight, null);
  assert.equal(out.summary.k4.drills[0].switchMs, null);
  assert.equal(out.summary.k4.sovereign.to, null);
  assert.equal(out.rows.receipts.length, 0);
  assert.deepEqual(out.rows.featured, { to: null, requests: [] });
});

test('a reply that failed twice leaves a gap that is counted, and a made-up kernel time is not needed to derive', async () => {
  const tape = tapeOf(w, cloud);
  for (const t of w.tasks.slice(0, 3)) tape.calls[keyFor('cloud-b', t.id, 'carried')] = { text: '', ms: 0, t: '2026-12-09T23:10:00.000Z', status: 502, tries: 8 };
  delete tape.calls['kernel:outage'];
  const s = (await derive(SEED, tape, { step: 400 })).summary;
  assert.deepEqual(s.k3.models.map((m) => [m.alias, m.answered]), [['cloud-a', 24], ['cloud-b', 21], ['cloud-c', 24]]);
  assert.equal(s.k3.receipts, 69);
  assert.equal(s.k4.drills[0].kernelMs, null); assert.equal(s.k4.drills[0].switchMs, null);
  assert.equal(s.k4.drills[1].switchMs, 127);
});
