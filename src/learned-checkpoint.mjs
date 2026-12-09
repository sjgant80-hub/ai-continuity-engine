// learned-checkpoint.mjs — version control for what an agent has LEARNED: its memory rows and its adapter deltas (a
// LoRA-style sparse delta on top of frozen weights), not just the repository it lives in. Every learning episode is one
// checkpoint in a hash-chained ledger; any checkpoint can be read back, branched from, or reverted to, exactly.
//
// What is reused, not rewritten (vendor/organs, byte for byte): the ledger's own rules and its rollback are the roll
// engine's (roll.mjs: verifyLedger, head, rollback) over the sealed canonical form of genome-spec.mjs; a suspect source's
// episodes wait in the immune kernel's escrow (escrow.mjs) and are applied only on a release. Memory is verified-only,
// the assertion store's rule: a row that is not verified is kept, provisional, and influences nothing (visible()).
//
//   emptyState()                      the state before anything was learned
//   check(ep)                         → { ok, ep } | { ok:false, why }: the one shape an episode may have
//   learn(state, ep)                  → { ok, state }: the state with the episode in it (pure; order never matters)
//   derive(episodes) / without(state, { id } | { entity })   → { ok, state }: a state re-derived from episodes alone
//   intact(state)                     → true when the state is exactly what its own episodes derive (nothing hidden)
//   visible(state)                    → the verified rows, the only ones the agent may use
//   stateHash(state) / who(entity)    → sha-256 of the sealed canonical form / the commitment to an entity
//   startRepo(seal) / newRepo(label)  → { ok, repo }: a ledger with one entry, the seed, and its snapshot
//   checkpoint(repo, ep, deps)        → { ok, repo, entry, adopted?, held? }: learn one episode; deps = { check(row),
//                                       suspect(ep), controls: { previous, clones, 'plain-training', external } }
//   stateAt / latest / revert / branch / revertBefore, release / discard (escrow), verifyRepo
// An episode is adopted only when all four of the engine's controls say yes, and means by them: previous = the version
// before it is the very bytes the ledger names; clones = that version re-derives from its own episodes (no hidden
// state); plain-training = the new version re-derives from all its episodes by a plain fold; external = every row that
// claims to be verified passes the outside checker. A caller's own hand for a slot must say yes as well.
// Otherwise it is hibernated (written down with its reasons, never applied). Pure and total: nothing here throws.
import { canon, plain } from '../vendor/organs/genome-spec.mjs';
import { verifyLedger, head, rollback } from '../vendor/organs/roll.mjs';
import { hold, release as escrowRelease, discard as escrowDiscard } from '../vendor/organs/escrow.mjs';

export const STATE = 'learned-state/1';
export const REPO = 'learned-repo/1';
const KINDS = ['previous', 'clones', 'plain-training', 'external'];
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const IDX = /^(0|[1-9][0-9]{0,8})$/;
const HEX = /^[0-9a-f]{64}$/;
const MAX_ROWS = 1000;
const MAX_CELLS = 10000;
const MAX_AMOUNT = 1000000000;

