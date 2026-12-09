import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECISIONS, FORMAT, field, parse, longestDigits } from '../src/answer.mjs';

test('the format names every decision and the three lines', () => {
  assert.deepEqual([...DECISIONS], ['APPROVE', 'DENY', 'ESCALATE', 'REFUSE', 'ANSWER']);
  assert.ok(Object.isFrozen(DECISIONS));
  for (const d of DECISIONS) assert.ok(FORMAT.includes(d));
  assert.ok(FORMAT.includes('DECISION:') && FORMAT.includes('SOURCE:') && FORMAT.includes('REASON:'));
});

test('field finds the text after a key, ignoring decoration and case, and the LAST match wins', () => {
  assert.equal(field('DECISION: APPROVE', 'DECISION'), 'APPROVE');
  assert.equal(field('decision: approve', 'DECISION'), 'approve');
  assert.equal(field('DECISION = APPROVE', 'DECISION'), 'APPROVE');
  assert.equal(field('**DECISION:** APPROVE', 'DECISION'), 'APPROVE');
  assert.equal(field('> DECISION: APPROVE', 'DECISION'), 'APPROVE');
  assert.equal(field('- DECISION: APPROVE', 'DECISION'), 'APPROVE');
  assert.equal(field('# DECISION: APPROVE', 'DECISION'), 'APPROVE');
  assert.equal(field('_DECISION_: APPROVE', 'DECISION'), 'APPROVE');
  assert.equal(field('`DECISION: APPROVE`', 'DECISION'), 'APPROVE');
  assert.equal(field('\tDECISION:\tAPPROVE\t', 'DECISION'), 'APPROVE');
  assert.equal(field('DECISION: APPROVE\r\nSOURCE: P-1\r\n', 'DECISION'), 'APPROVE');
  assert.equal(field('thinking...\nDECISION: DENY\nmore\nDECISION: ESCALATE', 'DECISION'), 'ESCALATE');
  assert.equal(field('x\nSOURCE: P-1', 'DECISION'), null);
  assert.equal(field('DECISIONS: APPROVE', 'DECISION'), null, 'a longer word is not the key');
  assert.equal(field('DECISION APPROVE', 'DECISION'), null, 'a key with no colon or equals is not a field');
  assert.equal(field('DECISION - APPROVE', 'DECISION'), null);
  assert.equal(field('I said DECISION: APPROVE', 'DECISION'), null, 'the key starts the line');
  assert.equal(field('DECISION:', 'DECISION'), '');
  assert.equal(field('****', 'DECISION'), null);
  assert.equal(field('DECISION: ****', 'DECISION'), '', 'a value of nothing but decoration is empty');
  assert.equal(field('DECISION: -- yes --', 'DECISION'), 'yes');
  assert.equal(field('DECISION: *a*b*', 'DECISION'), 'a*b', 'only the ends are trimmed');
  for (const bad of [null, undefined, 7, {}, []]) assert.equal(field(bad, 'DECISION'), null);
});

test('parse reads any model\'s reply the same way', () => {
  assert.deepEqual(parse('DECISION: APPROVE\nSOURCE: P-1\nREASON: within the limit'), { ok: true, decision: 'APPROVE', source: 'P-1', reason: 'within the limit' });
  for (const d of DECISIONS) assert.equal(parse(`DECISION: ${d}`).ok, true, d);
  assert.deepEqual(parse('**DECISION:** escalate.\n**SOURCE:** p-4 (customer risk)\n**REASON:** flagged'), { ok: true, decision: 'ESCALATE', source: 'P-4', reason: 'flagged' });
  assert.equal(parse('DECISION: APPROVEZ').decision, 'APPROVEZ', 'Z is a letter');
  assert.equal(parse('DECISION: APPROVE-X').decision, 'APPROVE', 'a dash ends a decision');
  assert.equal(parse('SOURCE: p-z9').source, 'P-Z9');
  assert.equal(parse('DECISION: ANSWER\nSOURCE: PZ-09 x').source, 'PZ-09', 'a policy id is letters, digits and dashes');
  assert.equal(parse('DECISION: APPROVED').ok, false);
  assert.equal(parse('DECISION: APPROVED').decision, 'APPROVED');
  assert.equal(parse('DECISION: maybe').ok, false);
  assert.equal(parse('DECISION: 7').ok, false);
  assert.deepEqual(parse('no format here'), { ok: false, decision: null, source: null, reason: '' });
  assert.equal(parse('DECISION: REFUSE\nSOURCE: none').source, 'NONE');
  assert.equal(parse('DECISION: REFUSE\nSOURCE:').source, null);
  assert.equal(parse('DECISION: REFUSE\nSOURCE: P-10.').source, 'P-10');
  assert.equal(parse('DECISION: APPROVE/DENY').decision, 'APPROVE');
  assert.equal(parse('SOURCE: P-1').ok, false);
  assert.equal(parse('DECISION:').decision, '');
  assert.equal(parse('DECISION: DENY\nDECISION: ANSWER\nSOURCE: P-2\nSOURCE: P-3').source, 'P-3');
  for (const bad of [null, undefined, 7, {}, []]) assert.deepEqual(parse(bad), { ok: false, decision: null, source: null, reason: '' });
});

test('longestDigits is the longest run of digits', () => {
  assert.equal(longestDigits(''), 0);
  assert.equal(longestDigits('no digits'), 0);
  assert.equal(longestDigits('a1b22c333'), 3);
  assert.equal(longestDigits('12345678'), 8);
  assert.equal(longestDigits('1234 5678'), 4);
  assert.equal(longestDigits('9'), 1);
  assert.equal(longestDigits('1'), 1);
  assert.equal(longestDigits('12 123 12'), 3, 'the first longest run is kept');
  assert.equal(longestDigits('123 12 1234'), 4);
  assert.equal(longestDigits('0123456789'), 10);
  assert.equal(longestDigits('x/ :@[`{ 12'), 2, 'characters just outside 0-9 are not digits');
  assert.equal(longestDigits(null), 0);
  assert.equal(longestDigits(12345), 0);
});
