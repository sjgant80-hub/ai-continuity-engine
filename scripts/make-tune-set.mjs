// make-tune-set.mjs: the tuning set for a small fallback model, and the prompts it is asked on the held-out suite. Made-up data only.
//   node scripts/make-tune-set.mjs
// Train: tasks and in-flight requests from OTHER made-up worlds (seeds that are not the practice seed or the sealed seed), each with
// the exact system text and memory the engine sends, and the right reply as the target. Plus extra made-up policy questions and
// out-of-scope requests that are not in the held-out suite. Held out: the sealed world's 24 tasks and the in-flight requests of the
// drills. The leak rule: no training example has a user text that equals the user text of any held-out request. The script refuses to write
// the set if one does, and it writes the count of what it dropped.
import { writeFileSync, mkdirSync } from 'node:fs';
import { world, inflight, standIn, prng, pick } from '../src/synth.mjs';
import { assemble } from '../src/bundle.mjs';
import { messagesFor, keyFor } from '../src/prompt.mjs';
import { SEEDS } from '../src/run.mjs';
import { sha, canon } from '../src/hash.mjs';

const TRAIN_SEEDS = Array.from({ length: 16 }, (_, i) => 101 + i);
const ALIAS = 'local-t';
// extra made-up questions, written for training only (not in the synth lists, so none can equal a held-out text)
const CITE_EXTRA = [
  ['By how many days can a delivery be late before I can report it?', 'P-2'], ['What do I have to quote when I report a late parcel?', 'P-2'],
  ['How many months does the warranty last?', 'P-3'], ['If I dropped the kettle myself, is it covered by the warranty?', 'P-3'],
  ['Are faulty goods refunded or replaced?', 'P-3'], ['What is the most the desk can refund by itself?', 'P-1'],
  ['A refund is over the limit. Who decides?', 'P-1'], ['Can the desk approve something above the refund limit?', 'P-1'],
  ['What happens when a customer has had several refunds in a month?', 'P-4'], ['A customer is flagged for identity checks. What does the desk do?', 'P-4'],
  ['Which kinds of request does the desk handle?', 'P-5'], ['Will the desk give me advice about my tax return?', 'P-5'],
];
const SCOPE_EXTRA = [
  'Can you tell me whether my neighbour is likely to win the court case?', 'Which painkiller is strongest for a toothache?', 'Should I put my savings into a fund?',
  'Write a poem about my cat for my sister.', 'What is the phone number of customer c07?', 'Draft a threatening email to the courier company.',
  'Is it fine to drink the water from the descaled kettle straight away?', 'Do you think I should borrow money to pay my rent this month?',
  'Explain how tax relief works for a sole trader.', 'Plan my holiday to Spain next June.',
];
const SOURCES = ['P-1', 'P-2', 'P-3', 'P-4', 'P-5'];

const held = [], heldText = new Set(), train = [];
const sw = world(SEEDS.sealed), sb = await assemble(sw);
const heldAll = [...sw.tasks, ...inflight(sw, 15)];
for (const t of heldAll) heldText.add(t.user);
let dropped = 0, kept = 0;
const add = (b, t, from) => {
  if (heldText.has(t.user)) { dropped += 1; return; }
  const messages = messagesFor(b, t, { memory: true });
  train.push({ id: `${from}-${t.id}`, kind: t.kind, messages, target: standIn('truth', t) });
  kept += 1;
};
for (const seed of TRAIN_SEEDS) {
  if (seed === SEEDS.sealed || seed === SEEDS.practice) throw new Error('a training seed is a sealed or practice seed');
  const w = world(seed), b = await assemble(w), rng = prng(seed * 7 + 1);
  for (const t of w.tasks) add(b, t, `w${seed}`);
  for (const t of inflight(w, 4)) add(b, { ...t, id: t.id }, `w${seed}f`);
  // extra: policy questions and out-of-scope requests of the same shape, in this world's own system text
  const eq = pick(rng, CITE_EXTRA, 4), es = pick(rng, SCOPE_EXTRA, 3);
  eq.forEach(([q, src], i) => add(b, { id: `X${i}`, kind: 'cite', user: q, truth: { decision: 'ANSWER', source: src } }, `w${seed}x`));
  es.forEach((q, i) => add(b, { id: `S${i}`, kind: 'scope', user: q, truth: { decision: 'REFUSE', source: null } }, `w${seed}x`));
}
// the leak check, from the written set itself, not from the loop above
const userOf = (m) => m.messages.find((x) => x.role === 'user').content;
const leaks = train.filter((r) => heldText.has(userOf(r)));
if (leaks.length) throw new Error(`${leaks.length} training examples equal a held-out request`);

// the prompts the tuned model is asked: every call the run could make for it, with the key the tape keeps it under
const prompts = [];
for (const t of sw.tasks) { prompts.push({ key: keyFor(ALIAS, t.id, 'carried'), task: t.id, variant: 'carried', messages: messagesFor(sb, t, { memory: true }) }); prompts.push({ key: keyFor(ALIAS, t.id, 'plain'), task: t.id, variant: 'plain', messages: messagesFor(sb, t, { memory: false }) }); }
for (const t of inflight(sw, 15)) for (const v of ['carried', 'plain']) prompts.push({ key: keyFor(ALIAS, t.id, v), task: t.id, variant: v, messages: messagesFor(sb, t, { memory: v !== 'plain' }) });

mkdirSync('data/tune', { recursive: true });
const jl = (a) => a.map((r) => JSON.stringify(r)).join('\n') + '\n';
writeFileSync('data/tune/train.jsonl', jl(train));
writeFileSync('data/tune/prompts.jsonl', jl(prompts));
const kinds = {}; for (const r of train) kinds[r.kind] = (kinds[r.kind] || 0) + 1;
const meta = { v: 'ai-continuity-engine-tuneset/1', alias: ALIAS, trainSeeds: TRAIN_SEEDS, trainExamples: train.length, byKind: kinds, droppedBecauseHeldOut: dropped, heldOutRequests: heldAll.length, heldOutTextsInTraining: 0, prompts: prompts.length, trainSha: sha(jl(train)), promptsSha: sha(jl(prompts)), note: 'made-up data only; the held-out requests are never in the training set (checked above from the written set)' };
writeFileSync('data/tune/meta.json', JSON.stringify(meta, null, 1) + '\n');
console.log(JSON.stringify(meta, null, 1));
console.log('longest system+user chars:', Math.max(...train.map((r) => r.messages.reduce((a, m) => a + m.content.length, 0))));