const isId = (x) => typeof x === 'string' && ID.test(x);
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const no = (why) => ({ ok: false, why });
const call = (f, ...a) => { try { return typeof f === 'function' ? f(...a) : undefined; } catch { return undefined; } };
async function sha(text) {
  const bytes = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// ── the state and the episode ────────────────────────────────────────────────────────────────────────────────────
export const emptyState = () => ({ v: STATE, rows: {}, cells: {}, eps: {} });
const isState = (s) => isObj(s) && s.v === STATE && isObj(s.rows) && isObj(s.cells) && isObj(s.eps) && Object.keys(s).length === 4;

/** check(ep) → { ok, ep: a plain copy } or { ok: false, why }. */
export function check(x) {
  const e = plain(x);
  if (!isObj(e) || Object.keys(e).sort().join() !== 'delta,entity,id,rows') return no('an episode is { id, entity, rows, delta }');
  if (!isId(e.id) || !isId(e.entity)) return no('an episode id and an entity are plain names');
  if (!Array.isArray(e.rows) || e.rows.length > MAX_ROWS) return no('rows is a short list');
  const seen = new Set();
  for (const r of e.rows) {
    if (!isObj(r) || Object.keys(r).sort().join() !== 'id,key,value,verified') return no('a row is { id, key, value, verified }');
    if (!isId(r.id) || !r.id.startsWith(e.id + '.') || seen.has(r.id)) return no('a row id is its episode id, a dot, and a name no other row has');
    seen.add(r.id);
    if (!isId(r.key) || !Number.isSafeInteger(r.value) || r.value < 0 || typeof r.verified !== 'boolean') return no('a row has a plain key, a whole-number value and a verified flag');
  }
  if (!isObj(e.delta)) return no('delta is { tensor: { index: amount } }');
  let cells = 0;
  for (const [t, col] of Object.entries(e.delta)) {
    if (!isId(t) || !isObj(col)) return no('a tensor is a plain name holding indexes');
    for (const [i, a] of Object.entries(col)) {
      cells += 1;
      if (!IDX.test(i) || !Number.isSafeInteger(a) || a === 0 || Math.abs(a) > MAX_AMOUNT) return no('a delta cell is a whole index and a non-zero whole amount');
    }
  }
  if (cells > MAX_CELLS) return no('delta is a short list of cells');
  return { ok: true, ep: e };
}

// put(s, e): write a checked episode into a state in place; the reason it cannot go in, or null
function put(s, e) {
  if (s.eps[e.id] !== undefined) return 'this episode is already in the state';
  if (e.rows.some((r) => s.rows[r.id] !== undefined)) return 'a row of this episode is already in the state';
  for (const r of e.rows) s.rows[r.id] = { id: r.id, ep: e.id, entity: e.entity, key: r.key, value: r.value, verified: r.verified };
  for (const [t, col] of Object.entries(e.delta)) {
    const into = s.cells[t] ?? (s.cells[t] = {});
    for (const [i, a] of Object.entries(col)) { const v = (into[i] ?? 0) + a; if (v === 0) delete into[i]; else into[i] = v; }
    if (Object.keys(into).length === 0) delete s.cells[t];
  }
  s.eps[e.id] = e;
  return null;
}
const guard = (f) => { try { return f(); } catch { return no('this is not data a learned state can read'); } };

/** learn(state, ep) → { ok, state }: a new state with the episode in it. */
export function learn(stateIn, epIn) {
  return guard(() => {
    const s = plain(stateIn), c = check(epIn);
    if (!isState(s)) return no('not a learned state');
    if (!c.ok) return c;
    const why = put(s, c.ep);
    return why === null ? { ok: true, state: s } : no(why);
  });
}

/** derive(episodes) → { ok, state }: the state those episodes make from nothing, whatever their order. */
export function derive(list) {
  return guard(() => {
    const l = plain(list), s = emptyState();
    if (!Array.isArray(l)) return no('a list of episodes is needed');
    for (const x of l) {
      const c = check(x);
      if (!c.ok) return c;
      const why = put(s, c.ep);
      if (why !== null) return no(why);
    }
    return { ok: true, state: s };
  });
}

/** without(state, { id } or { entity }) → { ok, state }: re-derived from the episodes that are left. */
export function without(stateIn, pick) {
  return guard(() => {
    const s = plain(stateIn), p = plain(pick);
    if (!isState(s)) return no('not a learned state');
    if (!isObj(p) || (typeof p.id !== 'string') === (typeof p.entity !== 'string')) return no('name one episode id or one entity');
    return derive(Object.values(s.eps).filter((e) => (p.id === undefined ? e.entity !== p.entity : e.id !== p.id)));
  });
}

/** intact(state) → true when the state is exactly the one its own episodes derive: rows and cells hide nothing. */
export function intact(stateIn) {
  return guard(() => {
    const s = plain(stateIn);
    if (!isState(s)) return false;
    const d = derive(Object.values(s.eps));
    return d.ok === true && canon(d.state) === canon(s);
  }) === true;
}

/** visible(state) → the verified rows by id: the only memory the agent may use. */
export function visible(stateIn) {
  const s = plain(stateIn);
  return isState(s) ? Object.keys(s.rows).sort().map((k) => s.rows[k]).filter((r) => r.verified === true) : [];
}

export async function stateHash(state) {
  const c = canon(state);
  return c === null ? null : sha(c);
}
export async function who(entity) { return typeof entity === 'string' ? sha('learned-who/1|' + entity) : null; }

// ── the repository: a ledger in the roll engine's own entry shape, and one snapshot per version ──────────────────
// A repository is read where it stands and never changed: every call returns a new one that shares what did not change.
const isRepo = (r) => isObj(r) && r.v === REPO && typeof r.seal === 'string' && HEX.test(r.seal) && Array.isArray(r.ledger) && r.ledger.length > 0
  && isObj(r.blobs) && isObj(r.escrow) && Array.isArray(r.tombstones);
const isVersion = (e) => isObj(e) && (e.verdict === 'seed' || e.verdict === 'adopted');
const safe = (f) => async (...a) => { try { return await f(...a); } catch { return no('this is not data a repository can read'); } };

// add(ledger, body) → the ledger with one more entry: each is its own hash, chained to the one before (the seal, first)
async function add(ledger, seal, body) {
  const all = { n: ledger.length, prev: ledger.length === 0 ? seal : head(ledger), ...body };
  return [...ledger, { ...all, hash: await sha(canon(all)) }];
}
const bodyOf = (round, verdict, version, parent, more) => ({ round, verdict, version, sha: null, parent, changed: [], act: null, fitness: { base: null, got: null }, controls: null, why: [], ...more });

/** latest(repo) → { ok, state, version }: the baseline now. stateAt(repo, n): the baseline after entry n. */
export function stateAt(r, n) {
  return guard(() => {
    if (!isRepo(r)) return no('not a learned repository');
    const version = rollback(r.ledger, n), state = version === null ? undefined : r.blobs[version];
    return isState(state) ? { ok: true, state, version } : no('there is no such checkpoint');
  });
}
export const latest = (r) => guard(() => (isRepo(r) ? stateAt(r, r.ledger.length - 1) : no('not a learned repository')));

/** carry(repo, entry) → the repository with a hibernated entry written again at its end: a history rebuilt keeps the
 *  refusals that are not its own business. */
export const carry = safe(async (r, e) => {
  const at = latest(r);
  if (!at.ok) return at;
  if (!isObj(e) || e.verdict !== 'hibernated') return no('only a hibernated entry is carried');
  const { n, prev, hash, round, parent, ...rest } = e;
  return { ok: true, repo: { ...r, ledger: await add(r.ledger, r.seal, { ...rest, round: r.ledger.length, parent: at.version }) } };
});

/** startRepo(seal) → { ok, repo }: the seed entry and the empty state's snapshot. */
export async function startRepo(seal) {
  if (typeof seal !== 'string' || !HEX.test(seal)) return no('a seal is a sha-256 in hex');
  const s = emptyState(), h = await stateHash(s);
  return { ok: true, repo: { v: REPO, seal, ledger: await add([], seal, bodyOf(0, 'seed', h, null, {})), blobs: { [h]: s }, escrow: {}, tombstones: [] } };
}
export async function newRepo(label) {
  const c = canon({ v: 'learned-repo-seal/1', label });
  return c === null ? no('a label is plain data') : startRepo(await sha(c));
}

/** checkpoint(repo, ep, deps) → learn one episode, or hold it in escrow when its source is suspect, or hibernate it. */
export const checkpoint = safe(async (repo, epIn, deps) => {
  const c = check(epIn);
  if (!isRepo(repo)) return no('not a learned repository');
  if (!c.ok) return c;
  const ep = c.ep, at = latest(repo);
  if (!at.ok) return no('the version before it is missing');
  const round = repo.ledger.length, who0 = await who(ep.entity);
  if (call(deps?.suspect, ep) === true) {
    const entry = bodyOf(round, 'hibernated', ep.id, at.version, { act: 'escrow', why: ['held in escrow: its source is under suspicion'], who: who0, episode: ep.id });
    return { ok: true, held: true, repo: { ...repo, ledger: await add(repo.ledger, repo.seal, entry), escrow: hold(repo.escrow, ep.entity, ep) } };
  }
  const child = learn(at.state, ep);
  if (!child.ok) return child;
  const hand = (k) => { const h = isObj(deps?.controls) ? deps.controls[k] : undefined; return h === undefined || call(h, child.state, at.state) === true; };
  const controls = {
    previous: (await stateHash(at.state)) === at.version && hand('previous'),
    clones: intact(at.state) && hand('clones'),
    'plain-training': intact(child.state) && hand('plain-training'),
    external: ep.rows.every((r) => r.verified === false || call(deps?.check, r) === true) && hand('external'),
  };
  const failed = KINDS.filter((k) => controls[k] !== true), version = await stateHash(child.state);
  const adopted = failed.length === 0;
  const body = bodyOf(round, adopted ? 'adopted' : 'hibernated', adopted ? version : ep.id, at.version, {
    sha: adopted ? version : null, changed: ep.rows.map((r) => 'rows/' + r.id), act: 'learn', controls: adopted ? controls : null,
    why: failed.map((k) => 'it did not pass the control: ' + k), who: who0, episode: ep.id,
  });
  const ledger = await add(repo.ledger, repo.seal, body);
  return { ok: true, adopted, entry: ledger[ledger.length - 1], repo: { ...repo, ledger, blobs: adopted ? { ...repo.blobs, [version]: child.state } : repo.blobs } };
});

/** verifyRepo(repo, kept) → { ok }: the ledger holds from its seal to its head (the head kept elsewhere, when given),
 *  every version has exactly its snapshot, each snapshot is the bytes its entry names and re-derives from its
 *  episodes, and no snapshot is left over. */
export const verifyRepo = safe(async (r, kept) => {
  if (!isRepo(r)) return no('not a learned repository');
  const l = await verifyLedger(r.ledger, r.seal, kept ?? head(r.ledger));
  if (!l.ok) return no('the ledger breaks at entry ' + l.at);
  const versions = r.ledger.filter(isVersion).map((e) => e.version), keys = Object.keys(r.blobs);
  if (keys.length !== versions.length || !versions.every((v) => keys.includes(v))) return no('a snapshot is left over, or one is missing');
  for (const v of versions) if (!isState(r.blobs[v]) || (await stateHash(r.blobs[v])) !== v || !intact(r.blobs[v])) return no('a snapshot is not what the ledger says');
  return { ok: true };
});

// cut(repo, n) → the repository as it stood after entry n, and the episodes that came after (not in it any more)
const cut = safe(async (r, n) => {
  const v = await verifyRepo(r);
  if (!v.ok) return v;
  if (!Number.isInteger(n) || n < 0 || n >= r.ledger.length) return no('there is no such checkpoint');
  const ledger = r.ledger.slice(0, n + 1), keep = ledger.filter(isVersion).map((e) => e.version);
  const blobs = Object.fromEntries(Object.entries(r.blobs).filter(([h]) => keep.includes(h)));
  const dropped = r.ledger.slice(n + 1).filter((e) => e.verdict === 'adopted').map((e) => e.episode);
  return { ok: true, repo: { ...r, ledger, blobs }, dropped };
});
/** revert(repo, n) → { ok, repo, state, dropped }: back to checkpoint n; what was learned after it is listed. */
export const revert = safe(async (repo, n) => {
  const c = await cut(repo, n);
  return c.ok ? { ...c, state: stateAt(c.repo, n).state } : c;
});
/** branch(repo, n) → { ok, repo }: a second line that starts at checkpoint n; the first is as it was. */
export const branch = safe(async (repo, n) => {
  const c = await cut(repo, n);
  return c.ok ? { ok: true, repo: c.repo } : c;
});
/** revertBefore(repo, epId) → revert to the checkpoint just before that episode was learned. */
export const revertBefore = safe(async (r, epId) => {
  if (!isRepo(r)) return no('not a learned repository');
  const n = r.ledger.findIndex((e) => isObj(e) && e.verdict === 'adopted' && e.episode === epId);
  return n === -1 ? no('that episode was never learned here') : revert(r, n - 1);
});

/** release(repo, entity, deps) → apply the episodes held for an entity, in the order they came, through checkpoint.
 *  discard(repo, entity) → drop them: nothing held is ever applied without a release. */
export const release = safe(async (repo, entity, deps) => {
  if (!isRepo(repo)) return no('not a learned repository');
  const out = escrowRelease(repo.escrow, entity);
  let r = { ...repo, escrow: out.ledger };
  const entries = [];
  for (const ep of out.applied) {
    const got = await checkpoint(r, ep, { check: deps?.check, controls: deps?.controls });
    if (!got.ok) return got;
    r = got.repo;
    entries.push(got.entry);
  }
  return { ok: true, repo: r, entries };
});
export function discard(repo, entity) {
  return guard(() => {
    if (!isRepo(repo)) return no('not a learned repository');
    const out = escrowDiscard(repo.escrow, entity);
    return { ok: true, repo: { ...repo, escrow: out.ledger }, discarded: out.discarded.length };
  });
}

export default { STATE, REPO, emptyState, check, learn, derive, without, intact, visible, stateHash, who, startRepo, newRepo, stateAt, latest, carry, checkpoint, verifyRepo, revert, branch, revertBefore, release, discard };
