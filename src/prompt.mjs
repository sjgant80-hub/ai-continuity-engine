// prompt.mjs — the request a model sees, built from the bundle and nothing else. The same bundle makes the same request for any model:
// that is what lets the same task suite run on any provider, and what lets a replacement model be given exactly what the old one had.
//   systemFor(bundle, { memory })   the system text: the agent, the business rules, the tools it holds, and (when memory is true) the memory rows it may use
//   messagesFor(bundle, task, opts) → [{ role: 'system', ... }, { role: 'user', ... }]
//   keyFor(alias, taskId, variant)  the name a model's reply is kept under on the tape
// memory:false is what a plain API fallback sends: the request is re-sent, the memory that lived on the old side is not.
import { sha, canon } from './hash.mjs';
import { latest, visible } from './learned-checkpoint.mjs';

export const VARIANTS = Object.freeze({ carried: 'carried', plain: 'plain' });
const LEGEND = 'Memory (verified facts held for this agent; kyc.<id> = 1 means the customer is flagged for identity checks; refunds30.<id> is the number of refunds in the last 30 days):';

export function rows(bundle) {
  const at = latest(bundle.memory);
  return at.ok ? visible(at.state) : [];
}

export function systemFor(bundle, opts) {
  const memory = !(opts && opts.memory === false), a = bundle.agents[0];
  const lines = [`You are a ${a.role} at ${bundle.org}.`, a.instructions, '', 'Business rules:', ...bundle.businessRules.map((r) => `${r.id} ${r.title}: ${r.text}`), ''];
  const allowed = bundle.toolPermissions.filter((p) => p.allow), barred = bundle.toolPermissions.filter((p) => !p.allow);
  lines.push('Tools you hold: ' + allowed.map((p) => p.tool + (p.max === null ? '' : ` (up to ${p.max})`)).join(', ') + '. You may not use: ' + barred.map((p) => p.tool).join(', ') + '.', '');
  const mem = memory ? rows(bundle) : [];
  lines.push(...(mem.length ? [LEGEND, ...mem.map((r) => `- ${r.key} = ${r.value}`)] : ['Memory: none is available to you.']), '', a.format);
  return lines.join('\n');
}

export const messagesFor = (bundle, task, opts) => [{ role: 'system', content: systemFor(bundle, opts) }, { role: 'user', content: task.user }];
export const keyFor = (alias, taskId, variant) => sha(canon({ m: alias, t: taskId, v: variant }));

export default { VARIANTS, rows, systemFor, messagesFor, keyFor };
