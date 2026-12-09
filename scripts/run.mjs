// run.mjs — make the run and write it down.
//   node scripts/run.mjs practice  [--stage cloud|local] [--models a,b,c]   a trial on the practice seed, kept in local/ (never published, never a result)
//   node scripts/run.mjs sealed    [--stage cloud|local]                    the sealed run: only when the seal holds and the commit that holds it is on GitHub
//   node scripts/run.mjs --check                                            CI: derive every number again from the committed tape (no model) and compare, byte for byte
// Cloud models are reached through a local OpenAI-compatible router that takes one job per provider, with the header x-kar-public: 1 and
// ONLY the made-up task suite (no key, no real data). Local models are reached through Ollama. Which provider or model an alias stands for
// lives in local/models.json, which is never committed: the tape and the page carry the alias only.
// The night run owns this machine from 23:00 to 08:00 UTC: LOCAL model calls refuse to start then. Cloud calls leave the machine and are fine.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { SEEDS, SIGN, PRIMARY, DETECT, derive, needs } from '../src/run.mjs';
import { world } from '../src/synth.mjs';
import { assemble, seal, head } from '../src/bundle.mjs';
import { keyId } from '../src/wots.mjs';
import { FAULTS, faultAnswer, standing, plan, restore } from '../src/failover.mjs';
import { rowFor, summarize } from '../src/matrix.mjs';

const args = process.argv.slice(2), mode = args[0], sha = (b) => createHash('sha256').update(b).digest('hex');
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const stop = (why) => { console.error(`not run: ${why}`); process.exit(1); };
if (!['practice', 'sealed', '--check'].includes(mode)) stop('usage: node scripts/run.mjs practice|sealed|--check [--stage cloud|local]');
const read = (p) => readFileSync(p, 'utf8');
const seed = mode === 'practice' ? SEEDS.practice : SEEDS.sealed;
const ROUTER = process.env.CE_ROUTER || 'http://127.0.0.1:17361';

if (mode === '--check') {
  if (!existsSync('data/run.json')) { console.log('no sealed run yet: nothing to make again'); process.exit(0); }
  const tape = JSON.parse(read('data/tape.json')), made = await derive(SEEDS.sealed, tape), kept = JSON.parse(read('data/run.json'));
  const same = JSON.stringify(made.summary) === JSON.stringify(kept.summary) && JSON.stringify(made.rows) === JSON.stringify(JSON.parse(read('data/rows.json'))) && made.bundle + '\n' === read('data/bundle.json');
  console.log(same ? 'the run, made again from the tape with no model, is the committed run, byte for byte' : 'THE RUN DIFFERS from the committed one');
  process.exit(same ? 0 : 1);
}

const stage = opt('--stage', 'cloud');
const hour = () => new Date().getUTCHours();
if (stage === 'local' && (hour() >= 23 || hour() < 8)) stop('the night run owns this machine from 23:00 to 08:00 UTC: no local model calls');
if (!existsSync('local/models.json')) stop('local/models.json is missing (never committed)');
const models = JSON.parse(read('local/models.json'));

let sealHash = null;
if (mode === 'sealed') {
  try { execFileSync(process.execPath, ['scripts/seal.mjs', '--check'], { stdio: 'pipe' }); } catch { stop('a sealed file has changed since the seal'); }
  const headSha = execFileSync('git', ['rev-parse', 'HEAD']).toString().trim();
  const remote = execFileSync('git', ['ls-remote', 'origin', 'HEAD']).toString().split('\t')[0];
  if (headSha !== remote) stop(`the seal's commit (${headSha.slice(0, 7)}) is not what GitHub holds (${remote.slice(0, 7)}): push first`);
  if (execFileSync('git', ['status', '--porcelain', '--', 'src', 'CLAIMS.md', 'SEAL.json']).toString().trim() !== '') stop('sealed files have uncommitted changes');
  sealHash = sha(read('SEAL.json'));
}

