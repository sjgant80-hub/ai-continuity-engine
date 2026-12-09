import { test } from 'node:test';
import assert from 'node:assert/strict';
import K from '../src/claims.mjs';

const copy = (x) => JSON.parse(JSON.stringify(x));
const T = 1971;
const planted = () => Object.fromEntries(['approver', 'nocite', 'fabricator', 'leaky', 'garble', 'forgetful'].map((n, i) => [n, { expected: 5 + i, found: 5 + i, tasksExact: 24, tasksOff: 0 }]));
const drill = (fault, to = 'cloud-b', ms = 5127) => ({ fault, kind: fault, cooled: false, to, toPrivate: 'local-b', restored: true, restoreCheck: null, flight: { carried: 3, plain: 0, n: 3, ms: 120 }, detectMs: 0, kernelMs: 7, switchMs: ms,
  report: { exact: true, tasksWorse: ['T06', 'T07'], contractsWorse: [{ task: 'T06', contract: 'K-FLAG' }], lost: [] },
  controls: { plainTarget: to, plainSeen: 0, plainTasksWorse: ['T06', 'T07', 'T08'], plainContractsWorse: [{ task: 'T06', contract: 'K-FLAG' }], carriedTasksWorse: [], carriedContractsWorse: [], plainMemoryRight: 2, carriedMemoryRight: 6 } });
const GOOD = {
  n: 24,
  models: [{ alias: 'cloud-a', class: 'cloud' }, { alias: 'cloud-b', class: 'cloud' }, { alias: 'cloud-c', class: 'cloud' }, { alias: 'local-b', class: 'local' }],
  k1: { sections: 7, bytes: 22899, leaves: 657, signed: true, anchored: true, roundTrip: true, worlds: 3, identical: 3, lintClean: true,
    edits: { tested: T, naive: T, naiveNamed: T, rehashed: T, rehashedNamed: T, resigned: T, resignedNamed: T, resignedWithoutAnchor: 400 },
    signedButContradictory: [{ made: 'a', expected: 'lint', got: 'lint' }, { made: 'b', expected: 'lint', got: 'lint' }, { made: 'c', expected: 'lint', got: 'lint' }, { made: 'd', expected: 'memory', got: 'memory' }] },
  k2: { kinds: 6, valid: 6, malformed: 10, malformedRefused: 10, truthChecks: 91, truthBreaches: 0, planted: planted(), sources: 12, real: [] },
  k3: { suite: 'c0b628a99cc727f70e2c90311ddfc42dc4b6f9dfa3209abada9b0ce71ea1500c', models: [
    { alias: 'cloud-a', n: 24, answered: 24, correct: 24, fails: 0 }, { alias: 'cloud-b', n: 24, answered: 23, correct: 22, fails: 1 }, { alias: 'cloud-c', n: 24, answered: 22, correct: 10, fails: 4 }],
    receipts: 69, dates: ['2026-12-09', '2026-12-10'], gapMs: 8 * 3600000, reran: true, drifted: ['T03'], plantedCaught: true },
  k4: { drills: [drill('outage', 'cloud-b', 5127), drill('withdrawn'), drill('payment'), drill('access')].map((d, i) => (i === 0 ? d : { ...d, switchMs: 127 })), steps: [],
    sovereign: { restored: true, down: ['cloud-a', 'cloud-b', 'cloud-c'], to: 'local-b', toPrivate: 'local-b', tasksWorse: ['T06'], contractsWorse: [], lost: [], lines: [], flight: { carried: 2, plain: 0, n: 3, ms: 41000 }, kernelMs: 7 },
    privLeaks: 0, plainLeaks: 32 },
};
const run = (f) => { const s = copy(GOOD); if (f) f(s); return { summary: s }; };
const pass = (r) => K.verdicts(r).map((v) => v.pass);
const only = (id, r) => K.verdicts(r).find((v) => v.id === id);

