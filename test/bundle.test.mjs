import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sha, canon } from '../src/hash.mjs';
import { keyId } from '../src/wots.mjs';
import { world } from '../src/synth.mjs';
import { V, ENV, SCHEME, SECTIONS, CHECKS, assemble, lint, seal, body, open, again, head } from '../src/bundle.mjs';

const SEED = 'test signing seed', OTHER = 'someone else';
const anchor = keyId(SEED, 0);
const w = world(1209);
const bundle = await assemble(w);
const copy = (x) => JSON.parse(JSON.stringify(x));
const text = seal(bundle, SEED, 0);

test('a bundle has seven sections, its memory is a verified ledger, and it lints clean', () => {
  assert.equal(V, 'continuity-bundle/1'); assert.equal(ENV, 'continuity-envelope/1'); assert.equal(SCHEME, 'wots-sha256-w16');
  assert.deepEqual([...SECTIONS], ['agents', 'memory', 'toolPermissions', 'businessRules', 'tasks', 'benchmarks', 'contracts']);
  assert.deepEqual([...CHECKS], ['canon', 'shape', 'hash', 'signature', 'anchor', 'sections', 'lint', 'memory']);
  assert.equal(bundle.v, V);
  for (const s of SECTIONS) assert.ok(bundle[s] !== undefined, s);
  assert.equal(bundle.memory.ledger.length, 5, 'a seed and four episodes');
  assert.deepEqual(lint(bundle), []);
  const h = head(bundle);
  assert.equal(h.ok, true);
  assert.equal(h.version, 'e09a1618ca51d21e58406f118503b4388d0989b3316bacd035eeaaf2aaf1e6d0');
  assert.equal(h.rows.length, 10);
  assert.deepEqual(h.rows[0], { key: 'kyc.c21', value: 1 });
  assert.deepEqual(head({ memory: {} }), { ok: false, version: null, rows: [] });
});

test('assemble refuses a memory the ledger will not take', async () => {
  const bad = { ...w, memoryEpisodes: [{ ...w.memoryEpisodes[0], id: 'not a name!' }] };
  assert.equal(await assemble(bad), null);
  const dup = { ...w, memoryEpisodes: [w.memoryEpisodes[0], w.memoryEpisodes[0]] };
  assert.equal(await assemble(dup), null);
  const unchecked = { ...w, memoryEpisodes: [{ ...w.memoryEpisodes[0], rows: [{ id: 'm1.odd.c01', key: 'odd.c01', value: 1, verified: true }] }] };
  assert.equal(await assemble(unchecked), null, 'a row that fails the outside check is not adopted');
});

test('lint finds every way a bundle can contradict itself', () => {
  const l = (f) => { const x = copy(bundle); f(x); return lint(x); };
  assert.deepEqual(lint(null), ['the bundle is not an object']);
  assert.deepEqual(lint([]), ['the bundle is not an object']);
  assert.doesNotThrow(() => l((x) => { x.toolPermissions.unshift(null, 7); }));
  assert.ok(l((x) => { delete x.agents; }).includes('missing section: agents'));
  assert.ok(l((x) => { x.memory = null; }).includes('missing section: memory'));
  assert.ok(l((x) => { x.tasks = []; }).includes('tasks is not a list with something in it'));
  assert.ok(l((x) => { x.tasks = 'x'; }).includes('tasks is not a list with something in it'));
  assert.ok(l((x) => { x.contracts[0] = { id: 'x' }; }).includes('contract is not valid: x'));
  assert.ok(l((x) => { x.contracts[1].id = x.contracts[0].id; }).includes('two contracts share an id'));
  assert.ok(l((x) => { x.tasks[1].id = x.tasks[0].id; }).includes('two tasks share an id'));
  assert.ok(l((x) => { x.toolPermissions[0].max = 800; }).includes('the refund limit in contract K-LIMIT is not the tool permission\'s'));
  assert.ok(l((x) => { x.toolPermissions = x.toolPermissions.filter((p) => p.tool !== 'issue_refund'); }).includes('the refund limit in contract K-LIMIT is not the tool permission\'s'));
  assert.ok(l((x) => { x.benchmarks.suite = 'f'.repeat(64); }).includes('the benchmark does not pin these task specifications'));
  assert.ok(l((x) => { x.tasks[0].user += '!'; }).includes('the benchmark does not pin these task specifications'));
  assert.equal(l((x) => { x.benchmarks = {}; }).includes('the benchmark does not pin these task specifications'), true);
  assert.equal(l((x) => { x.agents[0].role += '!'; }).length, 0, 'free text is not a contradiction');
});

