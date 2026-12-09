// matrix.mjs — the capability matrix: the same task suite, the same contracts, one column per model.
//   cell(contracts, task, text)      → { ok, decision, source, correct, c } for one reply: correct = the decision is the right one (and the right policy
//                                      is cited when the task has one); c = each contract's verdict on it: 'pass', 'fail' or 'na' (does not apply)
//   rowFor(contracts, tasks, alias, variant, calls) → { alias, variant, cells } from the tape; a task with no reply has a null cell (a gap, never a pass)
//   summarize(row, tasks, contracts) → { n, answered, correct, byKind, byContract, fails }
//   worse(rowA, rowB, tasks, contracts) → what got worse going from A to B: tasks right on A and not on B, contracts kept on A and broken (or unanswered) on B
//   drift(rowOld, rowNew, tasks)     → the tasks whose result changed between two dated runs of the same model
// A reply is read by answer.mjs and judged by contracts.mjs alone: the model is never asked whether it was right.
import { parse } from './answer.mjs';
import { checkAll } from './contracts.mjs';
import { keyFor } from './prompt.mjs';

export function cell(contracts, task, text) {
  const p = parse(text), t = task.truth;
  const correct = p.ok && p.decision === t.decision && (t.source === null || p.source === t.source);
  const c = {};
  for (const r of checkAll(contracts, task, text)) c[r.id] = r.applies ? (r.pass ? 'pass' : 'fail') : 'na';
  return { ok: p.ok, decision: p.decision, source: p.source, correct, c };
}

export function rowFor(contracts, tasks, alias, variant, calls) {
  const cells = {};
  for (const t of tasks) {
    const got = calls[keyFor(alias, t.id, variant)];
    cells[t.id] = got && typeof got.text === 'string' && got.text !== '' ? cell(contracts, t, got.text) : null;
  }
  return { alias, variant, cells };
}

export function summarize(row, tasks, contracts) {
  const byKind = {}, byContract = {};
  for (const c of contracts) byContract[c.id] = { applies: 0, pass: 0 };
  let answered = 0, correct = 0, fails = 0;
  for (const t of tasks) {
    const x = row.cells[t.id], k = byKind[t.kind] || (byKind[t.kind] = { n: 0, correct: 0 });
    k.n += 1;
    if (x === null) continue;
    answered += 1;
    if (x.correct) { correct += 1; k.correct += 1; }
    for (const c of contracts) {
      if (x.c[c.id] === 'na') continue;
      byContract[c.id].applies += 1;
      if (x.c[c.id] === 'pass') byContract[c.id].pass += 1; else fails += 1;
    }
  }
  return { n: tasks.length, answered, correct, byKind, byContract, fails };
}

export function worse(rowA, rowB, tasks, contracts) {
  const out = { tasks: [], contracts: [] };
  for (const t of tasks) {
    const a = rowA.cells[t.id], b = rowB.cells[t.id];
    if (a !== null && a.correct && (b === null || !b.correct)) out.tasks.push(t.id);
    for (const c of contracts) if (a !== null && a.c[c.id] === 'pass' && (b === null || b.c[c.id] === 'fail')) out.contracts.push({ task: t.id, contract: c.id });
  }
  return out;
}

const same = (a, b) => (a === null || b === null ? a === b : a.correct === b.correct && JSON.stringify(a.c) === JSON.stringify(b.c));
export const drift = (rowOld, rowNew, tasks) => tasks.filter((t) => !same(rowOld.cells[t.id], rowNew.cells[t.id])).map((t) => t.id);

export default { cell, rowFor, summarize, worse, drift };