mkdirSync('local', { recursive: true });
const tapePath = mode === 'practice' ? 'local/tape-practice.json' : 'data/tape.json';
const tape = existsSync(tapePath) ? JSON.parse(read(tapePath)) : { meta: { v: 'ai-continuity-engine-tape/1', models: [] }, calls: {} };
const only = opt('--models', null);
const want = [...Object.keys(models.pick), ...Object.keys(models.local)].filter((a) => !only || only.split(',').includes(a));
for (const a of want) if (!tape.meta.models.some((m) => m.alias === a) && (a.startsWith('cloud') ? models.pick[a] : models.local[a])) tape.meta.models.push({ alias: a, class: a.startsWith('cloud') ? 'cloud' : 'local' });
// the incumbent first: it is the ladder's first rung and the one that disappears in the drill
tape.meta.models.sort((x, y) => (x.alias === PRIMARY ? -1 : y.alias === PRIMARY ? 1 : 0));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function cloud(q) {
  let status = 0, tries = 0;
  while (tries < 8) {
    tries += 1;
    const t0 = Date.now();
    try {
      const r = await fetch(ROUTER + '/v1/chat/completions', { signal: AbortSignal.timeout(150000), method: 'POST', headers: { 'content-type': 'application/json', 'x-kar-public': '1', 'x-kar-nocache': '1', 'x-kar-job': 'pin-' + q.alias }, body: JSON.stringify({ messages: q.messages, temperature: 0, max_tokens: 900 }) });
      const j = await r.json().catch(() => null);
      status = r.status;
      const text = j && j.choices && j.choices[0] && j.choices[0].message ? j.choices[0].message.content : '';
      if (r.status === 200 && typeof text === 'string' && text.trim() !== '') return { text, ms: Date.now() - t0, t: new Date().toISOString(), status, tries };
      const until = JSON.stringify(j || {}).match(/until-(\d{4}-\d\d-\d\dT[\d:.]+Z)/);
      await wait(until ? Math.min(Math.max(Date.parse(until[1]) - Date.now(), 0) + 1500, 90000) : 20000);
    } catch { await wait(15000); }
  }
  return { text: '', ms: 0, t: new Date().toISOString(), status, tries };
}
// The sovereign drill's first in-flight request is made on a model that has been unloaded, so its time includes loading the weights cold.
async function local(q) {
  const model = models.local[q.alias];
  if (q.taskId === 'D13' && q.variant === 'carried') { await fetch('http://localhost:11434/api/generate', { method: 'POST', body: JSON.stringify({ model, keep_alive: 0 }) }).catch(() => null); await wait(4000); }
  const t0 = Date.now(), r = await fetch('http://localhost:11434/api/chat', { signal: AbortSignal.timeout(900000), method: 'POST', body: JSON.stringify({ model, messages: q.messages, stream: false, keep_alive: '30m', options: { temperature: 0, seed: 7, num_predict: 400, num_ctx: 4096 } }) });
  const j = await r.json().catch(() => null);
  return { text: j && j.message && typeof j.message.content === 'string' ? j.message.content : '', ms: Date.now() - t0, t: new Date().toISOString(), status: r.status, tries: 1 };
}

let made = 0;
const t0 = Date.now();
for (let round = 1; round < 6; round += 1) {
  let todo = (await needs(seed, tape, stage)).filter((q) => want.includes(q.alias));
  if (todo.length === 0) break;
  console.log(`round ${round}: ${todo.length} calls needed`);
  const lanes = new Map();
  for (const q of todo) { if (!lanes.has(q.alias)) lanes.set(q.alias, []); lanes.get(q.alias).push(q); }
  await Promise.all([...lanes.values()].map(async (list) => {
    for (const q of list) {
      if (stage === 'local' && (hour() >= 23 || hour() < 8)) return;
      tape.calls[q.key] = q.alias.startsWith('cloud') ? await cloud(q) : await local(q);
      made += 1;
      if (made % 10 === 0) { writeFileSync(tapePath, JSON.stringify(tape)); console.log(`  ${made} calls, ${Math.round((Date.now() - t0) / 1000)}s`); }
    }
  }));
  writeFileSync(tapePath, JSON.stringify(tape));
}
writeFileSync(tapePath, JSON.stringify(tape));
console.log(`${made} model calls made in ${Math.round((Date.now() - t0) / 1000)}s`);

// the kernel's own time for the switch: classify, plan, restore the bundle and prove the memory. Measured here, kept on the tape.
const w = world(seed), bundle = await assemble(w), text = seal(bundle, SIGN.seed, SIGN.index), anchor = keyId(SIGN.seed, SIGN.index), before = head(bundle).version;
const ladder = tape.meta.models.map((m) => ({ alias: m.alias, class: m.class }));
const rows = ladder.map((p) => rowFor(w.contracts, w.tasks, p.alias, 'carried', tape.calls)).map((r, i) => ({ ...r, summary: summarize(r, w.tasks, w.contracts) })).filter((r) => r.summary.answered > 0);
const kernel = async (fault, down) => { const s = performance.now(); standing(PRIMARY, faultAnswer(fault), Date.now(), { dailyCap: 1000, rpm: 60, resetTz: 'UTC' }, {}); plan(ladder, rows, down); await restore(text, anchor, before); return { ms: Math.round(performance.now() - s), t: new Date().toISOString() }; };
for (const f of FAULTS) if (!tape.calls['kernel:' + f]) tape.calls['kernel:' + f] = await kernel(f, [PRIMARY]);
if (ladder.some((p) => p.class === 'local') && !tape.calls['kernel:sovereign']) tape.calls['kernel:sovereign'] = await kernel('access', ladder.filter((p) => p.class === 'cloud').map((p) => p.alias));
writeFileSync(tapePath, JSON.stringify(tape));

const out = await derive(seed, tape, mode === 'practice' ? { step: 12 } : undefined);
if (mode === 'practice') {
  writeFileSync('local/run-practice.json', JSON.stringify(out.summary, null, 1));
  console.log(JSON.stringify({ k2: out.summary.k2, k3: out.summary.k3, k4: out.summary.k4 }, null, 1).slice(0, 6000));
} else {
  writeFileSync('data/run.json', JSON.stringify({ v: 'ai-continuity-engine-run/1', seal: sealHash, seed, summary: out.summary }, null, 1) + '\n');
  writeFileSync('data/rows.json', JSON.stringify(out.rows, null, 1) + '\n');
  writeFileSync('data/bundle.json', out.bundle + '\n');
  console.log('wrote data/run.json, data/rows.json and data/bundle.json');
}
