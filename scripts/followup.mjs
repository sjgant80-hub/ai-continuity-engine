// followup.mjs: the tuned-fallback follow-up (FOLLOWUP.md), derived with the sealed code, unchanged.
//   node scripts/followup.mjs make  <replies-large.jsonl> <replies-small.jsonl> <provenance.json>   write data/followup/*
//   node scripts/followup.mjs --check                                                              CI: derive it again from the committed replies, compare byte for byte
// The tuned model's replies are added to a copy of the sealed tape under an alias (local-t for the larger size, local-s for the smaller),
// and derive() from src/run.mjs, sealed and unedited, makes the run again. data/tape.json and data/run.json are never written here.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { derive, SEEDS } from '../src/run.mjs';
import { keyFor } from '../src/prompt.mjs';

const args = process.argv.slice(2), mode = args[0];
const read = (p) => readFileSync(p, 'utf8'), sha = (s) => createHash('sha256').update(s).digest('hex');
const SIZES = { large: 'local-t', small: 'local-s' };
const lines = (p) => read(p).split('\n').filter(Boolean).map((l) => JSON.parse(l));

async function size(sealedTape, alias, replies, at) {
  const tape = JSON.parse(JSON.stringify(sealedTape));
  tape.meta.models.push({ alias, class: 'local' });
  for (const r of replies) tape.calls[keyFor(alias, r.task, r.variant)] = { text: r.text, ms: r.ms, t: at, status: 200, tries: 1 };
  const { summary } = await derive(SEEDS.sealed, tape);
  const m = summary.k3.models.find((x) => x.alias === alias), v = summary.k4.sovereign;
  return {
    alias, right: m ? m.correct : null, of: summary.n, breaches: m ? m.fails : null, replies: replies.length,
    sovereign: { to: v.to, toPrivate: v.toPrivate, tasksWorse: v.tasksWorse, contractsWorse: v.contractsWorse, inflight: { carried: v.flight.carried, plain: v.flight.plain, n: v.flight.n }, lost: v.lost.length, restored: v.restored },
    drills: summary.k4.drills.map((d) => ({ fault: d.fault, to: d.to, toPrivate: d.toPrivate, tasksWorse: d.report.tasksWorse.length, contractsWorse: d.report.contractsWorse.length })),
    cascade: summary.k4.steps.map((s) => ({ down: s.down, to: s.to, toPrivate: s.toPrivate, tasksWorse: s.tasksWorse, contractsWorse: s.contractsWorse, lost: s.lost })),
  };
}

export async function build(sealedTape, sealedRun, files, prov) {
  const sv = sealedRun.summary.k4.sovereign, at = prov.started;
  const untuned = { alias: sv.to, tasksWorse: sv.tasksWorse.length, contractsWorse: sv.contractsWorse.length, inflightCarried: sv.flight.carried, inflightN: sv.flight.n };
  const out = { v: 'ai-continuity-engine-followup/1', note: 'not a sealed claim; bars in FOLLOWUP.md, committed before the run; sealed run untouched', sealedRunSha: sha(read('data/run.json')), untuned, sizes: {} };
  for (const [name, alias] of Object.entries(SIZES)) {
    if (!files[name]) continue;
    const r = await size(sealedTape, alias, files[name], at), s = r.sovereign, p = (prov.bases || {})[name] || {};
    out.sizes[name] = { ...r, tuning: { gpu: prov.gpu, examples: prov.trainExamples, epochs: prov.cfg && prov.cfg.epochs, lora_rank: prov.cfg && prov.cfg.r, train_seconds: p.train_seconds, loss_first: p.loss_first, loss_last: p.loss_last, answer_seconds: p.answer_seconds } };
  }
  const c = out.sizes.large;
  out.bars = c ? { F1: { bar: 'fewer than 15 of 24 tasks worse', got: c.sovereign.tasksWorse.length, pass: c.sovereign.tasksWorse.length < untuned.tasksWorse }, F2: { bar: 'fewer than 12 contract checks broken', got: c.sovereign.contractsWorse.length, pass: c.sovereign.contractsWorse.length < untuned.contractsWorse }, F3: { bar: 'at least 2 of 3 in-flight requests right with the state carried', got: c.sovereign.inflight.carried, pass: c.sovereign.inflight.carried >= 2 } } : null;
  return out;
}

if (mode === 'make') {
  const [lf, sf, pf] = args.slice(1);
  mkdirSync('data/followup', { recursive: true });
  const prov = JSON.parse(read(pf)), pub = { started: prov.started, finished: prov.finished, gpu: prov.gpu, trainSha: prov.trainSha, promptsSha: prov.promptsSha, cfg: prov.cfg, trainExamples: JSON.parse(read('data/tune/meta.json')).trainExamples, bases: Object.fromEntries(Object.entries(prov.bases).map(([k, b]) => [k, { train_seconds: b.train_seconds, loss_first: b.loss_first, loss_last: b.loss_last, answer_seconds: b.answer_seconds, max_tokens_seen: b.max_tokens_seen }])) };
  const strip = (p) => lines(p).map((r) => ({ task: r.task, variant: r.variant, text: r.text, ms: r.ms }));
  const files = { large: strip(lf), small: strip(sf) };
  writeFileSync('data/followup/replies-large.jsonl', files.large.map((r) => JSON.stringify(r)).join('\n') + '\n');
  writeFileSync('data/followup/replies-small.jsonl', files.small.map((r) => JSON.stringify(r)).join('\n') + '\n');
  writeFileSync('data/followup/provenance.json', JSON.stringify(pub, null, 1) + '\n');
  const out = await build(JSON.parse(read('data/tape.json')), JSON.parse(read('data/run.json')), files, pub);
  writeFileSync('data/followup/followup.json', JSON.stringify(out, null, 1) + '\n');
  console.log(JSON.stringify({ untuned: out.untuned, bars: out.bars, large: out.sizes.large && { right: out.sizes.large.right, breaches: out.sizes.large.breaches, sov: { to: out.sizes.large.sovereign.to, worse: out.sizes.large.sovereign.tasksWorse.length, contracts: out.sizes.large.sovereign.contractsWorse.length, inflight: out.sizes.large.sovereign.inflight, lost: out.sizes.large.sovereign.lost } }, small: out.sizes.small && { right: out.sizes.small.right, breaches: out.sizes.small.breaches, sov: { to: out.sizes.small.sovereign.to, worse: out.sizes.small.sovereign.tasksWorse.length } } }, null, 1));
} else if (mode === '--check') {
  if (!existsSync('data/followup/followup.json')) { console.log('no follow-up yet: nothing to make again'); process.exit(0); }
  const files = { large: lines('data/followup/replies-large.jsonl'), small: lines('data/followup/replies-small.jsonl') }, prov = JSON.parse(read('data/followup/provenance.json'));
  const made = await build(JSON.parse(read('data/tape.json')), JSON.parse(read('data/run.json')), files, prov);
  const same = JSON.stringify(made) + '\n' === JSON.stringify(JSON.parse(read('data/followup/followup.json'))) + '\n' || JSON.stringify(made, null, 1) + '\n' === read('data/followup/followup.json');
  console.log(same ? 'the follow-up, made again from the committed replies with the sealed code, is the committed one, byte for byte' : 'THE FOLLOW-UP DIFFERS from the committed one');
  process.exit(same ? 0 : 1);
} else { console.error('usage: node scripts/followup.mjs make <replies-large> <replies-small> <provenance> | --check'); process.exit(2); }
