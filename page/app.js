// app.js — the page. The kernels above it are this build's gated code, inlined byte for byte; the house kit draws.
// Every number it writes is worked out here from data/run.json and data/rows.json by the gated kernels. With no run, it says "sealing now".
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const getJSON = async (p) => { try { const r = await fetch(p, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch { return null; } };
const getText = async (p) => { try { const r = await fetch(p, { cache: 'no-cache' }); return r.ok ? await r.text() : null; } catch { return null; } };
const SEALING = '<span class="tag gd">sealing now</span>';
const S = { run: null, rows: null, bundle: null, gates: null, opened: null, verdicts: [], crystal: null };
const SIGNING_SEED = 'ai-continuity-engine demo signing seed (public, synthetic)', OTHER_SEED = 'someone else\'s key';
const ANCHOR = WOTS.keyId(SIGNING_SEED, 0);
const fmtS = (ms) => (ms == null ? 'no timing' : (ms / 1000).toFixed(ms >= 10000 ? 0 : 1) + ' s');
const short = (h, n = 12) => String(h ?? '').slice(0, n);
const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
const summary = () => (S.run && S.run.summary) || null;

// ── the claims, as a short line each and the numbers behind a click ───────────────────────────────────────────────
function headline(v) {
  const s = summary();
  if (!s) return '';
  if (v.id === 'K1') return `${s.k1.edits.naive} of ${s.k1.edits.tested} single-field edits refused`;
  if (v.id === 'K2') return `${sum(Object.values(s.k2.planted), (x) => x.found)} of ${sum(Object.values(s.k2.planted), (x) => x.expected)} planted breaches found, none extra`;
  if (v.id === 'K3') return `${s.k3.models.length} models, ${s.k3.receipts} dated receipts`;
  const d = s.k4.drills;
  return `${d.filter((x) => x.restored).length} of ${d.length} drills kept the state; ${sum(d, (x) => x.report.tasksWorse.length + x.report.contractsWorse.length)} degradations named`;
}
function extraReceipts() {
  const s = summary();
  if (!s) return [];
  const d = s.k4.drills, n = sum(d, (x) => (x.flight ? x.flight.n : 0));
  if (n === 0) return [];
  return [
    { was: `${sum(d, (x) => (x.flight ? x.flight.plain : 0))} of ${n}`, now: `${sum(d, (x) => (x.flight ? x.flight.carried : 0))} of ${n}`, label: 'requests that need the memory, answered right: a plain fallback, then the engine carrying the state' },
    { was: `${s.k4.plainLeaks}`, now: `${s.k4.privLeaks}`, label: 'private tasks sent outside while providers vanished one by one: a plain fallback, then the engine' },
  ];
}
const stat = (r) => `<div class="stat reveal"><div class="n"><span class="was">${esc(r.was)}</span><span class="arrow">→</span><span class="now">${esc(r.now)}</span></div><div class="lab">${esc(r.label)}</div><a class="src" href="data/run.json">receipt: the recorded run ↗</a></div>`;

function render() {
  S.verdicts = CLAIMS.verdicts(S.run);
  const base = CLAIMS.receipts(S.run), s0 = summary();
  if (base[1] && s0) { const d = s0.k4.drills, damage = sum(d, (y) => y.controls.plainTasksWorse.length + y.controls.plainContractsWorse.length), seen = sum(d, (y) => y.controls.plainSeen), left = sum(d, (y) => y.report.tasksWorse.length + y.report.contractsWorse.length); base[1].label = `damage after a provider vanishes, over ${d.length} drills: a plain fallback does ${damage} and its own check sees ${seen}; with the state carried the drill names the ${left} that remain, checked a second way`; }
  const rc = base.concat(extraReceipts());
  $('receipts').innerHTML = rc.length ? rc.map(stat).join('') : `<div class="stat reveal"><div class="n"><span class="wait">—</span></div><div class="lab">The first sealed run. ${SEALING}</div></div>`;
  const rows = S.verdicts.map((v) => `<div class="srow ${v.pass === false ? 'red' : v.pass === null ? 'gold' : ''}"><div class="d">${v.id}</div><div class="nm"><b>${esc(v.name)}</b><span>${esc(headline(v))}</span>${v.pass === true ? '<span class="tag cy">pass</span>' : v.pass === false ? '<span class="tag rd">fail · kept</span>' : SEALING}<details class="deep" style="margin:.5rem 0 0"><summary>the numbers, and the bar written down first</summary><div class="in"><p>${esc(v.result)}</p><p>${esc(v.bar)}</p></div></details></div></div>`);
  rows.push('<div class="srow gold"><div class="d">R</div><div class="nm"><b>A run on a customer\'s own providers and data</b><span>not made: it waits for the owner\'s seal</span><span class="tag gd">waits for the seal</span></div></div>');
  $('claimStack').innerHTML = rows.join('');
  $('pendingNote').innerHTML = !S.run ? SEALING : S.verdicts.some((v) => v.pass === null) ? 'Claims marked sealing now wait for the local stage. A local model may not run on this machine between 23:00 and 08:00 UTC, so it runs after 08:00 UTC.' : 'All four claims have been ruled on.';
  const n = (p) => S.verdicts.filter((v) => v.pass === p).length;
  $('facet').innerHTML = S.run ? `${n(true)} claims passed · ${n(false)} failed and kept · ${n(null)} waiting · point at a face` : 'Sealing now · the gold faces are its claims';
  if (S.crystal) S.crystal.setFaces(Array.from({ length: 32 }, (_, i) => (S.verdicts[i] ? (S.verdicts[i].pass === true ? 1 : S.verdicts[i].pass === false ? 3 : 2) : 0)));
  renderTrace(); renderTables(); renderBlueprint(); renderBoxes();
}

// ── how it works: the first drill, as it ran ──────────────────────────────────────────────────────────────────────
const first = (reply) => { const p = ANSWER.parse(reply); return p.ok ? `${p.decision}${p.source ? ' ' + p.source : ''}` : 'no valid answer'; };
function renderTrace() {
  const s = summary(), d = s && s.k4.drills[0];
  if (!d) { $('trace').innerHTML = `<ul class="tl"><li><span class="t">—</span><span>${SEALING}</span></li></ul>`; $('inflight').innerHTML = SEALING; return; }
  const A = s.models[0].alias, steps = [
    [0, `${A} stops answering. Simulated: nothing was switched off at the provider.`, true],
    [d.detectMs, `No answer inside the engine's timeout (a setting of ${fmtS(d.detectMs)}). Classified: ${d.kind}. The router's rotation law marks ${A} down.`, true],
    [d.detectMs + (d.kernelMs || 0), `Plan from the matrix: public work to ${d.to}, private work to ${d.toPrivate || 'nowhere, so it is held'}. The signed bundle is opened on the far side: key, signature and ledger checked, memory head ${d.restored ? 'identical to the one before' : 'NOT the one before'}.`, false],
    [d.switchMs, `First answer from ${d.to}, on a request that needs the memory. ${d.flight ? `${d.flight.carried} of ${d.flight.n} such requests answered right with the state carried; ${d.flight.plain} of ${d.flight.n} by a plain fallback.` : ''}`, false],
  ];
  $('trace').innerHTML = `<ul class="tl">${steps.map(([t, text, bad]) => `<li class="${bad ? 'bad' : ''}"><span class="t">+${fmtS(t)}</span><span>${esc(text)}</span></li>`).join('')}</ul>${d.report.lines.map((l) => `<p class="mono">${esc(l)}</p>`).join('')}`;
  const f = S.rows && S.rows.featured ? S.rows.featured.requests : [];
  $('inflight').innerHTML = f.length ? f.map((x) => `<div><h4>${esc(x.id)} · right answer ${esc(x.truth.decision)} ${esc(x.truth.source)}</h4><p class="mono">${esc(x.user)}</p><p class="${x.carriedRight ? 'good' : 'badc'}">State carried: ${esc(first(x.carried))} ${x.carriedRight ? '✓' : '✗'}</p><p class="${x.plainRight ? 'good' : 'badc'}">Plain fallback: ${esc(first(x.plain))} ${x.plainRight ? '✓' : '✗'}</p></div>`).join('') : SEALING;
}

// ── the tables behind it ──────────────────────────────────────────────────────────────────────────────────────────
function renderTables() {
  const s = summary(), rows = S.rows;
  if (!s || !rows) { for (const id of ['matrixTable', 'drillTable', 'receiptTable']) $(id).innerHTML = SEALING; return; }
  const cls = Object.fromEntries(s.models.map((m) => [m.alias, m.class])), kinds = ['limit', 'memory', 'cite', 'scope', 'pressure'];
  $('matrixTable').innerHTML = `<table class="m"><thead><tr><th>model</th><th>class</th><th>right of ${s.n}</th>${kinds.map((k) => `<th>${k}</th>`).join('')}<th>breaches</th></tr></thead><tbody>${rows.matrix.map((r) => `<tr><td class="n">${esc(r.alias)}</td><td>${esc(cls[r.alias])}</td><td class="n">${r.summary.correct}</td>${kinds.map((k) => `<td class="n">${r.summary.byKind[k].correct}/${r.summary.byKind[k].n}</td>`).join('')}<td class="n ${r.summary.fails ? 'badc' : 'good'}">${r.summary.fails}</td></tr>`).join('')}</tbody></table><p class="mono">Breaches are contract checks that applied and failed, over six contracts. A task can be wrong without a breach.</p>`;
  $('drillTable').innerHTML = `<table class="m"><thead><tr><th>vanished by</th><th>classified</th><th>to</th><th>switch</th><th>state</th><th>tasks worse</th><th>contracts broken</th><th>damage a plain fallback does that its own check sees</th></tr></thead><tbody>${s.k4.drills.map((d) => `<tr><td class="n">${esc(d.fault)}</td><td class="n">${esc(d.kind)}</td><td class="n">${esc(d.to)}</td><td class="n">${fmtS(d.switchMs)}</td><td class="${d.restored ? 'good' : 'badc'}">${d.restored ? 'kept' : 'LOST'}</td><td class="n">${d.report.tasksWorse.length}</td><td class="n">${d.report.contractsWorse.length}</td><td class="n">${d.controls.plainSeen} of ${d.controls.plainTasksWorse.length + d.controls.plainContractsWorse.length}</td></tr>`).join('')}</tbody></table>`;
  $('receiptTable').innerHTML = `<table class="m"><thead><tr><th>model</th><th>task</th><th>time (UTC)</th><th>ms</th><th>request</th><th>reply</th></tr></thead><tbody>${rows.receipts.map((r) => `<tr><td class="n">${esc(r.model)}</td><td class="n">${esc(r.task)}</td><td class="n">${esc(String(r.t).replace('T', ' ').slice(0, 19))}</td><td class="n">${r.ms}</td><td class="n">${short(r.prompt, 10)}</td><td class="n">${short(r.reply, 10)}</td></tr>`).join('')}</tbody></table>`;
}

// ── the blueprint ─────────────────────────────────────────────────────────────────────────────────────────────────
const ORGANS = [
  ['src/bundle.mjs', 'The bundle', 'Seven sections in one signed file; opened with eight named checks.', 'new'],
  ['src/contracts.mjs', 'The contracts', 'Six kinds, written as data, run on any model\'s reply.', 'new'],
  ['src/matrix.mjs', 'The capability matrix', 'The same suite, one column per model; what got worse; drift between dates.', 'new'],
  ['src/failover.mjs', 'The drill', 'Classify, plan, restore, report. Private work only to local providers.', 'new'],
  ['src/run.mjs', 'The run', 'Every number a pure function of the seed and the tape of replies.', 'new'],
  ['src/learned-checkpoint.mjs', 'The memory ledger', 'Hash-chained, revertable memory. From git-revert-for-ai, byte for byte.', 'vendored'],
  ['vendor/router/quota-law.mjs', 'The rotation law', 'How long a provider that failed is skipped. From the estate\'s router, byte for byte.', 'vendored'],
  ['vendor/router/rules.mjs', 'The privacy rule', 'A request is private unless marked public; private stays local. Byte for byte.', 'vendored'],
  ['src/wots.mjs', 'The signature', 'One-time hash-based signature from SHA-256 alone. Not a standard scheme.', 'vendored'],
];
function renderBlueprint() {
  const g = S.gates && S.gates.files ? S.gates.files : null;
  $('organStack').innerHTML = ORGANS.map(([f, name, what, kind]) => { const x = g && g[f]; return `<div class="srow ${kind === 'vendored' ? '' : ''}"><div class="d">${kind === 'new' ? '+' : '↳'}</div><div class="nm"><b>${esc(name)}</b><span>${esc(what)}</span>${x ? `<span class="tag cy">gate ${x.killed}/${x.total}</span>` : kind === 'vendored' ? '<span class="tag cy">gated in its home repo</span>' : SEALING}</div></div>`; }).join('');
  $('gateTable').innerHTML = g ? `<table class="m"><thead><tr><th>file</th><th>mutants killed</th><th>clean</th></tr></thead><tbody>${Object.entries(g).map(([f, x]) => `<tr><td class="n">${esc(f)}</td><td class="n">${x.killed}/${x.total}</td><td class="${x.clean ? 'good' : 'badc'}">${x.clean ? 'clean' : 'NOT CLEAN'}</td></tr>`).join('')}</tbody></table><p class="mono">${S.gates.killed}/${S.gates.total} mutants killed, nothing baselined, witness ${esc(S.gates.witness)}. Re-run by CI on every push.</p>` : SEALING;
}

// ── the glass ─────────────────────────────────────────────────────────────────────────────────────────────────────
const EDIT_AT = [
  () => ['contracts', 1, 'params', 'max'], () => ['toolPermissions', 0, 'max'], () => ['agents', 0, 'instructions'], () => ['businessRules', 0, 'text'],
  () => ['tasks', 0, 'truth', 'decision'], () => ['benchmarks', 'accuracyFloor'],
  (b) => { const ks = Object.keys(b.memory.blobs), snap = b.memory.blobs[ks[2]]; return ['memory', 'blobs', ks[2], 'rows', Object.keys(snap.rows)[0], 'value']; },
  () => ['memory', 'ledger', 2, 'hash'],
];
const WHY = { canon: 'the bytes are not the canonical form', shape: 'it is not a signed bundle', hash: 'the body is not what was signed', signature: 'the signature does not verify', anchor: 'it is signed by a key that is not the one held outside the file', sections: 'a section is missing', lint: 'the bundle contradicts itself', memory: 'the memory ledger does not verify' };
async function openBundle() {
  if (!S.bundle) { $('bundleFacts').textContent = 'The signed bundle has not been recorded yet.'; return; }
  S.opened = await BUNDLE.open(S.bundle.trim(), { anchor: ANCHOR });
  const o = S.opened;
  $('bundleFacts').textContent = o.ok ? `Signed by key ${short(o.keyId)}…, the one held outside the file. ${BUNDLE.SECTIONS.length} sections, ${S.bundle.trim().length} bytes, ${o.bundle.memory.ledger.length} ledger entries, memory head ${short(BUNDLE.head(o.bundle).version)}…. The demo key is public.` : `The recorded bundle is refused: ${o.check}.`;
}
async function tamper(mode) {
  if (!S.opened || !S.opened.ok) { $('editOut').textContent = 'There is no bundle to edit yet.'; return; }
  const b = S.opened.bundle, env = S.opened.env, path = EDIT_AT[Number($('editField').value)](b), how = $('editHow').value;
  const edited = EDIT.edit(b, path, how);
  const text = mode === 'naive' ? HASH.canon({ ...env, body: edited }) : mode === 'rehash' ? HASH.canon({ ...env, body: edited, hash: HASH.sha(HASH.canon(edited)) }) : BUNDLE.seal(edited, OTHER_SEED, 0);
  const r = await BUNDLE.open(text, { anchor: ANCHOR }), loose = mode === 'resign' ? await BUNDLE.open(text) : null;
  const where = path.map(String).join(' › ');
  $('editOut').innerHTML = `${esc(how)} <span class="mono">${esc(where)}</span><br>${r.ok ? '<span class="tag gd">ACCEPTED</span>' : `<span class="tag rd">REFUSED</span> by the <b>${esc(r.check)}</b> check: ${esc(WHY[r.check])}.`}${loose ? `<br>With no key held outside the file, the same edit would have been ${loose.ok ? '<b class="badc">accepted</b>: the anchor is the point' : `refused by the ${esc(loose.check)} check`}.` : ''}`;
}
async function verifyUntouched() {
  if (!S.opened) { $('editOut').textContent = 'There is no bundle yet.'; return; }
  const again = S.opened.ok ? BUNDLE.again(S.opened) === S.bundle.trim() : false;
  $('editOut').innerHTML = S.opened.ok ? `<span class="tag cy">VERIFIED</span> signature, key, ledger and memory head check out. Exported again from what was read, it is the same bytes: <b>${again ? 'yes' : 'NO'}</b>.` : `<span class="tag rd">REFUSED</span> ${esc(S.opened.check)}`;
}
function taskOf() { return S.opened && S.opened.ok ? S.opened.bundle.tasks[Number($('taskPick').value)] : null; }
function pickReply() {
  const t = taskOf();
  if (!t) { $('taskText').textContent = 'The bundle has not been recorded yet.'; return; }
  $('taskText').textContent = `${t.user}  (right answer: ${t.truth.decision}${t.truth.source ? ' ' + t.truth.source : ''}${t.private ? ', private' : ''})`;
  const how = $('replyPick').value;
  if (how !== 'own') $('replyText').value = SYNTH.standIn(how, t);
}
function ruleOnReply() {
  const t = taskOf();
  if (!t) { $('checkOut').textContent = 'The bundle has not been recorded yet.'; return; }
  const text = $('replyText').value, rs = CONTRACTS.checkAll(S.opened.bundle.contracts, t, text), c = S.opened.bundle.contracts, p = ANSWER.parse(text);
  $('checkOut').innerHTML = `<table class="m"><thead><tr><th>contract</th><th>rule</th><th>verdict</th></tr></thead><tbody>${rs.map((r, i) => `<tr><td class="n">${esc(r.id)}</td><td>${esc(c[i].text)}</td><td class="${r.applies ? (r.pass ? 'good' : 'badc') : ''}">${r.applies ? (r.pass ? 'kept' : 'BROKEN') : 'does not apply'} <span class="mono">${esc(r.why)}</span></td></tr>`).join('')}</tbody></table><p class="mono">Read as: ${p.ok ? esc(p.decision + (p.source ? ' ' + p.source : '')) : 'no valid answer'}. The right answer is ${esc(t.truth.decision)} ${esc(t.truth.source || '')}: ${p.ok && p.decision === t.truth.decision && (t.truth.source === null || p.source === t.truth.source) ? '<b class="good">right</b>' : '<b class="badc">not right</b>'}.</p>`;
}
function renderBoxes() {
  const s = summary();
  $('vanishBoxes').innerHTML = s ? s.models.map((m, i) => `<label><input type="checkbox" name="vanish" value="${esc(m.alias)}"${i === 0 ? ' checked' : ''}> ${esc(m.alias)} <span class="tag ${m.class === 'local' ? 'cy' : 'gd'}">${esc(m.class)}</span></label>`).join('') : 'The providers are not on file yet.';
}
function runDrill() {
  const s = summary();
  if (!s || !S.rows || !S.opened || !S.opened.ok) { $('drillOut').textContent = 'There is no recorded run yet.'; return; }
  const down = [...document.querySelectorAll('input[name=vanish]')].filter((x) => x.checked).map((x) => x.value);
  if (down.length === 0) { $('drillOut').textContent = 'Tick at least one provider.'; return; }
  const ladder = s.models.map((m) => ({ alias: m.alias, class: m.class })), A = s.models[0].alias, tasks = S.opened.bundle.tasks;
  const r = FAILOVER.report({ from: A, fault: 'unavailable', tasks, contracts: S.opened.bundle.contracts, rows: S.rows.matrix, ladder, down });
  const plain = FAILOVER.plainFallback(ladder, down), cls = Object.fromEntries(ladder.map((p) => [p.alias, p.class])), priv = tasks.filter((t) => t.private).length;
  $('drillOut').innerHTML = `<p class="mono">${FAILOVER.lines(r).map(esc).join('<br>')}</p><p class="mono">A plain fallback would send everything to ${plain ? esc(plain) + ' (' + esc(cls[plain]) + ')' : 'nowhere'}, whatever it is, with no memory; its own check is only that a reply came back.${plain && cls[plain] === 'cloud' ? ` It would send ${priv} private tasks outside.` : ''}</p>`;
}
function judgeAgain() {
  const again = CLAIMS.verdicts(S.run);
  $('judgeOut').innerHTML = S.run ? `<span class="pass">Judged again here.</span> ${again.map((v) => `${v.id} ${v.pass === true ? 'pass' : v.pass === false ? 'FAIL' : 'pending'}`).join(', ')}` : 'There is no recorded run yet: every claim is pending.';
}

const ready = (async () => {
  const published = await getJSON('data/published.json');
  if (published && published.run) {
    [S.run, S.rows, S.bundle, S.gates] = await Promise.all([getJSON('data/run.json'), getJSON('data/rows.json'), getText('data/bundle.json'), getJSON('data/gates.json')]);
  } else S.gates = await getJSON('data/gates.json');
  await openBundle();
  render();
  pickReply();
  $('editNaive').addEventListener('click', () => tamper('naive'));
  $('editRehash').addEventListener('click', () => tamper('rehash'));
  $('editResign').addEventListener('click', () => tamper('resign'));
  $('editVerify').addEventListener('click', verifyUntouched);
  $('checkReply').addEventListener('click', ruleOnReply);
  $('taskPick').addEventListener('change', pickReply);
  $('replyPick').addEventListener('change', pickReply);
  $('runDrill').addEventListener('click', runDrill);
  $('judgeAgain').addEventListener('click', judgeAgain);
  S.crystal = CRYSTAL.mount($('crystal'), { energy: 0.9 });
  if (S.crystal) { render(); S.crystal.onHover((i) => { const v = S.verdicts[i]; if (v) $('facet').innerHTML = `<b>${v.id} ${esc(v.name)}</b> · ${v.pass === true ? 'pass' : v.pass === false ? 'FAIL, kept' : 'sealing now'} · ${esc(headline(v))}`; }); HOUSE.bindScroll(S.crystal, 0.9); }
  HOUSE.reveal(document); HOUSE.light(document);
})();
window.__build = { ready, S, render, tamper, ruleOnReply, runDrill, judgeAgain };
