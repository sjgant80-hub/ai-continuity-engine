import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leaves, edit } from '../src/edit.mjs';

const doc = { a: 'x', n: 1, ok: true, z: null, list: [{ k: 'v' }, 'w'], deep: { d: { e: 2 } } };

test('leaves lists every scalar, depth first, as a path', () => {
  assert.deepEqual(leaves(doc), [['a'], ['n'], ['ok'], ['z'], ['list', 0, 'k'], ['list', 1], ['deep', 'd', 'e']]);
  assert.deepEqual(leaves('x'), [[]]);
  assert.deepEqual(leaves({}), []);
  assert.deepEqual(leaves([]), []);
  assert.deepEqual(leaves([1, [2]]), [[0], [1, 0]]);
});

test('edit makes one change in a copy, three ways', () => {
  const before = JSON.stringify(doc);
  assert.deepEqual(edit(doc, ['a'], 'change').a, 'x!');
  assert.equal(edit(doc, ['n'], 'change').n, 2);
  assert.equal(edit(doc, ['ok'], 'change').ok, false);
  assert.equal(edit(doc, ['z'], 'change').z, 0);
  assert.equal(edit(doc, ['list', 0, 'k'], 'change').list[0].k, 'v!');
  assert.equal(edit(doc, ['deep', 'd', 'e'], 'change').deep.d.e, 3);
  assert.equal('a' in edit(doc, ['a'], 'delete'), false);
  assert.deepEqual(edit(doc, ['list', 1], 'delete').list, [{ k: 'v' }]);
  assert.deepEqual(edit(doc, ['list', 0, 'k'], 'delete').list[0], {});
  assert.equal(edit(doc, ['a'], 'add')['zz-added'], 1);
  assert.deepEqual(edit(doc, ['list', 0], 'add').list, [{ k: 'v' }, 'w', 'zz-added']);
  assert.deepEqual(edit(doc, ['deep', 'd', 'e'], 'add').deep.d, { e: 2, 'zz-added': 1 });
  assert.equal(JSON.stringify(doc), before, 'the original is never touched');
  for (const p of leaves(doc)) for (const how of ['change', 'delete', 'add']) assert.notEqual(JSON.stringify(edit(doc, p, how)), before, `${p} ${how} changes something`);
});

test('a path that leads nowhere, or a way nobody knows, changes nothing', () => {
  const before = JSON.stringify(doc);
  assert.equal(JSON.stringify(edit(doc, ['nope', 'x'], 'change')), before);
  assert.equal(JSON.stringify(edit(doc, ['a', 'b'], 'change')), before);
  assert.equal(JSON.stringify(edit(doc, ['a'], 'shrug')), before);
  assert.equal(JSON.stringify(edit(doc, [], 'change')), before);
  assert.equal(JSON.stringify(edit(doc, ['nope'], 'delete')), before);
  assert.equal(JSON.stringify(edit(doc, ['list', 5], 'change')), before);
});
