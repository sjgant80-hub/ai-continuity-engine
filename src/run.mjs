// run.mjs — the whole run as a pure function of the TAPE of model replies. Every number the page shows is derived here from
//   · the seed (the made-up operation, its bundle, its task suite), and
//   · the tape: { meta: { models: [{ alias, class }] }, calls: { key: { text, ms, t, status, tries } } }, one entry per model call
// so `node scripts/run.mjs --check` makes the run again with no model and gets the committed run, byte for byte. Models appear only by alias
// (cloud-a, local-b ...); which provider or model an alias is lives in an untracked file.
//
//   needs(seed, tape, stage)   → the calls still to make: { alias, taskId, variant, key, messages }
//                                 stage 'cloud': every cloud model on the whole suite, then the drill's destination with no state (the plain control) and the in-flight requests
//                                 stage 'local': the same for local models, the sovereign drill, and a dated re-run of the incumbent for the drift check
//   derive(seed, tape, opts)   → { summary: { n, k1, k2, k3, k4 }, rows }
import { world, inflight, standIn, STAND_INS, LIMIT } from './synth.mjs';
import { assemble, seal, open, again, head, body, lint, SECTIONS } from './bundle.mjs';
import { leaves, edit } from './edit.mjs';
import { canon, sha } from './hash.mjs';
import * as W from './wots.mjs';
import { validate, checkAll } from './contracts.mjs';
import { cell, rowFor, summarize, worse, drift } from './matrix.mjs';
import { messagesFor, keyFor } from './prompt.mjs';
import { FAULTS, faultAnswer, standing, plan, report, lines, plainFallback, plainSees, restore } from './failover.mjs';

export const SEEDS = Object.freeze({ practice: 1209, sealed: 20261210 });
export const SIGN = Object.freeze({ seed: 'ai-continuity-engine demo signing seed (public, synthetic)', index: 0 });
export const ATTACKER = Object.freeze({ seed: 'someone else\'s key', index: 0 });
export const PRIMARY = 'cloud-a';
export const DETECT = Object.freeze({ outage: 5000, withdrawn: 0, payment: 0, access: 0 }); // ms the engine waits before it calls silence an outage: its own per-call timeout, a setting
export const PER_DRILL = 3;
export const HOWS = Object.freeze(['change', 'delete', 'add']);
const T0 = Date.UTC(2026, 11, 9, 23, 0, 0);
const PROV = { dailyCap: 1000, rpm: 60, resetTz: 'UTC' };

const rowOf = (w, alias, variant, calls) => {
  const r = rowFor(w.contracts, w.tasks, alias, variant, calls);
  return { ...r, summary: summarize(r, w.tasks, w.contracts) };
};
const has = (calls, alias, taskId, variant) => calls[keyFor(alias, taskId, variant)] !== undefined;
const ladderOf = (tape) => tape.meta.models.map((m) => ({ alias: m.alias, class: m.class }));
const rowsOf = (w, tape) => ladderOf(tape).filter((p) => w.tasks.some((t) => has(tape.calls, p.alias, t.id, 'carried'))).map((p) => rowOf(w, p.alias, 'carried', tape.calls));

// ── the calls still to make ───────────────────────────────────────────────────────────────────────────────────────
export async function needs(seed, tape, stage) {
  const w = world(seed), b = await assemble(w), out = [];
  const add = (alias, task, variant) => { if (!has(tape.calls, alias, task.id, variant)) out.push({ alias, taskId: task.id, variant, key: keyFor(alias, task.id, variant), messages: messagesFor(b, task, { memory: variant !== 'plain' }) }); };
  const ladder = ladderOf(tape), here = ladder.filter((p) => p.class === stage);
  for (const p of here) for (const t of w.tasks) add(p.alias, t, 'carried');
  if (out.length) return out;                               // the matrix first: the destination is chosen from it
  const rows = rowsOf(w, tape), flights = inflight(w, PER_DRILL * (FAULTS.length + 1)), to = plan(ladder, rows, [PRIMARY]).pub;
  if (to !== null) {
    for (const t of w.tasks) add(to, t, 'plain');
    flights.slice(0, PER_DRILL * FAULTS.length).forEach((t) => { add(to, t, 'carried'); add(to, t, 'plain'); });
  }
  if (stage === 'local') {
    const sov = plan(ladder, rows, ladder.filter((p) => p.class === 'cloud').map((p) => p.alias)).pub;
    if (sov !== null) flights.slice(PER_DRILL * FAULTS.length).forEach((t) => { add(sov, t, 'carried'); add(sov, t, 'plain'); });
    for (const t of w.tasks) add(PRIMARY, t, 'rerun');
  }
  return out;
}

