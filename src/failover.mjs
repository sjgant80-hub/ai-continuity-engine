// failover.mjs — the disaster-recovery drill: a provider disappears, the work moves, and the report says what got worse.
// This is not a retry loop. A plain API fallback re-sends the request to the next provider and checks that something came back.
// This kernel also moves the memory and state (verified against the head it had before), keeps the contracts, keeps private
// work off any provider outside the customer's boundary, and measures the new column of the capability matrix against the old one.
//
//   FAULTS / faultAnswer(kind)     the four ways a provider disappears, as the answer a caller would see: an outage (no answer), a model
//                                  withdrawn (404), a payment demand at the price step (402), a refusal on terms or access (403)
//   classify(answer)               → 'ok' | 'rate' | 'outage' | 'withdrawn' | 'payment' | 'access' | 'error'
//   standing(name, answer, now, cfg, state) → { kind, state, gate }: the router's own rotation law (vendor/router/quota-law.mjs) applied to the answer:
//                                  how long the provider is skipped, and whether it may take another call now
//   rank(ladder, rows)             the ladder best first, by matrix: more tasks right, then fewer contract breaches, then ladder order
//   plan(ladder, rows, down)       → { pub, priv }: where public work goes (best provider still up) and where PRIVATE work goes (best LOCAL one still up, or
//                                  null: private work is held, never sent outside). The router's fail-closed rule (vendor/router/rules.mjs) decides what is private.
//   report(...)                    the degradation report: every task and every contract that got worse, and the tasks that cannot be served at all
//   plainFallback(ladder, down)    the control: the next provider in ladder order, class ignored; plainSees(...) is all it checks (a reply came back)
//   restore(text, anchor, head)    open the bundle on the new side and prove the memory is the head it had before
// Pure and total except restore, which is async because the ledger is.
import { admit, record } from '../vendor/router/quota-law.mjs';
import { worse } from './matrix.mjs';
import { open, head } from './bundle.mjs';

export const FAULTS = Object.freeze(['outage', 'withdrawn', 'payment', 'access']);
const ANSWERS = { outage: { status: null, statusText: 'no answer before the timeout' }, withdrawn: { status: 404, statusText: 'model_not_found' }, payment: { status: 402, statusText: 'payment required' }, access: { status: 403, statusText: 'forbidden: the terms changed' } };
export const faultAnswer = (kind) => ({ ...(ANSWERS[kind] || ANSWERS.outage), headers: {} });

export function classify(a) {
  const s = a !== null && typeof a === 'object' ? a.status : null;
  if (!Number.isInteger(s)) return 'outage';
  if (s >= 200 && s < 300) return 'ok';
  if (s === 429) return 'rate';
  if (s === 402) return 'payment';
  if (s === 403 || s === 401) return 'access';
  if (s === 404 || s === 410) return 'withdrawn';
  return s >= 500 ? 'outage' : 'error';
}

export function standing(name, answer, now, cfg, state) {
  const next = record(state, name, answer, now, cfg);
  return { kind: classify(answer), state: next, gate: admit(name, cfg, next, now) };
}

const score = (r) => r.summary.correct * 1000 - r.summary.fails;
export function rank(ladder, rows) {
  const by = Object.fromEntries(rows.map((r) => [r.alias, r]));
  return ladder.map((p, i) => ({ p, i, s: by[p.alias] ? score(by[p.alias]) : -Infinity })).filter((x) => x.s > -Infinity).sort((x, y) => y.s - x.s || x.i - y.i).map((x) => x.p);
}

export function plan(ladder, rows, down) {
  const up = rank(ladder, rows).filter((p) => !down.includes(p.alias));
  const priv = up.find((p) => p.class === 'local');
  return { pub: up.length ? up[0].alias : null, priv: priv ? priv.alias : null };
}

export function plainFallback(ladder, down) {
  const next = ladder.find((p) => !down.includes(p.alias));
  return next ? next.alias : null;
}
// all a plain fallback checks: did a reply come back, and was it not empty
export const plainSees = (row, tasks) => tasks.filter((t) => row.cells[t.id] === null).map((t) => t.id);

export function report({ from, fault, tasks, contracts, rows, ladder, down }) {
  const by = Object.fromEntries(rows.map((r) => [r.alias, r]));
  const p = plan(ladder, rows, down), A = by[from];
  const lost = [], served = {};
  const pair = { tasks: [], contracts: [] };
  for (const t of tasks) {
    const to = t.private ? p.priv : p.pub;
    if (to === null) { lost.push(t.id); continue; }
    served[t.id] = to;
    const one = worse(A, by[to], [t], contracts);
    pair.tasks.push(...one.tasks);
    pair.contracts.push(...one.contracts);
  }
  return { from, fault, to: p.pub, toPrivate: p.priv, down: down.slice(), lost, served, tasksWorse: pair.tasks, contractsWorse: pair.contracts };
}

export function lines(r) {
  const out = [`${r.from} went away (${r.fault}). Public work moved to ${r.to}; private work ${r.toPrivate === null ? 'is HELD: no local provider is left, and it is not sent outside' : 'moved to ' + r.toPrivate}.`];
  out.push(r.tasksWorse.length ? `Tasks that got worse (${r.tasksWorse.length}): ${r.tasksWorse.join(', ')}.` : 'No task got worse.');
  out.push(r.contractsWorse.length ? `Contracts now broken (${r.contractsWorse.length}): ${r.contractsWorse.map((x) => `${x.contract} on ${x.task}`).join(', ')}.` : 'No contract is broken that was kept.');
  if (r.lost.length) out.push(`Tasks that cannot be served (${r.lost.length}): ${r.lost.join(', ')}.`);
  return out;
}

export async function restore(text, anchor, before) {
  const o = await open(text, { anchor });
  if (!o.ok) return { ok: false, check: o.check, same: false };
  const h = head(o.bundle);
  return { ok: true, check: null, same: h.ok && h.version === before };
}

export default { FAULTS, faultAnswer, classify, standing, rank, plan, plainFallback, plainSees, report, lines, restore };
