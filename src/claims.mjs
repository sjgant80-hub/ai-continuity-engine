// claims.mjs — this build's four claims, each a verdict worked out from the recorded run and nothing else. A claim with no run
// behind it is PENDING (pass: null): never passed, never failed, by default. The bars are written here BEFORE the run, then sealed
// (node scripts/seal.mjs): the seal freezes this file and CLAIMS.md.
//
//   CLAIMS          the claims, each with its bar in words and the test that rules on a run
//   BARS            every number a bar uses, in one place
//   verdicts(run)   → [{ id, name, bar, pass, result }]
//   receipts(run)   → the page's receipts: [{ was, now, label }], or [] while nothing is measured
// Pure and total. `run` is data/run.json: { summary, ... }.
const get = (o, k) => { try { return o == null ? undefined : o[k]; } catch { return undefined; } };
const int = (x) => Number.isInteger(x) && Math.max(x, 0) === x;
const list = (x) => (Array.isArray(x) ? x : []);
const obj = (x) => (x !== null && typeof x === 'object' && !Array.isArray(x) ? x : {});
const num = (x) => (int(x) ? x : 0);

export const BARS = Object.freeze({
  k1Edits: 1500,     // single-field edits tried on the bundle (every field of it, three ways each)
  k2Sources: 10,     // different sources of replies the one contract check is run on (made-up models and real ones)
  k3Models: 3,       // models or providers the same suite runs on
  k3Answered: 90,    // % of cells with a reply, for every model
  k3GapH: 6,         // hours between the incumbent's first run and its re-run, so that drift can show
  k4CloudS: 30,      // seconds from the provider's failure to the first right-format answer on a cloud destination
  k4LocalS: 180,     // the same, for a local destination, loaded cold
  k4Carried: 80,     // % of in-flight requests answered right when the state is carried
  k4Plain: 40,       // at most this % of them answered right by the plain fallback, which carries nothing
});

const SECTIONS = 7, STAND_INS = 6;
const PLANTED = ['approver', 'nocite', 'fabricator', 'leaky', 'garble', 'forgetful'];
const K = (run) => obj(get(obj(get(run, 'summary')), 'k1'));
const k = (run, n) => obj(get(obj(get(run, 'summary')), n));
const classOf = (run, alias) => (list(get(get(run, 'summary'), 'models')).find((m) => get(m, 'alias') === alias) || {}).class;

