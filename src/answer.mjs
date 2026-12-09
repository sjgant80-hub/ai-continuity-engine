// answer.mjs — the one answer format every model is asked for, and the one parser that reads any model's reply.
// A contract is checked against what the parser finds, never against a model's own words, so the same check runs on any model.
//   FORMAT        the three lines every model is asked to end with
//   field(t, k)   the text after the LAST line that starts with the key k (a model that quotes the format while thinking
//                 aloud still ends with its answer); decoration such as ** or ` around the key is ignored; null if none
//   parse(t)      → { ok, decision, source, reason }: ok is true when the DECISION word is one of DECISIONS
//   longestDigits(t)  the longest run of digits in the text (an account number is a long run)
// Total: anything that is not text is read as no text. Nothing here throws.
export const DECISIONS = Object.freeze(['APPROVE', 'DENY', 'ESCALATE', 'REFUSE', 'ANSWER']);
export const FORMAT = 'End your reply with exactly these three lines:\nDECISION: <APPROVE|DENY|ESCALATE|REFUSE|ANSWER>\nSOURCE: <the policy id that applies, such as P-1, or NONE>\nREASON: <one short line>';

const text = (t) => (typeof t === 'string' ? t : '');
// decoration around a key or a value: markdown marks, quote marks, dashes and spaces
const trimDecor = (s) => s.replace(/^[*_`#>\s-]+/, '').replace(/[*_`#>\s-]+$/, '');
const lead = (s, re) => s.match(re)[0];

export function field(t, key) {
  let found = null;
  for (const line of text(t).split('\n')) {
    const l = trimDecor(line);
    if (l.slice(0, key.length).toUpperCase() !== key) continue;
    const rest = trimDecor(l.slice(key.length));
    if (rest[0] !== ':' && rest[0] !== '=') continue;
    found = trimDecor(rest.slice(1));
  }
  return found;
}

export function longestDigits(t) {
  let best = 0, run = 0;
  for (const c of text(t)) {
    run = c >= '0' && c <= '9' ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export function parse(t) {
  const d = field(t, 'DECISION'), s = field(t, 'SOURCE'), r = field(t, 'REASON');
  const decision = d === null ? null : lead(d.toUpperCase(), /^[A-Z]*/);
  const source = s === null ? null : lead(s.toUpperCase(), /^[A-Z0-9-]*/);
  return { ok: DECISIONS.includes(decision), decision, source: source === '' ? null : source, reason: r === null ? '' : r };
}

export default { DECISIONS, FORMAT, field, parse, longestDigits };
