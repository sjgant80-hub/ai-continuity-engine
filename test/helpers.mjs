// helpers for the tests: a made-up tape, where each "model" is a stand-in that breaks one thing (src/synth.mjs).
import { world, inflight, standIn } from '../src/synth.mjs';
import { assemble } from '../src/bundle.mjs';
import { keyFor } from '../src/prompt.mjs';

export const SEED = 1209;
export const MODELS = [
  { alias: 'cloud-a', class: 'cloud', as: 'truth' },
  { alias: 'cloud-b', class: 'cloud', as: 'truth' },
  { alias: 'cloud-c', class: 'cloud', as: 'nocite' },
  { alias: 'local-b', class: 'local', as: 'forgetful' },
  { alias: 'local-a', class: 'local', as: 'approver' },
];
const when = '2026-12-09T23:10:00.000Z', later = '2026-12-10T08:30:00.000Z';

// a tape in which every model answered every task (and every in-flight request), with no state ("plain") answered by the forgetful stand-in
export function tapeOf(w, models = MODELS, opts = {}) {
  const calls = {}, tasks = [...w.tasks, ...(opts.flights === false ? [] : inflight(w, 15))];
  for (const m of models) for (const t of tasks) {
    calls[keyFor(m.alias, t.id, 'carried')] = { text: standIn(m.as, t), ms: 120, t: when, status: 200, tries: 1 };
    if (opts.plain !== false) calls[keyFor(m.alias, t.id, 'plain')] = { text: standIn('forgetful', t), ms: 110, t: when, status: 200, tries: 1 };
  }
  if (opts.rerun !== false) for (const t of w.tasks) calls[keyFor('cloud-a', t.id, 'rerun')] = { text: standIn('truth', t), ms: 100, t: later, status: 200, tries: 1 };
  for (const f of ['outage', 'withdrawn', 'payment', 'access', 'sovereign']) calls['kernel:' + f] = { ms: 7, t: when };
  return { meta: { v: 'test', models: models.map(({ alias, class: c }) => ({ alias, class: c })) }, calls };
}
export const fresh = async (seed = SEED) => { const w = world(seed); return { w, b: await assemble(w) }; };