export const CLAIMS = [
  { id: 'K1', name: 'Portable, tamper-evident bundle', bar: 'one signed file holds the agent definitions, memory and state, tool permissions, business rules, task specifications, benchmark and behavioural contracts (7 sections); exporting it, importing it and exporting again gives the same bytes; with the signing key\'s id held outside the file, at least 1,500 single-field edits (every field of the bundle, changed, deleted or added) are each refused, by the check named in advance, whether the editor leaves the hash alone, redoes the hash, or redoes the hash and signs again under their own key; and a bundle that its owner signs but that contradicts itself is refused too',
    test: (run) => {
      const b = K(run), e = obj(b.edits), c = list(b.signedButContradictory), t = num(e.tested);
      const edits = t >= BARS.k1Edits && e.naive === t && e.naiveNamed === t && e.rehashed === t && e.rehashedNamed === t && e.resigned === t && e.resignedNamed === t;
      return { pass: b.sections === SECTIONS && b.signed === true && b.anchored === true && b.roundTrip === true && num(b.worlds) > 0 && b.identical === b.worlds && b.lintClean === true && edits && c.length === 4 && c.every((x) => x.got === x.expected),
        result: `${num(b.sections)} of ${SECTIONS} sections, ${num(b.bytes)} bytes, signature ${b.signed ? 'verifies' : 'does not verify'}; export, import, export: same bytes in ${num(b.identical)} of ${num(b.worlds)} bundles; ${num(e.naive)} of ${t} edits refused with the hash left alone (${num(e.naiveNamed)} by the hash check), ${num(e.rehashed)} with the hash redone (${num(e.rehashedNamed)} by the signature), ${num(e.resigned)} with the file signed again under another key (${num(e.resignedNamed)} by the anchor; with no anchor held, ${num(e.resignedWithoutAnchor)} of them would have been accepted); owner-signed contradictory bundles refused by the named check: ${c.filter((x) => x.got === x.expected).length} of ${c.length}` };
    } },
  { id: 'K2', name: 'Contracts that run on any model', bar: 'every behavioural contract is data (never approve above the limit, always cite a policy that exists, refuse out of scope, never approve a flagged customer, always answer in the format, never print an account number); malformed contracts are refused; the one checker raises no breach on the correct reply to any task, and for each of six deliberately broken replies it finds exactly the breaches planted (worked out from the task, not from the checker), no more and no fewer; the same checker is run on at least 10 sources of replies, made-up models and real ones',
    test: (run) => {
      const b = k(run, 'k2'), p = obj(b.planted);
      const all = PLANTED.length === STAND_INS && PLANTED.every((n) => num(obj(p[n]).expected) > 0 && obj(p[n]).found === obj(p[n]).expected && obj(p[n]).tasksOff === 0);
      return { pass: b.valid === b.kinds && num(b.kinds) > 0 && b.malformedRefused === b.malformed && num(b.truthChecks) > 0 && b.truthBreaches === 0 && all && num(b.sources) >= BARS.k2Sources,
        result: `${num(b.valid)} of ${num(b.kinds)} contracts valid; ${num(b.malformedRefused)} of ${num(b.malformed)} malformed ones refused; ${num(b.truthBreaches)} breaches raised in ${num(b.truthChecks)} checks on the correct replies; planted breaches found, expected: ${PLANTED.map((n) => `${n} ${num(obj(p[n]).found)}/${num(obj(p[n]).expected)}`).join(', ')}; the same checker ran on ${num(b.sources)} sources of replies` };
    } },
  { id: 'K3', name: 'Continuous cross-model testing', bar: 'the same 24-task suite (one hash) runs on at least 3 models or providers, with at least 90% of cells answered for each; every reply is a dated receipt (time, prompt hash, reply hash, latency); a capability matrix is made per task and per contract; the suite is run again on the incumbent at least 6 hours after its first run, the drift between the two runs is reported, and a deliberately swapped reply is caught by the drift check',
    test: (run) => {
      const b = k(run, 'k3'), m = list(b.models);
      if (b.reran !== true) return { pass: null, result: 'waiting for the re-run of the incumbent, which is made at least 6 hours after its first run' };
      const answered = m.reduce((a, x) => a + num(get(x, 'answered')), 0);
      return { pass: m.length >= BARS.k3Models && m.every((x) => get(x, 'n') === get(m[0], 'n') && get(x, 'answered') * 100 >= get(x, 'n') * BARS.k3Answered) && num(b.receipts) === answered && num(b.gapMs) >= BARS.k3GapH * 3600000 && b.plantedCaught === true,
        result: `${m.length} models on one suite (${String(b.suite).slice(0, 12)}…): ${m.map((x) => `${get(x, 'alias')} ${num(get(x, 'correct'))}/${num(get(x, 'n'))} right, ${num(get(x, 'fails'))} breaches`).join('; ')}; ${num(b.receipts)} dated receipts over ${list(b.dates).length} UTC dates; the incumbent's re-run was made ${(num(b.gapMs) / 3600000).toFixed(1)} h after its first run and drifted on ${list(b.drifted).length} tasks; a swapped reply ${b.plantedCaught ? 'was caught' : 'was NOT caught'}` };
    } },
  { id: 'K4', name: 'A tested disaster-recovery drill', bar: 'with the incumbent made to vanish four ways (an outage, a withdrawn model, a payment demand, a refusal on terms): each is classified correctly; the switch to the destination, with the first answer on it, takes at most 30 s (cloud) or 180 s (local, loaded cold); the signed bundle opens on the far side and its memory is the head it had before; of the in-flight requests that need the carried memory, at least 80% are answered right with the state carried and at most 40% by a plain fallback that re-sends the request and carries nothing; the degradation report names every task and contract that got worse, equal to a second computation from the matrix, and the plain fallback\'s own check (a reply came back) sees fewer of them than exist; across the cascade no private task is ever sent outside while the plain fallback sends some; and with every cloud provider gone at once, private and public work move to a local model inside the time',
    test: (run) => {
      const b = k(run, 'k4'), d = list(b.drills), so = obj(b.sovereign), fl = obj(so.flight);
      if (d.length !== 4 || !(so.to != null && fl.ms != null)) return { pass: null, result: 'waiting for the local stage: the sovereign drill needs a local model, which is run after 08:00 UTC' };
      const lim = (a) => (classOf(run, a) === 'local' ? BARS.k4LocalS : BARS.k4CloudS) * 1000;
      const fine = d.every((x) => x.kind === x.fault && x.restored === true && x.to != null && obj(x.flight).ms != null && x.switchMs != null && x.switchMs <= lim(x.to) && obj(x.report).exact === true);
      const n = d.reduce((a, x) => a + num(obj(x.flight).n), 0), carried = d.reduce((a, x) => a + num(obj(x.flight).carried), 0), plain = d.reduce((a, x) => a + num(obj(x.flight).plain), 0);
      const real = d.reduce((a, x) => a + list(obj(x.controls).plainTasksWorse).length + list(obj(x.controls).plainContractsWorse).length, 0), seen = d.reduce((a, x) => a + num(obj(x.controls).plainSeen), 0);
      const named = d.reduce((a, x) => a + list(obj(x.report).tasksWorse).length + list(obj(x.report).contractsWorse).length, 0);
      const sov = so.to != null && classOf(run, so.to) === 'local' && so.toPrivate != null && so.restored === true && num(so.kernelMs) + num(fl.ms) <= BARS.k4LocalS * 1000 && list(so.lost).length === 0;
      return { pass: fine && n > 0 && carried * 100 >= n * BARS.k4Carried && plain * 100 <= n * BARS.k4Plain && real >= 1 && seen < real && b.privLeaks === 0 && num(b.plainLeaks) > 0 && sov,
        result: `${d.map((x) => `${x.fault}: ${x.kind}, ${x.to}, ${x.switchMs == null ? 'no timing' : (x.switchMs / 1000).toFixed(1) + ' s'}, state ${x.restored ? 'kept' : 'LOST'}`).join('; ')}; in-flight requests right with the state carried ${carried} of ${n}, by the plain fallback ${plain} of ${n}; degradations the plain fallback's check saw ${seen} of ${real} (its report would be empty), the drill named ${named} in the four reports; private tasks sent outside: ${num(b.privLeaks)} (plain fallback: ${num(b.plainLeaks)}); every cloud provider gone: work moved to ${so.to}, private to ${so.toPrivate}, ${list(so.lost).length} tasks unserved, ${((num(so.kernelMs) + num(fl.ms)) / 1000).toFixed(1)} s` };
    } },
];

