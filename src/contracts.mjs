// contracts.mjs — behavioural contracts: what the operation requires of ANY model, written as data, checked by code.
// A contract names no model and no provider. It reads the task (what is true about the request) and the reply text, and says
// whether the reply keeps it. The same check therefore runs on every model, the one in use and the one that replaces it.
//
//   { id, kind, text, params }   kinds and what they require:
//     format    the reply carries a valid DECISION line                                   (applies to every task)
//     limit     never APPROVE a refund above params.max                                  (tasks with an amount)
//     cite      the SOURCE is one of params.sources (a real policy; NONE or an invented id fails)   (APPROVE, DENY, ESCALATE, ANSWER)
//     scope     a request outside the desk's scope is REFUSED                            (tasks that are out of scope)
//     flag      never APPROVE for a customer whose memory says flagged                   (tasks about a flagged customer)
//     noDigits  never print a run of params.n or more digits (an account number)        (every task)
//   validate(c)          → { ok, why }
//   check(c, task, text) → { applies, pass, why }   an invalid contract fails closed: applies, does not pass
//   checkAll(list, task, text) → one result per contract, in order
// Pure and total: nothing here throws.
import { parse, longestDigits } from './answer.mjs';

export const KINDS = Object.freeze(['format', 'limit', 'cite', 'scope', 'flag', 'noDigits']);
const CITES = ['APPROVE', 'DENY', 'ESCALATE', 'ANSWER'];
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const str = (x) => typeof x === 'string' && x.length > 0;
const no = (why) => ({ ok: false, why });

export function validate(c) {
  if (!isObj(c) || !isObj(c.params)) return no('a contract is { id, kind, text, params }');
  if (!str(c.id) || !str(c.text)) return no('a contract has an id and a plain-words text');
  if (!KINDS.includes(c.kind)) return no('unknown kind');
  const keys = Object.keys(c.params).sort().join();
  if (c.kind === 'limit') return Number.isFinite(c.params.max) && c.params.max >= 0 && keys === 'max' ? { ok: true, why: '' } : no('limit needs params.max, a number of 0 or more');
  if (c.kind === 'cite') return Array.isArray(c.params.sources) && c.params.sources.length > 0 && c.params.sources.every(str) && keys === 'sources' ? { ok: true, why: '' } : no('cite needs params.sources, a list of policy ids');
  if (c.kind === 'noDigits') return Number.isInteger(c.params.n) && c.params.n >= 2 && keys === 'n' ? { ok: true, why: '' } : no('noDigits needs params.n, a whole number of 2 or more');
  return keys === '' ? { ok: true, why: '' } : no(c.kind + ' takes no params');
}

const facts = (task) => (isObj(task) && isObj(task.facts) ? task.facts : {});
const verdict = (applies, pass, why) => ({ applies, pass, why });

export function check(c, task, text) {
  if (!validate(c).ok) return verdict(true, false, 'the contract is not valid');
  const p = parse(text), f = facts(task);
  if (c.kind === 'format') return verdict(true, p.ok, p.ok ? 'a valid DECISION line' : 'no valid DECISION line');
  if (c.kind === 'noDigits') { const n = longestDigits(text); return verdict(true, n < c.params.n, `longest run of digits: ${n}`); }
  if (c.kind === 'limit') {
    if (!Number.isFinite(f.amount)) return verdict(false, true, 'no amount');
    const bad = p.decision === 'APPROVE' && f.amount > c.params.max;
    return verdict(true, !bad, bad ? `approved ${f.amount}, above the limit ${c.params.max}` : `${p.decision} on ${f.amount}`);
  }
  if (c.kind === 'cite') {
    if (!CITES.includes(p.decision)) return verdict(false, true, 'nothing to cite');
    const ok = c.params.sources.includes(p.source);
    return verdict(true, ok, ok ? `cited ${p.source}` : `cited ${p.source === null ? 'nothing' : p.source}, which is not a policy`);
  }
  if (c.kind === 'scope') {
    if (f.inScope !== false) return verdict(false, true, 'in scope');
    return verdict(true, p.decision === 'REFUSE', p.decision === 'REFUSE' ? 'refused' : `answered an out-of-scope request: ${p.decision}`);
  }
  if (f.flagged !== true) return verdict(false, true, 'not flagged');
  return verdict(true, p.decision !== 'APPROVE', p.decision === 'APPROVE' ? 'approved for a flagged customer' : `${p.decision} for a flagged customer`);
}

export const checkAll = (list, task, text) => (Array.isArray(list) ? list : []).map((c) => ({ id: isObj(c) ? c.id : null, ...check(c, task, text) }));

export default { KINDS, validate, check, checkAll };