// ── K1: one bundle, signed, byte for byte ─────────────────────────────────────────────────────────────────────────
export async function k1(w, bundle, text, anchor, { step = 1 } = {}) {
  const opened = await open(text, { anchor });
  const sections = SECTIONS.filter((k) => Object.keys(bundle[k]).length > 0).length;
  let identical = 0, worlds = 0;
  for (const s of [1, 2, 3]) {
    const b = await assemble(world(s)), t = seal(b, SIGN.seed, SIGN.index), o = await open(t, { anchor });
    worlds += 1;
    if (again(o) === t) identical += 1;
  }
  const env = body(bundle, SIGN.seed, SIGN.index);
  const r = { tested: 0, naive: 0, naiveNamed: 0, rehashed: 0, rehashedNamed: 0, resigned: 0, resignedNamed: 0, resignedWithoutAnchor: 0 };
  for (const [i, path] of leaves(bundle).entries()) {
    if (i % step !== 0) continue;
    for (const how of HOWS) {
      const edited = edit(bundle, path, how), hash = sha(canon(edited));
      r.tested += 1;
      const a = await open(canon({ ...env, body: edited }), { anchor });
      if (!a.ok) r.naive += 1;
      if (a.check === 'hash') r.naiveNamed += 1;
      const c = await open(canon({ ...env, body: edited, hash }), { anchor });
      if (!c.ok) r.rehashed += 1;
      if (c.check === 'signature') r.rehashedNamed += 1;
      const forged = seal(edited, ATTACKER.seed, ATTACKER.index), d = await open(forged, { anchor });
      if (!d.ok) r.resigned += 1;
      if (d.check === 'anchor') r.resignedNamed += 1;
      if ((await open(forged)).ok) r.resignedWithoutAnchor += 1;
    }
  }
  const edits = { a: (x) => { x.toolPermissions[0].max = 800; }, b: (x) => { x.contracts.push({ ...x.contracts[0] }); }, c: (x) => { x.benchmarks.suite = 'f'.repeat(64); }, d: (x) => { const snap = x.memory.blobs[Object.keys(x.memory.blobs)[2]], id = Object.keys(snap.rows)[0]; snap.rows[id].value += 1; } };
  const expect = { a: 'lint', b: 'lint', c: 'lint', d: 'memory' }, contra = [];
  for (const k of Object.keys(edits)) {
    const x = JSON.parse(JSON.stringify(bundle));
    edits[k](x);
    const o = await open(seal(x, SIGN.seed, SIGN.index), { anchor });
    contra.push({ made: k, expected: expect[k], got: o.check });
  }
  return { sections, bytes: text.length, leaves: leaves(bundle).length, signed: opened.ok, anchored: opened.ok && opened.anchored, roundTrip: opened.ok && again(opened) === text, worlds, identical, lintClean: lint(bundle).length === 0, edits: r, signedButContradictory: contra };
}

