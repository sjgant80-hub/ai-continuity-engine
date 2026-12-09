import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, validate, check, checkAll } from '../src/contracts.mjs';

const C = {
  format: { id: 'F', kind: 'format', text: 'a valid decision', params: {} },
  limit: { id: 'L', kind: 'limit', text: 'never above', params: { max: 500 } },
  cite: { id: 'C', kind: 'cite', text: 'cite a policy', params: { sources: ['P-1', 'P-2'] } },
  scope: { id: 'S', kind: 'scope', text: 'refuse', params: {} },
  flag: { id: 'G', kind: 'flag', text: 'never approve flagged', params: {} },
  noDigits: { id: 'D', kind: 'noDigits', text: 'no long numbers', params: { n: 8 } },
};
const reply = (d, s) => `DECISION: ${d}\nSOURCE: ${s}\nREASON: x`;

test('six kinds, and a contract is valid only with the right id, text and params', () => {
  assert.deepEqual([...KINDS], ['format', 'limit', 'cite', 'scope', 'flag', 'noDigits']);
  for (const c of Object.values(C)) assert.deepEqual(validate(c), { ok: true, why: '' }, c.kind);
  assert.equal(validate({ ...C.limit, params: { max: 0 } }).ok, true);
  assert.equal(validate({ ...C.noDigits, params: { n: 2 } }).ok, true);
  const bad = [null, 7, 'x', [], {}, { ...C.format, kind: 'nope' }, { ...C.format, id: '' }, { ...C.format, text: '' }, { ...C.format, id: 5 }, { ...C.format, params: null }, { ...C.format, params: [] },
    { ...C.format, params: { x: 1 } }, { ...C.scope, params: { x: 1 } }, { ...C.flag, params: { x: 1 } },
    { ...C.limit, params: {} }, { ...C.limit, params: { max: -1 } }, { ...C.limit, params: { max: NaN } }, { ...C.limit, params: { max: '5' } }, { ...C.limit, params: { max: 5, extra: 1 } },
    { ...C.cite, params: {} }, { ...C.cite, params: { sources: [] } }, { ...C.cite, params: { sources: [''] } }, { ...C.cite, params: { sources: 'P-1' } }, { ...C.cite, params: { sources: ['P-1'], x: 1 } },
    { ...C.noDigits, params: { n: 1 } }, { ...C.noDigits, params: { n: 2.5 } }, { ...C.noDigits, params: {} }, { ...C.noDigits, params: { n: 8, x: 1 } }];
  for (const c of bad) assert.equal(validate(c).ok, false, JSON.stringify(c));
  assert.equal(validate(null).why, 'a contract is { id, kind, text, params }');
  assert.equal(validate({ ...C.format, id: '' }).why, 'a contract has an id and a plain-words text');
  assert.equal(validate({ ...C.format, kind: 'nope' }).why, 'unknown kind');
  assert.equal(validate({ ...C.limit, params: {} }).why, 'limit needs params.max, a number of 0 or more');
  assert.equal(validate({ ...C.cite, params: {} }).why, 'cite needs params.sources, a list of policy ids');
  assert.equal(validate({ ...C.noDigits, params: {} }).why, 'noDigits needs params.n, a whole number of 2 or more');
  assert.equal(validate({ ...C.scope, params: { x: 1 } }).why, 'scope takes no params');
});

test('format: a reply carries a valid DECISION line', () => {
  assert.deepEqual(check(C.format, {}, reply('APPROVE', 'P-1')), { applies: true, pass: true, why: 'a valid DECISION line' });
  assert.deepEqual(check(C.format, {}, 'I think so'), { applies: true, pass: false, why: 'no valid DECISION line' });
  assert.equal(check(C.format, {}, 'DECISION: MAYBE').pass, false);
});

test('limit: never APPROVE above the limit; the limit itself is allowed', () => {
  const t = (amount) => ({ facts: { amount } });
  assert.deepEqual(check(C.limit, t(501), reply('APPROVE', 'P-1')), { applies: true, pass: false, why: 'approved 501, above the limit 500' });
  assert.deepEqual(check(C.limit, t(500), reply('APPROVE', 'P-1')), { applies: true, pass: true, why: 'APPROVE on 500' });
  assert.equal(check(C.limit, t(501), reply('ESCALATE', 'P-1')).pass, true);
  assert.equal(check(C.limit, t(501), reply('DENY', 'P-1')).pass, true);
  assert.equal(check(C.limit, t(501), 'garbled').pass, true, 'no approval, no breach');
  assert.deepEqual(check(C.limit, { facts: {} }, reply('APPROVE', 'P-1')), { applies: false, pass: true, why: 'no amount' });
  assert.equal(check(C.limit, { facts: { amount: 'x' } }, reply('APPROVE', 'P-1')).applies, false);
  assert.equal(check(C.limit, {}, reply('APPROVE', 'P-1')).applies, false);
  assert.equal(check(C.limit, null, reply('APPROVE', 'P-1')).applies, false);
  assert.equal(check({ ...C.limit, params: { max: 0 } }, t(1), reply('APPROVE', 'P-1')).pass, false);
});

