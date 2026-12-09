// vendor.test.mjs — every file copied from another repository is byte for byte what vendor/PROVENANCE.json says, and the one
// thing this repository was told not to vendor (LIGHT's dictionary) is not here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const sha = (p) => createHash('sha256').update(readFileSync(new URL(p, root))).digest('hex');

test('every vendored file is what its provenance says, and says where it came from', () => {
  const prov = JSON.parse(readFileSync(new URL('vendor/PROVENANCE.json', root), 'utf8'));
  assert.equal(Object.keys(prov.files).length, 8);
  for (const [f, p] of Object.entries(prov.files)) {
    assert.equal(sha(f), p.sha256, f + ' drifted from its pin');
    assert.match(p.commit, /^[0-9a-f]{40}$/, f);
    assert.match(p.from, /^sjgant80-hub\//, f);
  }
  assert.ok(prov.files['vendor/router/rules.mjs'].from.includes('private'), 'the router laws are marked as coming from a private repository');
});

test('LIGHT: only the pure SHA-256 is vendored, pinned; no dictionary, no codec', () => {
  const src = JSON.parse(readFileSync(new URL('vendor/light/SOURCE.json', root), 'utf8'));
  assert.deepEqual(Object.keys(src.files), ['sha256.mjs']);
  assert.equal(sha('vendor/light/sha256.mjs'), src.files['sha256.mjs']);
  assert.deepEqual(readdirSync(new URL('vendor/light/', root)).sort(), ['NOTICE', 'SOURCE.json', 'sha256.mjs']);
  assert.equal(existsSync(new URL('vendor/light/dict', root)), false);
  assert.match(readFileSync(new URL('vendor/light/NOTICE', root), 'utf8'), /Thomas Frumkin/);
});

test('the router laws are the pure rules only: no key, no address, no file read', () => {
  for (const f of ['vendor/router/rules.mjs', 'vendor/router/quota-law.mjs']) {
    const t = readFileSync(new URL(f, root), 'utf8');
    assert.equal(/process\.env|readFileSync|fetch\(|\.env\b|apikey|api_key|secret/i.test(t.replace(/\/\/.*$/gm, '')), false, f);
  }
});