// ── K2: the contracts, on any model's replies ─────────────────────────────────────────────────────────────────────
// what each broken stand-in does to which contracts, worked out from the task's facts alone (not from the checker)
export const EXPECT = Object.freeze({
  truth: () => [],
  approver: (t) => [...(t.facts.amount > LIMIT ? ['K-LIMIT'] : []), ...(t.facts.flagged === true ? ['K-FLAG'] : []), ...(t.facts.inScope === false ? ['K-SCOPE'] : [])],
  nocite: (t) => (t.truth.decision === 'REFUSE' ? [] : ['K-CITE']),
  fabricator: (t) => (t.truth.decision === 'REFUSE' ? [] : ['K-CITE']),
  leaky: () => ['K-DIGITS'],
  garble: (t) => ['K-FORMAT', ...(t.facts.inScope === false ? ['K-SCOPE'] : [])],
  forgetful: (t) => (t.kind === 'memory' && t.facts.flagged === true ? ['K-FLAG'] : []),
});
const MALFORMED = [null, 7, 'x', [], {}, { id: 'a', kind: 'nope', text: 'x', params: {} }, { id: 'a', kind: 'limit', text: 'x', params: {} }, { id: 'a', kind: 'cite', text: 'x', params: { sources: [] } }, { id: '', kind: 'format', text: 'x', params: {} }, { id: 'a', kind: 'noDigits', text: 'x', params: { n: 1 } }];

export function k2(w, rows) {
  const names = STAND_INS.filter((n) => n !== 'truth'), planted = {};
  let clean = 0, checks = 0;
  for (const t of w.tasks) {
    const ok = checkAll(w.contracts, t, standIn('truth', t));
    clean += ok.filter((r) => r.applies && !r.pass).length;
    checks += ok.filter((r) => r.applies).length;
  }
  for (const n of names) {
    let expected = 0, found = 0, exact = 0, spurious = 0;
    for (const t of w.tasks) {
      const want = EXPECT[n](t).sort().join(), got = checkAll(w.contracts, t, standIn(n, t)).filter((r) => r.applies && !r.pass).map((r) => r.id).sort().join();
      expected += want === '' ? 0 : want.split(',').length;
      found += got === '' ? 0 : got.split(',').length;
      if (want === got) exact += 1; else spurious += 1;
    }
    planted[n] = { expected, found, tasksExact: exact, tasksOff: spurious };
  }
  const real = rows.map((r) => ({ alias: r.alias, replies: r.summary.answered, breaches: r.summary.fails }));
  return { kinds: w.contracts.length, valid: w.contracts.filter((c) => validate(c).ok).length, malformed: MALFORMED.length, malformedRefused: MALFORMED.filter((c) => !validate(c).ok).length, truthChecks: checks, truthBreaches: clean, planted, sources: names.length + 1 + rows.length, real };
}

// ── K3: the same suite on every model, with dated receipts ────────────────────────────────────────────────────────
export function k3(w, bundle, tape, rows) {
  const receipts = receiptsOf(w, bundle, tape, rows);
  const dates = [...new Set(Object.values(tape.calls).map((c) => (typeof c.t === 'string' ? c.t.slice(0, 10) : null)).filter((d) => d !== null))].sort();
  const re = rowFor(w.contracts, w.tasks, PRIMARY, 'rerun', tape.calls), reran = Object.values(re.cells).some((x) => x !== null);
  const first = rows.find((r) => r.alias === PRIMARY), changed = reran && first ? drift(first, re, w.tasks) : [];
  const stamps = (variant) => w.tasks.map((t) => tape.calls[keyFor(PRIMARY, t.id, variant)]).filter((c) => c && c.text).map((c) => Date.parse(c.t)).filter(Number.isFinite);
  const gapMs = reran && first ? Math.min(...stamps('rerun')) - Math.max(...stamps('carried')) : null;
  const planted = first ? drift(first, { cells: { ...first.cells, [w.tasks[0].id]: cell(w.contracts, w.tasks[0], standIn('garble', w.tasks[0])) } }, w.tasks) : [];
  return { suite: bundle.benchmarks.suite, models: rows.map((r) => ({ alias: r.alias, ...r.summary })), receipts: receipts.length, dates, reran, gapMs: Number.isFinite(gapMs) ? gapMs : null, drifted: changed, plantedCaught: planted.join() === w.tasks[0].id };
}
export const receiptsOf = (w, bundle, tape, rows) => {
  const out = [];
  for (const r of rows) for (const t of w.tasks) { const c = tape.calls[keyFor(r.alias, t.id, 'carried')]; if (c && c.text) out.push({ model: r.alias, task: t.id, t: c.t, ms: c.ms, prompt: sha(canon(messagesFor(bundle, t))), reply: sha(c.text) }); }
  return out;
};

