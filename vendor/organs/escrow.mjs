// escrow.mjs — the spore tier: writes held while a mind is under suspicion, applied when it is released, discarded when
// it is killed. Nothing held is ever applied without a release.
//   empty()                        a ledger holding nothing
//   hold(ledger, mind, entry)      → a new ledger with the entry held under that mind
//   release(ledger, mind)          → { ledger, applied }   the mind's held entries, now to be written
//   discard(ledger, mind)          → { ledger, discarded } the mind's held entries, never to be written
//   held(ledger, mind)             → how many entries the mind has held
// Pure: a ledger is never changed in place.
export const empty = () => ({});
const key = (m) => String(m);
export function hold(ledger, mind, entry) {
  const l = ledger && typeof ledger === 'object' ? ledger : {};
  return { ...l, [key(mind)]: [...(Array.isArray(l[key(mind)]) ? l[key(mind)] : []), entry] };
}
function take(ledger, mind) {
  const l = ledger && typeof ledger === 'object' ? ledger : {}, rest = { ...l };
  const out = Array.isArray(l[key(mind)]) ? l[key(mind)] : [];
  delete rest[key(mind)];
  return { ledger: rest, out };
}
export function release(ledger, mind) { const { ledger: l, out } = take(ledger, mind); return { ledger: l, applied: out }; }
export function discard(ledger, mind) { const { ledger: l, out } = take(ledger, mind); return { ledger: l, discarded: out }; }
export const held = (ledger, mind) => (ledger && Array.isArray(ledger[key(mind)]) ? ledger[key(mind)].length : 0);

export default { empty, hold, release, discard, held };
