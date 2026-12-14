// gates.mjs (ai-continuity-engine) — run the witness mutation gate on every gated file and record the result in data/gates.json.
//   node scripts/gates.mjs --witness <path to witness.mjs> [--check] [--only <file>]
// --check (CI): every gate must be CLEAN and match the committed counts, or this exits 1. Nothing is exempted:
// a file listed under "nothing to mutate" is listed with its reason, and is never counted as a pass.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

export const GATED = [
  ['src/hash.mjs', ['test/hash.test.mjs']],
  ['src/wots.mjs', ['test/wots.test.mjs']],
  ['src/answer.mjs', ['test/answer.test.mjs']],
  ['src/contracts.mjs', ['test/contracts.test.mjs']],
  ['src/synth.mjs', ['test/synth.test.mjs']],
  ['src/edit.mjs', ['test/edit.test.mjs']],
  ['src/prompt.mjs', ['test/prompt.test.mjs']],
  ['src/bundle.mjs', ['test/bundle.test.mjs']],
  ['src/matrix.mjs', ['test/matrix.test.mjs']],
  ['src/failover.mjs', ['test/failover.test.mjs']],
  ['src/run.mjs', ['test/run.test.mjs']],
  ['src/claims.mjs', ['test/claims.test.mjs']],
  ['src/exposure.mjs', ['test/exposure.test.mjs']],
  ['src/offline.mjs', ['test/offline.test.mjs']],
  ['genome/cell.mjs', ['test/page.test.mjs']],
];
export const NOTHING_TO_MUTATE = {
  'genome/io.mjs, judge.mjs, lane.mjs, health.mjs, tombstone.mjs': "the estate genome's hook template, byte for byte; gated in estate-genome",
  'vendor/house/**': 'the house kit and its ship gate, byte for byte; gated in house-standard',
  'vendor/light/sha256.mjs': 'the pure SHA-256 of LIGHT (pinned by SHA-256 in vendor/light/SOURCE.json, held by test/vendor.test.mjs), byte for byte; gated in konomi-tongue. Its dictionary is not vendored.',
  'src/learned-checkpoint.mjs, vendor/organs/**': 'the learned-state ledger and the roll engine it stands on, byte for byte (pinned in vendor/PROVENANCE.json); gated in git-revert-for-ai (394/394 over 8 files, learned-checkpoint 112)',
  'vendor/router/**': 'the rotation law of kar-router and its fail-closed privacy rule, byte for byte (pinned in vendor/PROVENANCE.json); pure functions with no key, address or file read (held by test/vendor.test.mjs); gated in kar-router, a private repository',
  'scripts/run.mjs, scripts/make-page.mjs, scripts/serve.mjs': 'glue that reaches models and files; its pure parts are src/run.mjs, gated here, and a run is re-made from the tape by node scripts/run.mjs --check in CI',
};

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
const witness = opt('--witness'), only = opt('--only'), checkMode = args.includes('--check');
// --list: the gated files as JSON, so CI can gate each in a job of its own (one job for all would run for hours)
if (args.includes('--list')) { console.log(JSON.stringify(GATED.map(([f]) => f))); process.exit(0); }
// --record: the committed record lists exactly the gated files, each CLEAN, and its totals are theirs
if (args.includes('--record')) {
  const g = existsSync('data/gates.json') ? JSON.parse(readFileSync('data/gates.json', 'utf8')) : { files: {} }, rows = Object.values(g.files || {});
  const same = JSON.stringify(Object.keys(g.files || {}).sort()) === JSON.stringify(GATED.map(([f]) => f).sort());
  const ok = same && g.clean === true && rows.every((f) => f.clean === true) && g.total === rows.reduce((a, f) => a + f.total, 0) && g.killed === rows.reduce((a, f) => a + f.killed, 0);
  console.log(ok ? `the gate record lists all ${rows.length} gated files, each CLEAN: ${g.killed}/${g.total}` : 'the gate record is incomplete, not clean, or its totals are not its files\'');
  process.exit(ok ? 0 : 1);
}
if (!witness || !existsSync(witness)) { console.error('usage: node scripts/gates.mjs --witness <witness.mjs> [--check] [--only <file>]'); process.exit(2); }

const committed = existsSync('data/gates.json') ? JSON.parse(readFileSync('data/gates.json', 'utf8')) : { files: {} };
// a file that is no longer gated (renamed or removed) is dropped from the record, never kept as a pass or a fail
const files = Object.fromEntries(Object.entries(committed.files).filter(([f]) => GATED.some(([g]) => g === f)));
let bad = 0;
for (const [file, tests] of GATED) {
  if (only && only !== file) continue;
  const r = spawnSync(process.execPath, [witness, 'mutate', file, '--cap', '100000', '--timeout', '120000', '--test', 'node', '--test', ...tests], { encoding: 'utf8', maxBuffer: 64 << 20 });
  const out = r.stdout || '';
  let j = null;
  try { j = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)); } catch { j = null; }
  const got = j ? { total: j.total, killed: j.killed, ignored: (j.ignored || []).length, clean: j.clean === true } : { total: 0, killed: 0, ignored: 0, clean: false };
  const was = committed.files[file];
  const drift = checkMode && (!was || was.total !== got.total || was.killed !== got.killed || (was.ignored || 0) !== got.ignored);
  if (!got.clean || drift) bad++;
  console.log(`${got.clean ? 'CLEAN' : 'NOT CLEAN'} ${got.killed}/${got.total}  ${file}${drift ? '  (differs from data/gates.json)' : ''}`);
  if (j && !got.clean) for (const s of j.survived || []) console.log('  survivor: ' + JSON.stringify(s).slice(0, 200));
  files[file] = got;
}
if (!checkMode) {
  const total = Object.values(files).reduce((a, f) => a + f.total, 0), killed = Object.values(files).reduce((a, f) => a + f.killed, 0);
  writeFileSync('data/gates.json', JSON.stringify({ witness: 'v0.7', total, killed, clean: Object.values(files).every((f) => f.clean), files, nothingToMutate: NOTHING_TO_MUTATE }, null, 1) + '\n');
}
process.exit(bad ? 1 : 0);
