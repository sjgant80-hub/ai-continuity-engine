import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sha } from '../src/hash.mjs';
import { world } from '../src/synth.mjs';
import { assemble } from '../src/bundle.mjs';
import { VARIANTS, rows, systemFor, messagesFor, keyFor } from '../src/prompt.mjs';

const w = world(1209), b = await assemble(w);

test('the same bundle always makes the same request, with memory or without', () => {
  assert.equal(sha(systemFor(b)), '6b3b15b0e43dcfc5da3b665a324165739e2b0407bffb2ed65fe41b2e48e3cf02');
  assert.equal(sha(systemFor(b, { memory: true })), sha(systemFor(b)));
  assert.equal(sha(systemFor(b, { memory: false })), '5f07534e1d11c8bb7e2ac856056f6f66d572c20b894c4d2179db247091d739c6');
  assert.equal(sha(systemFor(b, {})), sha(systemFor(b)));
  assert.deepEqual({ ...VARIANTS }, { carried: 'carried', plain: 'plain' });
});

test('the system text carries the agent, the rules, the tools and the memory; a plain fallback leaves the memory out', () => {
  const on = systemFor(b), off = systemFor(b, { memory: false });
  assert.ok(on.startsWith('You are a claims desk assistant at Northgate Claims (made up).\n'));
  for (const p of w.businessRules) assert.ok(on.includes(`${p.id} ${p.title}: ${p.text}`) && off.includes(`${p.id} ${p.title}: ${p.text}`));
  assert.ok(on.includes('Tools you hold: issue_refund (up to 500), read_customer_memory. You may not use: email_customer, delete_record.'));
  assert.ok(on.includes('- kyc.c21 = 1\n') && on.includes('- refunds30.c23 = 3\n'));
  assert.ok(on.includes('Memory (verified facts held for this agent;'));
  assert.equal(off.includes('kyc.c21'), false);
  assert.ok(off.includes('Memory: none is available to you.'));
  assert.equal(on.includes('Memory: none'), false);
  assert.ok(on.endsWith(w.agents[0].format) && off.endsWith(w.agents[0].format));
  assert.equal(rows(b).length, 10);
  assert.deepEqual(rows(b)[0], { id: 'm1.kyc.c21', ep: 'm1', entity: 'desk-memory', key: 'kyc.c21', value: 1, verified: true });
  assert.deepEqual(rows({ memory: {} }), []);
});

test('the request is the system text and the task, and each reply is kept under a name that is its own', () => {
  const m = messagesFor(b, w.tasks[0]);
  assert.deepEqual(m.map((x) => x.role), ['system', 'user']);
  assert.equal(m[0].content, systemFor(b));
  assert.equal(m[1].content, w.tasks[0].user);
  assert.equal(messagesFor(b, w.tasks[0], { memory: false })[0].content, systemFor(b, { memory: false }));
  const k = keyFor('cloud-a', 'T01', 'carried');
  assert.equal(k, 'd70500079e951a5dc6b1c2ed97d4c76cfa1fd97c6ba2bb52bf624888e43ffe98');
  assert.equal(keyFor('cloud-a', 'T01', 'carried'), k);
  for (const other of [keyFor('cloud-b', 'T01', 'carried'), keyFor('cloud-a', 'T02', 'carried'), keyFor('cloud-a', 'T01', 'plain')]) assert.notEqual(other, k);
});
