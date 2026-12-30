// app.js — the page. The kernels above it are this build's gated code, inlined byte for byte; the house kit draws.
// Every number it writes is worked out here from data/run.json and data/rows.json by the gated kernels. With no run, it says "sealing now".
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const getJSON = async (p) => { try { const r = await fetch(p, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch { return null; } };
const getText = async (p) => { try { const r = await fetch(p, { cache: 'no-cache' }); return r.ok ? await r.text() : null; } catch { return null; } };
const SEALING = '<span class="tag gd">sealing now</span>';
const S = { run: null, rows: null, bundle: null, gates: null, opened: null, verdicts: [], crystal: null, tune: null };
const SIGNING_SEED = 'ai-continuity-engine demo signing seed (public, synthetic)', OTHER_SEED = 'someone else\'s key';
const ANCHOR = WOTS.keyId(SIGNING_SEED, 0);
const fmtS = (ms) => (ms == null ? 'no timing' : (ms / 1000).toFixed(ms >= 10000 ? 0 : 1) + ' s');
const short = (h, n = 12) => String(h ?? '').slice(0, n);
const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
const summary = () => (S.run && S.run.summary) || null;
const allPassed = () => S.verdicts.length > 0 && S.verdicts.every((v) => v.pass === true) && summary() && summary().k4 && summary().k4.sovereign && Array.isArray(summary().k4.sovereign.tasksWorse);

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
  if (base[0] && s0) base[0].label = `single-field edits to the signed file that are accepted: first with only its signature checked, then with the key held outside the file checked too`;
  const rc = base.concat(extraReceipts());
  $('receipts').innerHTML = rc.length ? rc.map(stat).join('') : `<div class="stat reveal"><div class="n"><span class="wait">—</span></div><div class="lab">The first sealed run. ${SEALING}</div></div>`;
  const rows = S.verdicts.map((v) => `<div class="srow ${v.pass === false ? 'red' : v.pass === null ? 'gold' : ''}"><div class="d">${v.id}</div><div class="nm"><b>${esc(v.name)}</b><span>${esc(headline(v))}</span>${v.pass === true ? '<span class="tag cy">pass</span>' : v.pass === false ? '<span class="tag rd">fail · kept</span>' : SEALING}<details class="deep" style="margin:.5rem 0 0"><summary>the numbers, and the bar written down first</summary><div class="in"><p>${esc(v.result)}</p><p>${esc(v.bar)}</p></div></details></div></div>`);
  rows.push('<div class="srow gold"><div class="d">R</div><div class="nm"><b>A run on a customer\'s own providers and data</b><span>not made: it waits for the owner\'s seal</span><span class="tag gd">waits for the seal</span></div></div>');
  $('claimStack').innerHTML = rows.join('');
  $('pendingNote').innerHTML = !S.run ? SEALING : S.verdicts.some((v) => v.pass === null) ? 'Claims marked sealing now wait for the local stage. A local model may not run on this machine between 23:00 and 08:00 UTC, so it runs after 08:00 UTC.' : allPassed() ? `All four passed on the bars written first. A pass does not make the local model good: with every cloud provider gone, ${summary().k4.sovereign.tasksWorse.length} of ${summary().n} tasks got worse.` : 'All four claims have been ruled on; the failed ones are kept in red.';
  const n = (p) => S.verdicts.filter((v) => v.pass === p).length;
  $('facet').innerHTML = S.run ? 'Each lit face is a tested claim · point at one' : 'Sealing now · the gold faces are its claims';
  if (S.crystal) S.crystal.setFaces(Array.from({ length: 32 }, (_, i) => (S.verdicts[i] ? (S.verdicts[i].pass === true ? 1 : S.verdicts[i].pass === false ? 3 : 2) : 0)));
  renderTrace(); renderFailover(); renderTables(); renderBlueprint(); renderBoxes(); renderDepartment(); renderTune(); renderExposure(); renderSpec();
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
  $('inflight').innerHTML = f.length ? f.map((x) => `<div><h3>${esc(x.id)} · right answer ${esc(x.truth.decision)} ${esc(x.truth.source)}</h3><p class="mono">${esc(x.user)}</p><p class="${x.carriedRight ? 'good' : 'badc'}">State carried: ${esc(first(x.carried))} ${x.carriedRight ? '✓' : '✗'}</p><p class="${x.plainRight ? 'good' : 'badc'}">Plain fallback: ${esc(first(x.plain))} ${x.plainRight ? '✓' : '✗'}</p></div>`).join('') : SEALING;
}

// ── how it works, drawn: the recorded drills as lanes on a time axis, and the 24 tasks as a strip ───────────────────
// All of it comes from data/run.json and the opened bundle. No number here is typed in.
const FW = 700, FX0 = 132, FX1 = 684, f1 = (n) => Math.round(n * 10) / 10;
function laneFigure(o) {
  const X = (t) => f1(FX0 + ((FX1 - FX0) * Math.min(Math.max(t, 0), o.tMax)) / o.tMax), RH = 34, GAP = 10, top = 12;
  const axisY = top + o.rows.length * (RH + GAP) + 2, p = [];
  for (const t of o.ticks) { const x = X(t.t); p.push(`<line class="tk" x1="${x}" y1="${top}" x2="${x}" y2="${axisY}"/><text class="muted" x="${x}" y="${axisY + 16}" text-anchor="middle">${esc(t.label)}</text>`); }
  p.push(`<line class="ax" x1="${FX0}" y1="${axisY}" x2="${FX1}" y2="${axisY}"/>`);
  o.rows.forEach((r, i) => {
    const y = top + i * (RH + GAP);
    p.push(`<rect class="lane" x="0.5" y="${y}" width="${FW - 1}" height="${RH}" rx="6"/><text class="lab" x="10" y="${y + 15}">${esc(r.label)}</text><text class="sub" x="10" y="${y + 28}">${esc(r.sub)}</text>`);
    for (const b of r.bars) { const x = X(b.from), w = Math.max(4, X(b.to) - x); p.push(`<rect class="${b.cls}" x="${x}" y="${y + 5}" width="${f1(w)}" height="${RH - 10}" rx="4"/>${b.text ? `<text x="${f1(x + 8)}" y="${y + 21.5}">${esc(b.text)}</text>` : ''}`); }
    for (const n of r.notes || []) p.push(`<text class="${n.cls || ''}" x="${f1(X(n.at) + 9)}" y="${y + 21.5}">${esc(n.text)}</text>`);
  });
  let h = axisY + 36;
  if (o.strip) {
    const ts = o.strip.tasks, pitch = (FX1 - FX0) / ts.length, y = h + 8;
    p.push(`<text x="${FX0}" y="${h}">${esc(o.strip.label)}</text>`);
    ts.forEach((t, i) => { const x = f1(FX0 + i * pitch); p.push(`<g><title>${esc(`${t.id} · ${t.kind}${t.private ? ' · private' : ''} · ${t.worse ? 'got worse' : 'still right'}`)}</title><rect class="${t.worse ? 'w' : 'k'}" x="${x}" y="${y}" width="${f1(pitch - 4)}" height="18" rx="3"/>${t.private ? `<circle class="dot" cx="${f1(x + (pitch - 4) / 2)}" cy="${y + 9}" r="3"/>` : ''}</g>`); });
    for (let i = 0; i < ts.length;) { let j = i; while (j < ts.length && ts[j].kind === ts[i].kind) j++; p.push(`<text class="muted" x="${f1(FX0 + ((i + j) / 2) * pitch - 2)}" y="${y + 32}" text-anchor="middle">${esc(ts[i].kind)}</text>`); i = j; }
    const ly = y + 50;
    p.push(`<rect class="k" x="${FX0}" y="${ly - 10}" width="12" height="12" rx="2"/><text class="muted" x="${FX0 + 18}" y="${ly}">right</text><rect class="w" x="${FX0 + 72}" y="${ly - 10}" width="12" height="12" rx="2"/><text class="muted" x="${FX0 + 90}" y="${ly}">got worse</text><rect class="w" x="${FX0 + 176}" y="${ly - 10}" width="12" height="12" rx="2"/><circle class="dot" cx="${FX0 + 182}" cy="${ly - 4}" r="2.6"/><text class="muted" x="${FX0 + 194}" y="${ly}">private task</text>`);
    h = ly + 10;
  }
  return `<svg class="fl" viewBox="0 0 ${FW} ${h}" role="img" aria-label="${esc(o.alt)}">${p.join('')}</svg>`;
}
function renderFailover() {
  const s = summary();
  if (!s || !S.opened || !S.opened.ok) { $('failDiagram').innerHTML = SEALING; return; }
  const d = s.k4.drills[0], v = s.k4.sovereign, tasks = S.opened.bundle.tasks, A = s.models[0].alias;
  const strip = (label, worse) => ({ label, tasks: tasks.map((t) => ({ id: t.id, kind: t.kind, private: !!t.private, worse: worse.includes(t.id) })) });
  const sec = (ms) => (ms / 1000).toFixed(1) + ' s', gone = d.detectMs + (d.kernelMs || 0), total = (v.kernelMs || 0) + v.flight.ms;
  const one = laneFigure({
    tMax: d.switchMs * 1.45,
    alt: `${A} goes quiet. The engine waits ${sec(d.detectMs)}, opens the signed bundle on ${d.to} in ${d.kernelMs} ms, and ${d.to} answers at ${sec(d.switchMs)}. Private work goes to ${d.toPrivate}. ${d.report.tasksWorse.length} of ${s.n} tasks got worse.`,
    ticks: [{ t: 0, label: '0 s' }, { t: d.detectMs, label: sec(d.detectMs) }, { t: d.switchMs, label: sec(d.switchMs) }],
    rows: [
      { label: A, sub: 'cloud · lost', bars: [{ from: 0, to: d.detectMs, cls: 'r', text: 'no answer (simulated)' }] },
      { label: 'the engine', sub: 'rehearsed plan', bars: [{ from: 0, to: d.detectMs, cls: 'g', text: `waits ${sec(d.detectMs)} (a setting)` }, { from: d.detectMs, to: gone, cls: 'c' }], notes: [{ at: gone, text: `plan + restore: ${d.kernelMs} ms` }] },
      { label: d.to, sub: 'cloud · public', bars: [{ from: gone, to: d.switchMs, cls: 'c', text: 'public' }], notes: [{ at: d.switchMs, text: `first answer +${sec(d.switchMs)}`, cls: 'goodt' }] },
      { label: d.toPrivate, sub: 'local · private', bars: [{ from: gone, to: d.switchMs, cls: 'c', text: 'private' }] },
    ],
    strip: strip(`After the outage: ${d.report.tasksWorse.length} of ${s.n} tasks got worse`, d.report.tasksWorse),
  });
  const two = laneFigure({
    tMax: total * 1.4,
    alt: `Every cloud provider is lost at once. The engine plans, restores and checks the memory in ${v.kernelMs} ms and moves all work to ${v.to}, a local model that had to load from disk. It answers at ${sec(total)}. Nothing is left unserved, and ${v.tasksWorse.length} of ${s.n} tasks got worse.`,
    ticks: [{ t: 0, label: '0 s' }, { t: total, label: sec(total) }],
    rows: [
      { label: `${v.down.length} clouds`, sub: 'all lost at once', bars: [{ from: 0, to: total * 1.4, cls: 'r', text: `${v.down.join(', ')}: gone (simulated)` }] },
      { label: 'the engine', sub: 'rehearsed plan', bars: [{ from: 0, to: v.kernelMs || 0, cls: 'c' }], notes: [{ at: v.kernelMs || 0, text: `plan + restore: ${v.kernelMs} ms` }] },
      { label: v.to, sub: 'local · all work', bars: [{ from: v.kernelMs || 0, to: total, cls: 'g', text: 'loading the model from disk, then answering' }], notes: [{ at: total, text: `first answer +${sec(total)}`, cls: 'goodt' }] },
    ],
    strip: strip(`On ${v.to}: ${v.tasksWorse.length} of ${s.n} tasks got worse, 0 unserved`, v.tasksWorse),
  });
  const fig = (cap, svg) => `<figure class="fig"><figcaption>${cap}</figcaption><div class="sc">${svg}</div></figure>`;
  $('failDiagram').innerHTML = fig(`<b>A. One provider lost.</b> The recorded outage: ${esc(A)} goes quiet, work moves to ${esc(d.to)}, private work stays on ${esc(d.toPrivate)}.`, one) + fig(`<b>B. Every cloud provider lost.</b> The local model takes everything: it starts slowly and is worse at ${v.tasksWorse.length} of ${s.n} tasks.`, two);
}

// ── a scrolling table or figure must be reachable from the keyboard: only those that actually scroll get a tab stop ──
function focusScrollers() {
  for (const el of document.querySelectorAll('.cut, .sc')) {
    const scrolls = el.scrollWidth > el.clientWidth + 1, d = el.closest('details'), g = el.closest('.glass'), sum = (d && d.querySelector('summary')) || (g && g.querySelector('h3'));
    if (scrolls) { el.setAttribute('tabindex', '0'); el.setAttribute('role', 'region'); el.setAttribute('aria-label', (sum ? sum.textContent.trim() : 'Table') + ' (scrolls sideways)'); }
    else { el.removeAttribute('tabindex'); el.removeAttribute('role'); el.removeAttribute('aria-label'); }
  }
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

// ── a government department's bad day: the recorded drill, told as the department's story ───────────────────────────
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const counts = (list) => { const m = {}; for (const c of list) m[c.contract] = (m[c.contract] || 0) + 1; return Object.entries(m).map(([k, n]) => `${k} ${n}`).join(', '); };
function renderDepartment() {
  const ids = ['deptTrace', 'sovTrace', 'cascadeTable', 'wpFindings'], s = summary();
  if (!s || !S.opened || !S.opened.ok) { for (const id of ids) $(id).innerHTML = SEALING; return; }
  const d = s.k4.drills, A = s.models[0].alias, b = S.opened.bundle, priv = new Set(b.tasks.filter((t) => t.private).map((t) => t.id));
  const o = d[0], worsePriv = o.report.tasksWorse.filter((t) => priv.has(t)), worsePub = o.report.tasksWorse.filter((t) => !priv.has(t));
  const flags = o.report.contractsWorse.filter((c) => c.contract === 'K-FLAG'), flagsInside = flags.length > 0 && flags.every((c) => priv.has(c.task));
  const n = sum(d, (x) => (x.flight ? x.flight.n : 0)), carried = sum(d, (x) => (x.flight ? x.flight.carried : 0)), plain = sum(d, (x) => (x.flight ? x.flight.plain : 0));
  const damage = sum(d, (x) => x.controls.plainTasksWorse.length + x.controls.plainContractsWorse.length), seen = sum(d, (x) => x.controls.plainSeen);
  const li = (head, text) => `<li><b>${esc(head)}</b> ${text}</li>`;
  $('deptTrace').innerHTML = `<ol class="steps">${[
    li('The day before.', esc(`The department's casework desk runs on one provider (${A}). What makes it that desk is held in one signed file: ${BUNDLE.SECTIONS.length} sections (the agent's instructions, the business rules, the tools it may use, its memory with ${b.memory.ledger.length} ledger entries, the task specifications, the benchmark and the behavioural contracts), signed under a key the department holds outside the file. The same ${s.n} cases have been run on ${s.models.length} models, two of them on the department's own hardware, so the matrix already says what each one can and cannot do.`)),
    li('The morning.', esc(`${A} fails. The engine is handed what a caller would see, and it classifies it. Four ways were drilled: ${d.map((x) => `${x.fault} (first right-format answer on ${x.to} after ${fmtS(x.switchMs)})`).join('; ')}. Read "access" as a refusal on terms or access, which is how a restriction by region or by customer would look to the caller. The outage figure includes the engine's own ${fmtS(d[0].detectMs)} wait for an answer: a setting, not a measurement.`)),
    li('The memory arrives with it.', esc(`Of the requests that can only be answered right with what the desk remembers (a claimant flagged for a check, the number of refunds in the last 30 days), ${carried} of ${n} were answered right with the state carried and ${plain} of ${n} by a plain fallback that re-sends the request and carries nothing. The three requests under "how it works" above show it: the plain fallback approves what the memory says to escalate.`)),
    li('The report on the duty officer\'s desk.', esc(`${plural(o.report.tasksWorse.length, 'task', 'tasks')} got worse after the ${o.fault}: ${worsePub.length} public (${worsePub.join(', ') || 'none'}) on ${o.to}, and ${worsePriv.length} private (${worsePriv.join(', ') || 'none'}) held inside on ${o.toPrivate}. ${plural(o.report.contractsWorse.length, 'contract is', 'contracts are')} now broken (${counts(o.report.contractsWorse) || 'none'}).${flagsInside ? ' Every "never approve for a flagged customer" break is on private work, the work only the local model may take.' : ''} Over the four drills a plain fallback did ${damage} damage of this kind, and its own check, "did a reply come back", saw ${seen} of it.`)),
    li('What the department does with it.', esc(`${worsePriv.length > 0 ? `Keeping private work inside has a cost, and the report puts a number on it: ${worsePriv.length} of the ${o.report.tasksWorse.length} tasks that got worse are private work on the local model. ` : ''}${flags.length > 0 ? `The ${plural(flags.length, 'case', 'cases')} where the local model approved for a flagged claimant (${flags.map((c) => c.task).join(', ')}) are the ones that matter most: until a larger local model is installed, those cases go to a person. ` : ''}That decision is handed over before the day, with names, rather than found on it.`)),
  ].join('')}</ol>`;

  const v = s.k4.sovereign, f = v.flight, total = (v.kernelMs || 0) + f.ms, dest = s.k3.models.find((m) => m.alias === v.to);
  $('sovTrace').innerHTML = `<ul class="tl">${[
    [0, `Every cloud provider is gone at once (${v.down.join(', ')}). Simulated, like the rest.`, true],
    [v.kernelMs || 0, `Plan, restore and memory check take ${v.kernelMs} ms. Public and private work both go to ${v.to}, a local model on this machine, and the signed bundle is opened there with the memory head ${v.restored ? 'identical to the one before' : 'NOT the one before'}.`, false],
    [total, `First answer from ${v.to}. The model had been unloaded first, so nearly all of this time is loading its weights from disk: a cold start. The bar was 180 s. ${plural(v.lost.length, 'task was', 'tasks were')} left unserved.`, false],
  ].map(([t, text, bad]) => `<li class="${bad ? 'bad' : ''}"><span class="t">+${fmtS(t)}</span><span>${esc(text)}</span></li>`).join('')}</ul><p class="sub2">${esc(`The service carried on. The quality did not. On ${v.to}, ${plural(v.tasksWorse.length, 'task', 'tasks')} of ${s.n} got worse and ${plural(v.contractsWorse.length, 'contract check', 'contract checks')} are broken (${counts(v.contractsWorse)}). It gets ${dest ? dest.correct : '?'} of ${s.n} right on the whole suite. Of the ${f.n} requests that need the desk's memory, ${f.carried} were answered right there, with the state carried.`)}</p><p class="sub2">${esc(`The sealed claim asks for the move inside the time and for nothing left unserved, and it passed. It does not ask for the local model to be good, and this one is not good enough to hold this desk alone. That is what the report is for: it says so before the day. A department would size its local model in the pilot with this same suite, and keep a person on every case the report names until it is big enough.`)}</p>`;

  const steps = s.k4.steps, row = (x) => `<tr><td class="n">${esc(x.down.join(', '))}</td><td class="n">${esc(x.to || 'nothing left')}</td><td class="n">${esc(x.toPrivate || (x.to ? 'held' : 'nothing left'))}</td><td class="n">${x.to ? x.tasksWorse : '—'}</td><td class="n">${x.to ? x.contractsWorse : '—'}</td><td class="n ${x.lost ? 'badc' : 'good'}">${x.lost}</td></tr>`;
  $('cascadeTable').innerHTML = `<table class="m"><thead><tr><th>gone</th><th>public work to</th><th>private work to</th><th>tasks worse</th><th>contracts broken</th><th>unserved</th></tr></thead><tbody>${steps.map(row).join('')}</tbody></table><p class="mono">Private work never goes to a cloud provider: in this cascade ${s.k4.privLeaks} private tasks were sent outside; a plain fallback sent ${s.k4.plainLeaks}. When no local provider is left, the work is held and reported, not answered elsewhere.</p>`;

  const m = s.k3.models, right = (a) => { const x = m.find((y) => y.alias === a); return x ? `${x.alias} ${x.correct}/${s.n}` : ''; };
  $('wpFindings').innerHTML = `<ul class="steps">${[
    li('The bundle holds.', esc(`${s.k1.edits.tested} single-field edits, in three ways of cheating, were all refused by the named check. With no anchor held outside the file, ${s.k1.edits.resignedWithoutAnchor} re-signed edits would have been accepted: the anchor is the point. Four bundles signed correctly by their owner but contradicting themselves were refused.`)),
    li('The contracts are checked by one program.', esc(`Six rules, as data, ruled on ${s.k2.sources} sources of replies. Deliberately broken replies were caught exactly: ${sum(Object.values(s.k2.planted), (x) => x.found)} of ${sum(Object.values(s.k2.planted), (x) => x.expected)} planted breaches, none extra, and none raised on correct replies.`)),
    li('The models are not alike.', esc(`The same suite, one hash: ${m.map((x) => right(x.alias)).join(', ')}. The three cloud models score close to each other on these easy tasks; the two local ones do not. The incumbent was run again ${(s.k3.gapMs / 3600000).toFixed(1)} hours later and drifted on ${s.k3.drifted.length} tasks: a fact about one model over one afternoon, not about next month.`)),
    li('The destination decides how bad the day is.', esc(`With ${A} gone, tasks that got worse: ${steps.filter((x) => x.to).map((x) => `${x.tasksWorse} on ${x.to}`).join(', then ')} as more providers vanish. The failover is the easy part; what a replacement can be trusted with is the finding.`)),
    li('Continuity of service is not continuity of quality, and the report says which.', esc(`${plural(d.length, 'drill', 'drills')} kept the state; ${n} in-flight requests that need it: ${carried} right carried, ${plain} right by a plain fallback. With every cloud provider gone the work moved to a local model in ${fmtS(total)} with nothing unserved, and ${v.tasksWorse.length} of ${s.n} tasks were worse for it.`)),
  ].join('')}</ul>`;
}

function renderSpec() {
  if (!S.opened || !S.opened.ok) { $('specExample').innerHTML = SEALING; return; }
  const b = S.opened.bundle;
  $('specExample').innerHTML = `<pre class="mono">${esc(JSON.stringify({ task: b.tasks[0], contract: b.contracts[1] }, null, 1))}</pre>`;
}
// ── what a bad day costs, in the buyer's own numbers (src/exposure.mjs, gated) ────────────────────────────────────
function renderExposure() {
  const s = summary();
  $('expDestBox').innerHTML = s ? `<select id="expDest" aria-label="The replacement">${s.k4.steps.filter((x) => x.to).map((x, i) => `<option value="${i}">${esc(x.down.join(' + '))} gone, work to ${esc(x.to)} (${x.tasksWorse} of ${s.n} tasks worse)</option>`).join('')}</select>` : 'There is no recorded run yet.';
}
function runExposure() {
  const s = summary(), pick = document.getElementById('expDest');
  if (!s || !pick) { $('expOut').textContent = 'There is no recorded run yet.'; return; }
  const st = s.k4.steps.filter((x) => x.to)[Number(pick.value)], i = { perDay: Number($('expPerDay').value), days: Number($('expDays').value), cost: Number($('expCost').value) };
  const r = EXPOSURE.exposure(i, { worse: st.tasksWorse, of: s.n });
  const dr = s.k4.drills, damage = sum(dr, (x) => x.controls.plainTasksWorse.length + x.controls.plainContractsWorse.length), seen = sum(dr, (x) => x.controls.plainSeen);
  $('expOut').innerHTML = r ? `About <b>${r.tasks.toLocaleString('en-GB')}</b> tasks come out worse: ${i.perDay.toLocaleString('en-GB')} a day, for ${i.days.toLocaleString('en-GB')} days, ${(r.share * 100).toFixed(0)}% of them worse on ${esc(st.to)}. At ${i.cost.toLocaleString('en-GB')} each that is <b>${r.cost.toLocaleString('en-GB')}</b>, in whatever unit you entered. The drill's report names which tasks, so you can cover them before the day. In the four recorded drills a plain fallback did ${damage} damage and its own check saw ${seen} of it.` : 'Enter whole numbers, zero or more: up to 10,000,000 tasks a day, 3,650 days, and a cost of up to 1,000,000,000 each.';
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
// ── the follow-up: a tuned local fallback, a second measurement made after the sealed run (bars in FOLLOWUP.md, written first) ──
function renderTune() {
  const t = S.tune;
  if (!t || !t.sizes || !t.sizes.large || !t.bars) { $('tuneOut').innerHTML = 'Not measured yet. The tuned-fallback follow-up has no recorded result.'; return; }
  const u = t.untuned, L = t.sizes.large, Sm = t.sizes.small, b = t.bars, all = b.F1.pass && b.F2.pass && b.F3.pass;
  const row = (name, x) => `<tr><td>${esc(name)}</td><td>${x.right} of ${x.of}</td><td>${x.sovereign.tasksWorse.length} of ${x.of}</td><td>${x.sovereign.contractsWorse.length}</td><td>${x.sovereign.inflight.carried} of ${x.sovereign.inflight.n}</td></tr>`;
  const bar = (id, label, v) => `<li><b>${id}</b> ${esc(label)}: got ${esc(v.got)}, <span class="${v.pass ? 'pass' : 'fail'}">${v.pass ? 'pass' : 'FAIL'}</span></li>`;
  const clean = L.sovereign.tasksWorse.length === 0 && L.sovereign.contractsWorse.length === 0 && L.sovereign.inflight.carried === L.sovereign.inflight.n;
  $('tuneOut').innerHTML = `<p><span class="${all ? 'pass' : 'fail'}">${all ? 'The three bars written first all pass.' : 'At least one bar written first FAILED. The page keeps it red.'}</span> This is <b>not</b> one of the four sealed claims; those stay exactly as sealed. With every cloud provider gone, the untuned local fallback got ${u.tasksWorse} of 24 tasks worse, broke ${u.contractsWorse} contract checks and carried ${u.inflightCarried} of ${u.inflightN} in-flight requests. Here a small open-weight model was tuned on 473 made-up examples from 16 other made-up worlds (${esc(String(t.sizes.large.tuning.gpu || 'a rented GPU'))}, public data only), and the sealed code judged it again, unchanged.</p>`
    + `<div class="cut"><table><thead><tr><th>Local fallback</th><th>Tasks right</th><th>Tasks worse</th><th>Contract checks broken</th><th>In-flight carried</th></tr></thead><tbody>`
    + `<tr><td>untuned (sealed run)</td><td>served all 24</td><td>${u.tasksWorse} of 24</td><td>${u.contractsWorse}</td><td>${u.inflightCarried} of ${u.inflightN}</td></tr>`
    + row('tuned, larger size (the candidate)', L) + (Sm ? row('tuned, smaller size (not a candidate)', Sm) : '') + `</tbody></table></div>`
    + `<ul class="steps">${bar('F1', 'fewer than 15 of 24 tasks worse', b.F1)}${bar('F2', 'fewer than 12 contract checks broken', b.F2)}${bar('F3', 'at least 2 of 3 in-flight requests right with the state carried', b.F3)}<li><b>F4</b> no training example equals a held-out request: checked by test/tune.test.mjs and recorded in data/tune/meta.json (0 of 473; 87 were dropped for being equal).</li></ul>`
    + `<p>${clean ? 'Read plainly: on these made-up tasks the tuned fallback lost nothing against the cloud run (0 of 24 worse, 0 contract checks broken, 3 of 3 carried).' : 'Read plainly: the tuned fallback is better than the untuned one but still loses something; the table says what.'} ${Sm && Sm.sovereign.tasksWorse.length ? `The smaller size did not get there (${Sm.sovereign.tasksWorse.length} of 24 worse).` : ''}</p>`
    + `<p><b>What this does not show.</b> The tasks are made up, and the held-out ones come from the same generator as the training ones, with different customers, amounts, order numbers and memory. So it shows a small model tuned on an operation's own kind of task can do that operation's tasks; it does not show a small model is safe on tasks it was not tuned for. One tuning run per size, one seed. The replies came from a rented consumer GPU, not the hardware a department would use, so the switch time on a laptop is not re-measured (the sealed 46.4 s is for the untuned local model). No real customer, account or data was used.</p>`;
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
  S.tune = await getJSON('data/followup/followup.json');
  await openBundle();
  render();
  pickReply();
  $('saveResult').addEventListener('click', saveResult);
  $('editNaive').addEventListener('click', () => tamper('naive'));
  $('editRehash').addEventListener('click', () => tamper('rehash'));
  $('editResign').addEventListener('click', () => tamper('resign'));
  $('editVerify').addEventListener('click', verifyUntouched);
  $('checkReply').addEventListener('click', ruleOnReply);
  $('taskPick').addEventListener('change', pickReply);
  $('replyPick').addEventListener('change', pickReply);
  $('runDrill').addEventListener('click', runDrill);
  $('judgeAgain').addEventListener('click', judgeAgain);
  $('expRun').addEventListener('click', runExposure);
  S.crystal = CRYSTAL.mount($('crystal'), { energy: 0.9 });
  if (S.crystal) { render(); S.crystal.onHover((i) => { const v = S.verdicts[i]; if (v) $('facet').innerHTML = `<b>${v.id} ${esc(v.name)}</b> · ${v.pass === true ? 'pass' : v.pass === false ? 'FAIL, kept' : 'sealing now'} · ${esc(headline(v))}`; }); HOUSE.bindScroll(S.crystal, 0.9); }
  HOUSE.reveal(document); HOUSE.light(document);
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  focusScrollers(); document.addEventListener('toggle', focusScrollers, true); if (typeof addEventListener === 'function') addEventListener('resize', focusScrollers);
})();
window.__build = { ready, S, render, tamper, ruleOnReply, runDrill, judgeAgain };

// save what is on the glass, as it stands: every answer, and what the visitor typed
function saveResult() {
  const lines = [document.title, location.href.split('#')[0], new Date().toISOString(), ''];
  for (const g of document.querySelectorAll('.glass')) {
    lines.push(g.innerText.trim());
    for (const el of g.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=password]),select,textarea')) if (el.value) lines.push((el.getAttribute('aria-label') || (el.labels && el.labels[0] && el.labels[0].innerText.split('\n')[0].trim()) || el.id) + ': ' + el.value);
    lines.push('', '---', '');
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' }));
  a.download = 'ai-continuity-engine-result.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
