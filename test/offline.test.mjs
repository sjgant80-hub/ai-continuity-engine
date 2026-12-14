import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CACHE, CORE, keep, choose } from '../src/offline.mjs';

const scope = 'https://example.org/ai-continuity-engine/';

test('it keeps a plain GET of something under its own scope', () => {
  assert.equal(keep('GET', scope + 'index.html', scope), true);
  assert.equal(keep('GET', scope + 'data/run.json', scope), true);
  assert.equal(keep('GET', scope, scope), true);
});

test('it keeps nothing else: not a POST, not another site, not outside the scope, not a path that climbs out', () => {
  assert.equal(keep('POST', scope + 'index.html', scope), false);
  assert.equal(keep('HEAD', scope + 'index.html', scope), false);
  assert.equal(keep('get', scope + 'index.html', scope), false);
  assert.equal(keep('GET', 'https://other.example/ai-continuity-engine/index.html', scope), false);
  assert.equal(keep('GET', 'https://example.org/elsewhere/index.html', scope), false);
  assert.equal(keep('GET', scope + 'data/../../secret', scope), false);
});

test('it refuses what is not a string, and an empty scope', () => {
  for (const bad of [undefined, null, 5, {}, []]) { assert.equal(keep('GET', bad, scope), false); assert.equal(keep('GET', scope, bad), false); }
  assert.equal(keep('GET', scope + 'index.html', ''), false);
  assert.equal(keep(undefined, scope, scope), false);
});

test('the network comes first, the saved copy second, and nothing is a third answer', () => {
  assert.equal(choose(true, true), 'net');
  assert.equal(choose(true, false), 'net');
  assert.equal(choose(false, true), 'cache');
  assert.equal(choose(false, false), 'none');
  assert.equal(choose(false, null), 'none');
  assert.equal(choose(0, 'a copy'), 'cache');
});

test('the core list is every file the page needs, once each, and all of them are in the repository', () => {
  assert.equal(new Set(CORE).size, CORE.length);
  for (const f of CORE) if (f !== './') assert.ok(existsSync(new URL('../' + f, import.meta.url)), `${f} is in the core list but not in the repository`);
  for (const f of ['index.html', 'data/run.json', 'data/rows.json', 'data/bundle.json', 'data/published.json', 'data/gates.json']) assert.ok(CORE.includes(f), `${f} is missing from the core list`);
  assert.throws(() => { 'use strict'; CORE.push('x'); });
  assert.match(CACHE, /^ace-offline-\d+$/);
});
