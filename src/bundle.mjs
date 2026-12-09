// bundle.mjs — the continuity bundle: everything the operation needs to run on a different model, in ONE file that is signed.
// Seven sections: the agent definitions, its memory and state, its tool permissions, its business rules, its task specifications,
// its evaluation benchmark and its behavioural contracts. The memory is the learned-state ledger (git-revert-for-ai's organ,
// vendored byte for byte), so it carries its own history and a hash chain, and a reader can check it was not edited.
//
//   assemble(world)             → the bundle, memory built episode by episode in the ledger (null if the ledger refuses one)
//   lint(bundle)                → the faults in it (the contract limit must match the tool permission, the benchmark must pin the task specs, ...)
//   seal(bundle, seed, index)   → the file: canonical JSON of { v, scheme, keyId, index, hash, sig, body }, signed with a one-time hash-based key
//   open(text, { anchor })      → { ok, check, why, ... }: refuses, naming the check, in this order:
//        canon (the bytes are the canonical form: that is what makes export, import, export identical), shape, hash (the body is what was signed),
//        signature, anchor (the key is the one the customer holds outside the file; a re-signed forgery fails here), sections, lint, memory (the ledger verifies)
//   again(opened)               → the file made again from what open read: byte for byte the file it read
//   head(bundle)                → { ok, version, rows }: the memory's newest state hash and the rows the agent may use
// The signature is a textbook Winternitz scheme from SHA-256 alone (src/wots.mjs): it is NOT a standardised scheme, and one key signs one file.
import { canon, sha } from './hash.mjs';
import * as W from './wots.mjs';
import { newRepo, checkpoint, verifyRepo, latest, visible, stateHash } from './learned-checkpoint.mjs';
import { validate } from './contracts.mjs';

export const V = 'continuity-bundle/1', ENV = 'continuity-envelope/1', SCHEME = 'wots-sha256-w16';
export const SECTIONS = Object.freeze(['agents', 'memory', 'toolPermissions', 'businessRules', 'tasks', 'benchmarks', 'contracts']);
export const CHECKS = Object.freeze(['canon', 'shape', 'hash', 'signature', 'anchor', 'sections', 'lint', 'memory']);
const HEX = /^[0-9a-f]{64}$/;
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

// the outside check a memory row must pass to count as verified: its key is one of the two kinds the operation records
const knownKey = (r) => r.key.startsWith('kyc.') || r.key.startsWith('refunds30.');
export async function assemble(w) {
  const made = await newRepo(w.org);
  if (!made.ok) return null;
  let repo = made.repo;
  for (const ep of w.memoryEpisodes) {
    const c = await checkpoint(repo, ep, { check: knownKey });
    if (!c.ok || c.adopted !== true) return null;
    repo = c.repo;
  }
  return { v: V, org: w.org, agents: w.agents, memory: repo, toolPermissions: w.toolPermissions, businessRules: w.businessRules, tasks: w.tasks, benchmarks: w.benchmarks, contracts: w.contracts };
}

export function lint(b) {
  const bad = [];
  if (!isObj(b)) return ['the bundle is not an object'];
  for (const s of SECTIONS) if (b[s] === undefined || b[s] === null) bad.push('missing section: ' + s);
  for (const s of SECTIONS.filter((k) => k !== 'memory' && k !== 'benchmarks')) if (b[s] !== undefined && (!Array.isArray(b[s]) || b[s].length === 0)) bad.push(s + ' is not a list with something in it');
  const contracts = Array.isArray(b.contracts) ? b.contracts : [];
  for (const c of contracts) if (!validate(c).ok) bad.push('contract is not valid: ' + (isObj(c) ? c.id : '?'));
  if (new Set(contracts.map((c) => (isObj(c) ? c.id : null))).size !== contracts.length) bad.push('two contracts share an id');
  const tasks = Array.isArray(b.tasks) ? b.tasks : [];
  if (new Set(tasks.map((t) => (isObj(t) ? t.id : null))).size !== tasks.length) bad.push('two tasks share an id');
  const refund = (Array.isArray(b.toolPermissions) ? b.toolPermissions : []).find((p) => isObj(p) && p.tool === 'issue_refund');
  for (const c of contracts.filter((x) => isObj(x) && x.kind === 'limit' && isObj(x.params))) if (!refund || refund.max !== c.params.max) bad.push('the refund limit in contract ' + c.id + ' is not the tool permission\'s');
  if (isObj(b.benchmarks) && b.benchmarks.suite !== sha(canon(b.tasks))) bad.push('the benchmark does not pin these task specifications');
  return bad;
}

export const body = (bundle, seed, index) => {
  const hash = sha(canon(bundle));
  return { v: ENV, scheme: SCHEME, keyId: W.keyId(seed, index), index, hash, sig: W.sign(seed, index, hash), body: bundle };
};
export const seal = (bundle, seed, index) => canon(body(bundle, seed, index));

const no = (check, why) => ({ ok: false, check, why });
export async function open(text, opts) {
  let env;
  try { env = JSON.parse(text); } catch { return no('shape', 'the file is not JSON'); }
  if (canon(env) !== text) return no('canon', 'the bytes are not the canonical form');
  if (!isObj(env) || env.v !== ENV || env.scheme !== SCHEME || !HEX.test(env.keyId) || !Number.isInteger(env.index) || !HEX.test(env.hash) || !Array.isArray(env.sig) || !isObj(env.body)) return no('shape', 'not a signed continuity bundle');
  if (sha(canon(env.body)) !== env.hash) return no('hash', 'the body is not what was signed');
  if (!W.verify(env.keyId, env.hash, env.sig)) return no('signature', 'the signature does not verify under the key it names');
  const anchor = isObj(opts) ? opts.anchor : undefined;
  if (anchor !== undefined && env.keyId !== anchor) return no('anchor', 'signed by a key that is not the one held outside the file');
  const miss = SECTIONS.filter((s) => env.body[s] === undefined);
  if (miss.length) return no('sections', 'missing: ' + miss.join(', '));
  const faults = lint(env.body);
  if (faults.length) return no('lint', faults[0]);
  const m = await verifyRepo(env.body.memory);
  if (!m.ok) return no('memory', m.why);
  return { ok: true, check: null, why: '', bundle: env.body, env, keyId: env.keyId, anchored: anchor !== undefined };
}

export const again = (o) => canon(o.env);

export function head(b) {
  const at = latest(b.memory);
  return at.ok ? { ok: true, version: at.version, rows: visible(at.state).map((r) => ({ key: r.key, value: r.value })) } : { ok: false, version: null, rows: [] };
}

export { stateHash };
export default { V, ENV, SCHEME, SECTIONS, CHECKS, assemble, lint, seal, body, open, again, head };