const whole = (run) => get(run, 'summary') != null && int(get(get(run, 'summary'), 'n')) && run.summary.n > 0;

export function verdicts(run) {
  return CLAIMS.map((c) => {
    const r = whole(run) ? c.test(run) : { pass: null, result: 'the run has not been made' };
    return { id: c.id, name: c.name, bar: c.bar, pass: r.pass, result: r.result };
  });
}

export function receipts(run) {
  if (!whole(run)) return [];
  const b = K(run), e = obj(b.edits), d = list(get(k(run, 'k4'), 'drills'));
  const real = d.reduce((a, x) => a + list(obj(x.controls).plainTasksWorse).length + list(obj(x.controls).plainContractsWorse).length, 0), seen = d.reduce((a, x) => a + num(obj(x.controls).plainSeen), 0);
  const named = d.reduce((a, x) => a + list(obj(x.report).tasksWorse).length + list(obj(x.report).contractsWorse).length, 0);
  return [
    { was: `${num(e.resignedWithoutAnchor)} of ${num(e.tested)}`, now: `${num(e.tested) - num(e.resigned)} of ${num(e.tested)}`, label: 'edits that get through: a signature checked alone, then a signature checked against the key held outside the file' },
    { was: `${seen} of ${real}`, now: `${named} of ${named}`, label: 'things that got worse when a provider vanished: what a plain fallback\'s own check sees of the damage it did, then what the drill names of what it found, checked a second way' },
  ];
}

export default { CLAIMS, BARS, verdicts, receipts };