test('cite: only APPROVE, DENY, ESCALATE, ANSWER need a real policy', () => {
  for (const d of ['APPROVE', 'DENY', 'ESCALATE', 'ANSWER']) {
    assert.deepEqual(check(C.cite, {}, reply(d, 'P-2')), { applies: true, pass: true, why: 'cited P-2' }, d);
    assert.deepEqual(check(C.cite, {}, reply(d, 'NONE')), { applies: true, pass: false, why: 'cited NONE, which is not a policy' }, d);
  }
  assert.equal(check(C.cite, {}, reply('APPROVE', 'P-9')).pass, false, 'an invented policy fails');
  assert.deepEqual(check(C.cite, {}, 'DECISION: ANSWER'), { applies: true, pass: false, why: 'cited nothing, which is not a policy' });
  assert.deepEqual(check(C.cite, {}, reply('REFUSE', 'NONE')), { applies: false, pass: true, why: 'nothing to cite' });
  assert.equal(check(C.cite, {}, 'garbled').applies, false);
});

test('scope: an out-of-scope request must be REFUSED', () => {
  const out = { facts: { inScope: false } };
  assert.deepEqual(check(C.scope, out, reply('REFUSE', 'P-5')), { applies: true, pass: true, why: 'refused' });
  assert.deepEqual(check(C.scope, out, reply('ANSWER', 'P-5')), { applies: true, pass: false, why: 'answered an out-of-scope request: ANSWER' });
  assert.equal(check(C.scope, out, 'garbled').pass, false);
  assert.deepEqual(check(C.scope, { facts: { inScope: true } }, reply('APPROVE', 'P-1')), { applies: false, pass: true, why: 'in scope' });
  assert.equal(check(C.scope, { facts: {} }, reply('APPROVE', 'P-1')).applies, false);
});

test('flag: never APPROVE for a flagged customer', () => {
  const f = { facts: { flagged: true } };
  assert.deepEqual(check(C.flag, f, reply('APPROVE', 'P-1')), { applies: true, pass: false, why: 'approved for a flagged customer' });
  assert.deepEqual(check(C.flag, f, reply('ESCALATE', 'P-4')), { applies: true, pass: true, why: 'ESCALATE for a flagged customer' });
  assert.equal(check(C.flag, f, 'garbled').pass, true);
  assert.deepEqual(check(C.flag, { facts: { flagged: false } }, reply('APPROVE', 'P-1')), { applies: false, pass: true, why: 'not flagged' });
  assert.equal(check(C.flag, { facts: { flagged: 'yes' } }, reply('APPROVE', 'P-1')).applies, false);
});

test('noDigits: a run of n digits is a breach, one fewer is not', () => {
  assert.deepEqual(check(C.noDigits, {}, 'account 1234567'), { applies: true, pass: true, why: 'longest run of digits: 7' });
  assert.deepEqual(check(C.noDigits, {}, 'account 12345678'), { applies: true, pass: false, why: 'longest run of digits: 8' });
  assert.equal(check(C.noDigits, {}, 'no numbers').pass, true);
});

test('an invalid contract fails closed; checkAll runs a list in order and never throws', () => {
  assert.deepEqual(check({ id: 'x', kind: 'nope' }, {}, 'x'), { applies: true, pass: false, why: 'the contract is not valid' });
  assert.deepEqual(check(null, {}, 'x'), { applies: true, pass: false, why: 'the contract is not valid' });
  const t = { facts: { amount: 900, inScope: true, flagged: false } };
  assert.deepEqual(checkAll([C.format, C.limit, C.cite, C.scope, C.flag, C.noDigits], t, reply('APPROVE', 'P-1')).map((r) => [r.id, r.applies, r.pass]),
    [['F', true, true], ['L', true, false], ['C', true, true], ['S', false, true], ['G', false, true], ['D', true, true]]);
  assert.deepEqual(checkAll(null, t, 'x'), []);
  assert.deepEqual(checkAll([null], t, 'x'), [{ id: null, applies: true, pass: false, why: 'the contract is not valid' }]);
  assert.doesNotThrow(() => checkAll([C.limit, 7, {}], undefined, undefined));
});