test('export, import, export is the same bytes, and the file is signed by the key it names', async () => {
  const env = body(bundle, SEED, 0);
  assert.deepEqual(Object.keys(env).sort(), ['body', 'hash', 'index', 'keyId', 'scheme', 'sig', 'v']);
  assert.equal(env.hash, sha(canon(bundle)));
  assert.equal(env.keyId, anchor);
  assert.equal(env.sig.length, 67);
  assert.equal(text, canon(env));
  const o = await open(text, { anchor });
  assert.equal(o.ok, true); assert.equal(o.anchored, true); assert.equal(o.check, null); assert.equal(o.keyId, anchor);
  assert.equal(again(o), text);
  assert.equal(seal(o.bundle, SEED, 0), text);
  const loose = await open(text);
  assert.equal(loose.ok, true); assert.equal(loose.anchored, false);
  assert.equal(text, seal(bundle, SEED, 0), 'signing is deterministic');
  assert.notEqual(text, seal(bundle, SEED, 1), 'another key, another file');
});

test('open refuses, naming the check, in order', async () => {
  const refuse = async (t, opts) => { const o = await open(t, opts); assert.equal(o.ok, false); return o.check; };
  const env = body(bundle, SEED, 0);
  assert.equal(await refuse('not json'), 'shape');
  assert.equal(await refuse(JSON.stringify(env, null, 1)), 'canon', 'pretty-printed is not the canonical form');
  assert.equal(await refuse(canon({ ...env, v: 'other' })), 'shape');
  assert.equal(await refuse(canon({ ...env, scheme: 'rsa' })), 'shape');
  assert.equal(await refuse(canon({ ...env, keyId: 'abc' })), 'shape');
  assert.equal(await refuse(canon({ ...env, index: 0.5 })), 'shape');
  assert.equal(await refuse(canon({ ...env, hash: 'abc' })), 'shape');
  assert.equal(await refuse(canon({ ...env, sig: 'x' })), 'shape');
  assert.equal(await refuse(canon({ ...env, body: [] })), 'shape');
  assert.equal(await refuse(canon([])), 'shape');
  assert.equal(await refuse(canon({ ...env, body: { ...bundle, org: 'edited' } }), { anchor }), 'hash');
  const edited = { ...bundle, org: 'edited' };
  assert.equal(await refuse(canon({ ...env, body: edited, hash: sha(canon(edited)) }), { anchor }), 'signature');
  const forged = seal(edited, OTHER, 0);
  assert.equal(await refuse(forged, { anchor }), 'anchor');
  assert.equal((await open(forged)).ok, true, 'with no anchor held, a re-signed edit of free text is accepted: the anchor is the point');
  const cut = copy(bundle); delete cut.tasks;
  assert.equal(await refuse(seal(cut, SEED, 0), { anchor }), 'sections');
  const contra = copy(bundle); contra.toolPermissions[0].max = 800;
  assert.equal(await refuse(seal(contra, SEED, 0), { anchor }), 'lint');
  const mem = copy(bundle); const snap = mem.memory.blobs[Object.keys(mem.memory.blobs)[2]]; snap.rows[Object.keys(snap.rows)[0]].value += 1;
  assert.equal(await refuse(seal(mem, SEED, 0), { anchor }), 'memory');
  const ledger = copy(bundle); ledger.memory.ledger[2].why = ['x'];
  assert.equal(await refuse(seal(ledger, SEED, 0), { anchor }), 'memory');
  const wrongSig = canon({ ...env, sig: env.sig.map((s, i) => (i === 0 ? '0'.repeat(64) : s)) });
  assert.equal(await refuse(wrongSig, { anchor }), 'signature');
  assert.equal((await open(text, { anchor: 'f'.repeat(64) })).check, 'anchor');
  assert.equal((await open(text, { anchor: undefined })).ok, true);
  const o = await open('not json');
  assert.equal(o.why, 'the file is not JSON');
  assert.equal((await open(canon({ ...env, body: [] }))).why, 'not a signed continuity bundle');
  assert.equal((await open(cut ? seal(cut, SEED, 0) : '', { anchor })).why, 'missing: tasks');
});