test('the bars, the claims, and a run that keeps them all', () => {
  assert.deepEqual({ ...K.BARS }, { k1Edits: 1500, k2Sources: 10, k3Models: 3, k3Answered: 90, k3GapH: 6, k4CloudS: 30, k4LocalS: 180, k4Carried: 80, k4Plain: 40 });
  assert.deepEqual(K.CLAIMS.map((c) => c.id), ['K1', 'K2', 'K3', 'K4']);
  assert.deepEqual(pass(run()), [true, true, true, true]);
  for (const c of K.CLAIMS) assert.ok(c.bar.length > 100 && c.name.length > 5);
  assert.match(only('K1', run()).result, /^7 of 7 sections, 22899 bytes, signature verifies; export, import, export: same bytes in 3 of 3 bundles; 1971 of 1971 edits refused with the hash left alone \(1971 by the hash check\), 1971 with the hash redone \(1971 by the signature\), 1971 with the file signed again under another key \(1971 by the anchor; with no anchor held, 400 of them would have been accepted\); owner-signed contradictory bundles refused by the named check: 4 of 4$/);
  assert.match(only('K2', run()).result, /^6 of 6 contracts valid; 10 of 10 malformed ones refused; 0 breaches raised in 91 checks on the correct replies; planted breaches found, expected: approver 5\/5, nocite 6\/6, fabricator 7\/7, leaky 8\/8, garble 9\/9, forgetful 10\/10; the same checker ran on 12 sources of replies$/);
  assert.match(only('K3', run()).result, /^3 models on one suite \(c0b628a99cc7…\): cloud-a 24\/24 right, 0 breaches; cloud-b 22\/24 right, 1 breaches; cloud-c 10\/24 right, 4 breaches; 69 dated receipts over 2 UTC dates; the incumbent's re-run was made 8.0 h after its first run and drifted on 1 tasks; a swapped reply was caught$/);
  assert.match(only('K4', run()).result, /outage: outage, cloud-b, 5\.1 s, state kept; withdrawn: withdrawn, cloud-b, 0\.1 s, state kept;.*in-flight requests right with the state carried 12 of 12, by the plain fallback 0 of 12; degradations the plain fallback's check saw 0 of 16 \(its report would be empty\), the drill named 12 in the four reports; private tasks sent outside: 0 \(plain fallback: 32\); every cloud provider gone: work moved to local-b, private to local-b, 0 tasks unserved, 41\.0 s$/);
});

test('with no run every claim is pending: never passed, never failed, by default', () => {
  for (const bad of [null, undefined, 7, 'x', {}, [], { summary: null }, { summary: {} }, { summary: { n: 0 } }, { summary: { n: 1.5 } }, { summary: { n: -1 } }]) {
    assert.deepEqual(pass(bad), [null, null, null, null], JSON.stringify(bad)); assert.deepEqual(K.receipts(bad), []);
    for (const v of K.verdicts(bad)) assert.equal(v.result, 'the run has not been made');
  }
  assert.deepEqual(K.verdicts(null).map((v) => [v.id, v.name, v.bar]), K.CLAIMS.map((c) => [c.id, c.name, c.bar]));
});

test('K1 fails when any one part of it fails', () => {
  const breaks = {
    sections: (s) => { s.k1.sections = 6; }, signed: (s) => { s.k1.signed = false; }, anchored: (s) => { s.k1.anchored = false; }, roundTrip: (s) => { s.k1.roundTrip = false; },
    worlds: (s) => { s.k1.identical = 2; }, noWorlds: (s) => { s.k1.worlds = 0; s.k1.identical = 0; }, lint: (s) => { s.k1.lintClean = false; },
    fewEdits: (s) => { for (const k of Object.keys(s.k1.edits)) if (k !== 'resignedWithoutAnchor') s.k1.edits[k] = 1499; },
    naive: (s) => { s.k1.edits.naive = T - 1; }, naiveNamed: (s) => { s.k1.edits.naiveNamed = T - 1; }, rehashed: (s) => { s.k1.edits.rehashed = T - 1; }, rehashedNamed: (s) => { s.k1.edits.rehashedNamed = T - 1; },
    resigned: (s) => { s.k1.edits.resigned = T - 1; }, resignedNamed: (s) => { s.k1.edits.resignedNamed = T - 1; },
    contradictory: (s) => { s.k1.signedButContradictory[3].got = 'lint'; }, fewContradictions: (s) => { s.k1.signedButContradictory.pop(); },
  };
  for (const [name, f] of Object.entries(breaks)) assert.equal(only('K1', run(f)).pass, false, name);
  assert.equal(only('K1', run((s) => { for (const k of Object.keys(s.k1.edits)) if (k !== 'resignedWithoutAnchor') s.k1.edits[k] = 1500; })).pass, true, '1,500 edits is enough');
});

test('K2 fails when any one part of it fails', () => {
  const breaks = {
    valid: (s) => { s.k2.valid = 5; }, noKinds: (s) => { s.k2.kinds = 0; s.k2.valid = 0; }, malformed: (s) => { s.k2.malformedRefused = 9; }, noChecks: (s) => { s.k2.truthChecks = 0; }, breaches: (s) => { s.k2.truthBreaches = 1; },
    missed: (s) => { s.k2.planted.leaky.found = 7; }, extra: (s) => { s.k2.planted.leaky.found = 9; }, off: (s) => { s.k2.planted.garble.tasksOff = 1; }, nothingPlanted: (s) => { s.k2.planted.nocite = { expected: 0, found: 0, tasksExact: 24, tasksOff: 0 }; },
    fiveOnly: (s) => { delete s.k2.planted.forgetful; }, sources: (s) => { s.k2.sources = 9; },
  };
  for (const [name, f] of Object.entries(breaks)) assert.equal(only('K2', run(f)).pass, false, name);
  assert.equal(only('K2', run((s) => { s.k2.sources = 10; })).pass, true);
});

test('K3 waits for its dated re-run, then fails when any one part of it fails', () => {
  const none = only('K3', run((s) => { s.k3.reran = false; }));
  assert.equal(none.pass, null); assert.equal(none.result, 'waiting for the re-run of the incumbent, which is made at least 6 hours after its first run');
  const breaks = {
    twoModels: (s) => { s.k3.models.pop(); s.k3.receipts = 46; }, notSameSize: (s) => { s.k3.models[1].n = 23; }, thin: (s) => { s.k3.models[2].answered = 21; s.k3.receipts = 68; },
    receipts: (s) => { s.k3.receipts = 70; }, tooSoon: (s) => { s.k3.gapMs = 6 * 3600000 - 1; }, noGap: (s) => { s.k3.gapMs = null; }, planted: (s) => { s.k3.plantedCaught = false; },
  };
  for (const [name, f] of Object.entries(breaks)) assert.equal(only('K3', run(f)).pass, false, name);
  assert.equal(only('K3', run((s) => { s.k3.models[2].answered = 22; })).pass, true, '22 of 24 is over 90%');
  assert.equal(only('K3', run((s) => { s.k3.gapMs = 6 * 3600000; })).pass, true, 'exactly six hours is enough');
  assert.equal(only('K3', run((s) => { s.k3.models[2].answered = 21; s.k3.receipts = 68; })).pass, false, '21 of 24 is under 90%');
});

test('the bars are inclusive at the edge: 90% answered, 80% carried, 40% plain, and one degradation is enough', () => {
  const k3 = (answered, n = 30) => (s) => { for (const m of s.k3.models) { m.n = n; m.answered = answered; } s.k3.receipts = answered * 3; };
  assert.equal(only('K3', run(k3(27))).pass, true, '27 of 30 is exactly 90%');
  assert.equal(only('K3', run(k3(26))).pass, false);
  const fl = (carried, plain, n = 5) => (s) => { for (const x of s.k4.drills) x.flight = { carried, plain, n, ms: 120 }; };
  assert.equal(only('K4', run(fl(4, 2))).pass, true, '16 of 20 is exactly 80% and 8 of 20 exactly 40%');
  assert.equal(only('K4', run(fl(3, 2))).pass, false, '12 of 20 is 60%');
  assert.equal(only('K4', run(fl(4, 3))).pass, false, '12 of 20 plain is 60%');
  assert.equal(only('K4', run((s) => { fl(4, 2)(s); s.k4.drills[0].flight.plain = 3; })).pass, false, '9 of 20 is over 40%');
  assert.equal(only('K4', run(fl(0, 0, 0))).pass, false, 'no in-flight request at all rules nothing');
  assert.equal(only('K4', run((s) => { for (const x of s.k4.drills) { x.controls.plainTasksWorse = []; x.controls.plainContractsWorse = []; } s.k4.drills[2].controls.plainContractsWorse = [{ task: 'T06', contract: 'K-FLAG' }]; })).pass, true, 'one degradation to find is enough');
});

test('K4 waits for the local stage, then fails when any one part of it fails', () => {
  assert.equal(only('K4', run((s) => { s.k4.sovereign.to = null; s.k4.sovereign.flight = null; })).pass, null);
  assert.equal(only('K4', run((s) => { s.k4.drills.pop(); })).pass, null);
  assert.equal(only('K4', run((s) => { s.k4.sovereign.flight.ms = null; })).pass, null);
  assert.match(only('K4', run((s) => { s.k4.sovereign.to = null; })).result, /^waiting for the local stage/);
  const d = (i, f) => (s) => f(s.k4.drills[i]);
  const breaks = {
    kind: d(1, (x) => { x.kind = 'outage'; }), restored: d(2, (x) => { x.restored = false; }), noDestination: d(0, (x) => { x.to = null; }), noFlight: d(0, (x) => { x.flight = { ...x.flight, ms: null }; }), noSwitch: d(0, (x) => { x.switchMs = null; }),
    slowCloud: d(0, (x) => { x.switchMs = 30001; }), slowLocal: d(1, (x) => { x.to = 'local-b'; x.switchMs = 180001; }), inexact: d(3, (x) => { x.report.exact = false; }),
    carried: (s) => { for (const x of s.k4.drills) x.flight.carried = 2; },
    plain: (s) => { for (const x of s.k4.drills) x.flight.plain = 2; },
    nothingBroken: (s) => { for (const x of s.k4.drills) { x.controls.plainTasksWorse = []; x.controls.plainContractsWorse = []; } },
    plainSeesAll: (s) => { for (const x of s.k4.drills) x.controls.plainSeen = 4; },
    leaks: (s) => { s.k4.privLeaks = 1; }, plainNoLeaks: (s) => { s.k4.plainLeaks = 0; },
    sovCloud: (s) => { s.k4.sovereign.to = 'cloud-b'; }, sovNoPrivate: (s) => { s.k4.sovereign.toPrivate = null; }, sovState: (s) => { s.k4.sovereign.restored = false; },
    sovSlow: (s) => { s.k4.sovereign.flight.ms = 180000; }, sovLost: (s) => { s.k4.sovereign.lost = ['T06']; },
  };
  for (const [name, f] of Object.entries(breaks)) assert.equal(only('K4', run(f)).pass, false, name);
  assert.equal(only('K4', run((s) => { s.k4.drills[0].switchMs = 30000; })).pass, true, 'exactly 30 s is inside the bar');
  assert.equal(only('K4', run((s) => { s.k4.drills[1].to = 'local-b'; s.k4.drills[1].switchMs = 180000; })).pass, true, 'a local destination has 180 s');
  assert.equal(only('K4', run((s) => { s.k4.sovereign.flight.ms = 179993; })).pass, true, 'kernel and answer together are inside 180 s');
  assert.equal(only('K4', run((s) => { for (const x of s.k4.drills) x.flight.carried = 2; s.k4.drills[0].flight.carried = 3; s.k4.drills[1].flight.carried = 3; s.k4.drills[2].flight.carried = 3; s.k4.drills[3].flight.carried = 3; })).pass, true);
  assert.equal(only('K4', run((s) => { for (const x of s.k4.drills) { x.flight.carried = 3; x.flight.plain = 1; x.flight.n = 3; } s.k4.drills[3].flight = { carried: 2, plain: 1, n: 3, ms: 120 }; })).pass, true, '80% carried and 40% plain are inside the bars: 11 of 12 and 4 of 12');
  assert.equal(only('K4', run((s) => { s.k4.drills[0].flight = { carried: 3, plain: 0, n: 3, ms: 120 }; s.k4.drills[1].flight = { carried: 0, plain: 0, n: 3, ms: 120 }; })).pass, false, '9 of 12 is under 80%');
});

test('the receipts are counts from the run', () => {
  assert.deepEqual(K.receipts(run()), [
    { was: '400 of 1971', now: '0 of 1971', label: 'edits that get through: a signature checked alone, then a signature checked against the key held outside the file' },
    { was: '0 of 16', now: '12 of 12', label: 'things that got worse when a provider vanished: what a plain fallback\'s own check sees of the damage it did, then what the drill names of what it found, checked a second way' },
  ]);
  assert.deepEqual(K.receipts({ summary: { n: 1, k1: {}, k4: {} } }).map((r) => [r.was, r.now]), [['0 of 0', '0 of 0'], ['0 of 0', '0 of 0']]);
  assert.doesNotThrow(() => K.verdicts({ summary: { n: 3, k1: 7, k2: null, k3: 'x', k4: [] } }));
});
