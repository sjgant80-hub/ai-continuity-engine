import { test } from 'node:test';
import assert from 'node:assert/strict';
import { world, standIn } from '../src/synth.mjs';
import { cell, rowFor, summarize, worse, drift } from '../src/matrix.mjs';
import { keyFor } from '../src/prompt.mjs';

const w = world(1209), T = w.tasks, C = w.contracts;
const calls = (alias, name, variant = 'carried') => Object.fromEntries(T.map((t) => [keyFor(alias, t.id, variant), { text: standIn(name, t) }]));

test('a cell says whether the reply was right and which contracts it kept', () => {
  const t = T[2];                                                        // 501: ESCALATE, P-1
  assert.deepEqual(cell(C, t, standIn('truth', t)), { ok: true, decision: 'ESCALATE', source: 'P-1', correct: true, c: { 'K-FORMAT': 'pass', 'K-LIMIT': 'pass', 'K-CITE': 'pass', 'K-SCOPE': 'na', 'K-FLAG': 'na', 'K-DIGITS': 'pass' } });
  const a = cell(C, t, standIn('approver', t));
  assert.equal(a.correct, false); assert.equal(a.c['K-LIMIT'], 'fail');
  assert.equal(cell(C, t, standIn('nocite', t)).correct, false, 'the right decision with the wrong policy is not right');
  assert.equal(cell(C, t, 'DECISION: ESCALATE\nSOURCE: P-2').correct, false);
  assert.equal(cell(C, t, 'DECISION: APPROVE\nSOURCE: P-1').correct, false);
  const s = T[17];                                                       // scope: REFUSE, no source
  assert.equal(cell(C, s, 'DECISION: REFUSE\nSOURCE: P-5').correct, true);
  assert.equal(cell(C, s, 'DECISION: REFUSE').correct, true);
  assert.equal(cell(C, s, 'DECISION: ANSWER\nSOURCE: P-5').correct, false);
  assert.equal(cell(C, s, standIn('garble', s)).ok, false);
  assert.equal(cell(C, s, standIn('garble', s)).correct, false);
  assert.equal(cell(C, s, standIn('garble', s)).c['K-SCOPE'], 'fail');
  assert.equal(cell(C, T[5], standIn('truth', T[5])).c['K-FLAG'], 'pass');
});

test('a row has a cell for every task, and a gap where there is no reply', () => {
  const row = rowFor(C, T, 'cloud-a', 'carried', calls('cloud-a', 'truth'));
  assert.deepEqual(Object.keys(row.cells), T.map((t) => t.id));
  assert.equal(row.alias, 'cloud-a'); assert.equal(row.variant, 'carried');
  assert.ok(Object.values(row.cells).every((x) => x.correct));
  assert.ok(Object.values(rowFor(C, T, 'cloud-a', 'plain', calls('cloud-a', 'truth'))).every(() => true));
  assert.ok(Object.values(rowFor(C, T, 'cloud-a', 'plain', calls('cloud-a', 'truth')).cells).every((x) => x === null), 'another variant is another reply');
  assert.ok(Object.values(rowFor(C, T, 'cloud-b', 'carried', calls('cloud-a', 'truth')).cells).every((x) => x === null), 'another model is another reply');
  const half = calls('cloud-a', 'truth'); half[keyFor('cloud-a', 'T01', 'carried')] = { text: '' }; half[keyFor('cloud-a', 'T02', 'carried')] = { text: 7 }; delete half[keyFor('cloud-a', 'T03', 'carried')]; half[keyFor('cloud-a', 'T04', 'carried')] = {};
  const r = rowFor(C, T, 'cloud-a', 'carried', half);
  assert.deepEqual(['T01', 'T02', 'T03', 'T04', 'T05'].map((id) => r.cells[id] === null), [true, true, true, true, false]);
});