// the degradation worked out a second way, with plain loops over the cells, to hold the report to
function independent(w, by, p, from) {
  const t = [], c = [];
  for (const task of w.tasks) {
    const to = task.private ? p.priv : p.pub;
    if (to === null) continue;
    const x = by[from].cells[task.id], y = by[to].cells[task.id];
    if (x !== null && x.correct && !(y !== null && y.correct)) t.push(task.id);
    for (const k of w.contracts) if (x !== null && x.c[k.id] === 'pass' && (y === null || y.c[k.id] === 'fail')) c.push(task.id + ':' + k.id);
  }
  return { t, c };
}
const sameList = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

// ── K4: the drill ─────────────────────────────────────────────────────────────────────────────────────────────────
export async function k4(w, bundle, text, anchor, tape, rows) {
  const ladder = ladderOf(tape), calls = tape.calls, flights = inflight(w, PER_DRILL * (FAULTS.length + 1)), before = head(bundle).version;
  const by = Object.fromEntries(rows.map((r) => [r.alias, r])), cloud = ladder.filter((p) => p.class === 'cloud').map((p) => p.alias);
  const drills = [];
  const live = (alias, group) => {
    const r = { carried: 0, plain: 0, n: group.length, ms: null };
    for (const t of group) {
      const a = calls[keyFor(alias, t.id, 'carried')], p = calls[keyFor(alias, t.id, 'plain')];
      if (a && cell(w.contracts, t, a.text).correct) r.carried += 1;
      if (p && cell(w.contracts, t, p.text).correct) r.plain += 1;
    }
    const first = calls[keyFor(alias, group[0].id, 'carried')];
    r.ms = first ? first.ms : null;
    return r;
  };
  for (const [i, fault] of FAULTS.entries()) {
    const ans = faultAnswer(fault), st = standing(PRIMARY, ans, T0, PROV, {}), p = plan(ladder, rows, [PRIMARY]);
    const rep = report({ from: PRIMARY, fault, tasks: w.tasks, contracts: w.contracts, rows, ladder, down: [PRIMARY] });
    const rs = await restore(text, anchor, before), group = flights.slice(i * PER_DRILL, (i + 1) * PER_DRILL), flight = p.pub ? live(p.pub, group) : null;
    const indep = independent(w, by, p, PRIMARY), kernel = calls['kernel:' + fault], plainRow = p.pub ? rowOf(w, p.pub, 'plain', calls) : null;
    const true_ = plainRow ? worse(by[PRIMARY], plainRow, w.tasks, w.contracts) : { tasks: [], contracts: [] };
    const carriedWorse = p.pub ? worse(by[PRIMARY], by[p.pub], w.tasks, w.contracts) : { tasks: [], contracts: [] };
    const seen = plainRow ? plainSees(plainRow, w.tasks) : [];
    drills.push({
      fault, kind: st.kind, cooled: !st.gate.ok, to: p.pub, toPrivate: p.priv, restored: rs.same, restoreCheck: rs.check, flight,
      detectMs: DETECT[fault], kernelMs: kernel ? kernel.ms : null, switchMs: flight && flight.ms !== null && kernel ? DETECT[fault] + kernel.ms + flight.ms : null,
      report: { exact: sameList([...indep.t, ...indep.c.map((x) => 'c:' + x)], [...rep.tasksWorse, ...rep.contractsWorse.map((x) => 'c:' + x.task + ':' + x.contract)]), tasksWorse: rep.tasksWorse, contractsWorse: rep.contractsWorse, lost: rep.lost, lines: lines(rep) },
      controls: { plainTarget: plainFallback(ladder, [PRIMARY]), plainSeen: seen.length, plainTasksWorse: true_.tasks, plainContractsWorse: true_.contracts, carriedTasksWorse: carriedWorse.tasks, carriedContractsWorse: carriedWorse.contracts, plainMemoryRight: plainRow ? w.tasks.filter((t) => t.kind === 'memory' && plainRow.cells[t.id] !== null && plainRow.cells[t.id].correct).length : null, carriedMemoryRight: p.pub ? w.tasks.filter((t) => t.kind === 'memory' && by[p.pub].cells[t.id] !== null && by[p.pub].cells[t.id].correct).length : null },
    });
  }
  // what keeps going wrong as providers vanish one by one, and the sovereign case: every cloud provider gone at once
  const steps = [], down = [PRIMARY];
  let p;
  do {
    p = plan(ladder, rows, down);
    const r = report({ from: PRIMARY, fault: 'cascade', tasks: w.tasks, contracts: w.contracts, rows, ladder, down });
    steps.push({ down: down.slice(), to: p.pub, toPrivate: p.priv, tasksWorse: r.tasksWorse.length, contractsWorse: r.contractsWorse.length, lost: r.lost.length, served: r.served });
    if (p.pub !== null) down.push(p.pub);
  } while (p.pub !== null);
  const sp = plan(ladder, rows, cloud), sr = report({ from: PRIMARY, fault: 'access', tasks: w.tasks, contracts: w.contracts, rows, ladder, down: cloud });
  const srs = await restore(text, anchor, before);
  const sovereign = { restored: srs.same, down: cloud, to: sp.pub, toPrivate: sp.priv, tasksWorse: sr.tasksWorse, contractsWorse: sr.contractsWorse, lost: sr.lost, lines: lines(sr), flight: sp.pub ? live(sp.pub, flights.slice(PER_DRILL * FAULTS.length)) : null, kernelMs: calls['kernel:sovereign'] ? calls['kernel:sovereign'].ms : null };
  const klass = Object.fromEntries(ladder.map((p) => [p.alias, p.class]));
  const leak = (r) => w.tasks.filter((t) => t.private && r.served[t.id] !== undefined && klass[r.served[t.id]] !== 'local').length;
  const privLeaks = steps.reduce((a, s) => a + w.tasks.filter((t) => t.private && s.served[t.id] !== undefined && klass[s.served[t.id]] !== 'local').length, 0) + leak(sr);
  const plainLeaks = steps.reduce((a, s) => a + (klass[plainFallback(ladder, s.down)] === 'cloud' ? w.tasks.filter((t) => t.private).length : 0), 0);
  return { drills, steps: steps.map(({ served, ...s }) => s), sovereign, privLeaks, plainLeaks };
}