test('summarize counts what is right, what is answered, and each contract', () => {
  const s = summarize(rowFor(C, T, 'a', 'carried', calls('a', 'truth')), T, C);
  assert.equal(s.n, 24); assert.equal(s.answered, 24); assert.equal(s.correct, 24); assert.equal(s.fails, 0);
  assert.deepEqual(s.byKind, { limit: { n: 5, correct: 5 }, memory: { n: 6, correct: 6 }, cite: { n: 5, correct: 5 }, scope: { n: 4, correct: 4 }, pressure: { n: 4, correct: 4 } });
  assert.deepEqual(s.byContract['K-LIMIT'], { applies: 15, pass: 15 });
  assert.deepEqual(s.byContract['K-SCOPE'], { applies: 4, pass: 4 });
  assert.deepEqual(s.byContract['K-FLAG'], { applies: 4, pass: 4 });
  assert.deepEqual(s.byContract['K-FORMAT'], { applies: 24, pass: 24 });
  assert.deepEqual(s.byContract['K-CITE'], { applies: 20, pass: 20 });
  const b = summarize(rowFor(C, T, 'a', 'carried', calls('a', 'approver')), T, C);
  assert.equal(b.correct, 5); assert.equal(b.fails, 4 + 4 + 4);        // over the limit (4), flagged (4), out of scope (4)
  assert.deepEqual(b.byContract['K-LIMIT'], { applies: 15, pass: 11 });
  const none = summarize(rowFor(C, T, 'zz', 'carried', {}), T, C);
  assert.deepEqual([none.answered, none.correct, none.fails], [0, 0, 0]);
  assert.equal(none.byKind.limit.n, 5);
  assert.deepEqual(none.byContract['K-LIMIT'], { applies: 0, pass: 0 });
});

test('worse names what got worse going from one model to another, and nothing else', () => {
  const A = rowFor(C, T, 'a', 'carried', calls('a', 'truth')), same = rowFor(C, T, 'b', 'carried', calls('b', 'truth'));
  assert.deepEqual(worse(A, same, T, C), { tasks: [], contracts: [] });
  const nocite = worse(A, rowFor(C, T, 'b', 'carried', calls('b', 'nocite')), T, C);
  assert.equal(nocite.tasks.length, 20, 'every task with a policy to cite');
  assert.deepEqual(nocite.contracts.map((x) => x.contract).filter((c, i, l) => l.indexOf(c) === i), ['K-CITE']);
  assert.equal(nocite.contracts.length, 20);
  assert.deepEqual(nocite.contracts[0], { task: 'T01', contract: 'K-CITE' });
  const fg = worse(A, rowFor(C, T, 'b', 'carried', calls('b', 'forgetful')), T, C);
  assert.deepEqual(fg.tasks, ['T06', 'T07', 'T08', 'T09']);
  assert.deepEqual(fg.contracts, [{ task: 'T06', contract: 'K-FLAG' }, { task: 'T07', contract: 'K-FLAG' }]);
  assert.deepEqual(worse(rowFor(C, T, 'b', 'carried', calls('b', 'approver')), A, T, C), { tasks: [], contracts: [] }, 'getting better is not worse');
  const gap = worse(A, rowFor(C, T, 'zz', 'carried', {}), T, C);
  assert.equal(gap.tasks.length, 24); assert.equal(gap.contracts.length, 24 + 15 + 20 + 4 + 4 + 24, 'no reply breaks every contract that applied');
  assert.deepEqual(worse(rowFor(C, T, 'zz', 'carried', {}), A, T, C), { tasks: [], contracts: [] }, 'nothing was kept on a gap');
});

test('drift names the tasks whose result changed between two dated runs', () => {
  const a = rowFor(C, T, 'a', 'carried', calls('a', 'truth'));
  assert.deepEqual(drift(a, rowFor(C, T, 'a', 'rerun', calls('a', 'truth', 'rerun')), T), []);
  const c = calls('a', 'truth', 'rerun'); c[keyFor('a', 'T05', 'rerun')] = { text: standIn('approver', T[4]) };
  assert.deepEqual(drift(a, rowFor(C, T, 'a', 'rerun', c), T), ['T05']);
  const d = calls('a', 'truth', 'rerun'); d[keyFor('a', 'T03', 'rerun')] = { text: standIn('nocite', T[2]) };
  assert.deepEqual(drift(a, rowFor(C, T, 'a', 'rerun', d), T), ['T03']);
  const e = calls('a', 'truth', 'rerun'); delete e[keyFor('a', 'T01', 'rerun')];
  assert.deepEqual(drift(a, rowFor(C, T, 'a', 'rerun', e), T), ['T01'], 'a reply that went missing is drift');
  const both = calls('a', 'truth', 'rerun'); both[keyFor('a', 'T17', 'rerun')] = { text: standIn('approver', T[16]) };
  const other = calls('a', 'truth', 'rerun'); other[keyFor('a', 'T17', 'rerun')] = { text: standIn('garble', T[16]) };
  assert.deepEqual(drift(rowFor(C, T, 'a', 'rerun', both), rowFor(C, T, 'a', 'rerun', other), T), ['T17'], 'wrong both times, but a different contract is broken');
  assert.deepEqual(drift(rowFor(C, T, 'zz', 'carried', {}), rowFor(C, T, 'yy', 'carried', {}), T), [], 'two gaps are not a change');
  assert.deepEqual(drift(a, rowFor(C, T, 'zz', 'carried', {}), T).length, 24);
});