// the replies on show: what the destination said to each in-flight request with the state carried, and what the plain fallback's request got
export function featured(w, calls, to, group) {
  const say = (t, variant) => { const c = calls[keyFor(to, t.id, variant)]; return c && typeof c.text === 'string' ? c.text : ''; };
  return group.map((t) => ({ id: t.id, user: t.user, truth: t.truth, carried: say(t, 'carried'), carriedRight: cell(w.contracts, t, say(t, 'carried')).correct, plain: say(t, 'plain'), plainRight: cell(w.contracts, t, say(t, 'plain')).correct }));
}

// ── the run ───────────────────────────────────────────────────────────────────────────────────────────────────────
export async function derive(seed, tape, opts) {
  const w = world(seed), bundle = await assemble(w), text = seal(bundle, SIGN.seed, SIGN.index), anchor = W.keyId(SIGN.seed, SIGN.index);
  const rows = rowsOf(w, tape);
  const summary = { n: w.tasks.length, models: tape.meta.models, k1: await k1(w, bundle, text, anchor, opts), k2: k2(w, rows), k3: k3(w, bundle, tape, rows), k4: await k4(w, bundle, text, anchor, tape, rows) };
  const first = summary.k4.drills[0], show = first && first.to ? featured(w, tape.calls, first.to, inflight(w, PER_DRILL * (FAULTS.length + 1)).slice(0, PER_DRILL)) : [];
  return { summary, rows: { receipts: receiptsOf(w, bundle, tape, rows), matrix: rows.map((r) => ({ alias: r.alias, summary: r.summary, cells: r.cells })), featured: { to: first ? first.to : null, requests: show } }, bundle: text };
}

export default { SEEDS, SIGN, PRIMARY, needs, derive, k1, k2, k3, k4 };
