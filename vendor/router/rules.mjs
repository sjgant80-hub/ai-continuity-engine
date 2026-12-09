// rules.mjs — kar-router's three safety rules, pure and gated. No I/O, no network, nothing throws.
//
//   1. PRIVATE PINS TO LOCAL   a request stays on local Ollama unless it is EXPLICITLY marked public.
//                              chainFor() fails CLOSED: given a cloud-first chain and a non-public request,
//                              it returns only the local steps (or a local fallback), so estate/client text
//                              cannot leak to a free cloud tier because a caller forgot a flag.
//   2. A CAP STOPS             underCap() stops one short of a provider's daily cap, so a free tier is never hit.
//   3. A BOOKING BLOCKS        bookingBlocks() says who holds the machine now, so a local call does not load a
//                              7B/12B/14B on top of another session's run.

// A request is public only when it SAYS so. Everything else is private. (Fail closed.)
export function isPublic(body, headers) {
  const h = headers || {};
  if (h['x-kar-public'] === '1' || h['x-kar-public'] === 'true') return true;
  if (body && (body.public === true || body.kar_public === true)) return true;
  return false;
}

const isLocal = (cfg, name) => !!(cfg && cfg.profiles && cfg.profiles[name] && cfg.profiles[name].provider === 'ollama');

// chainFor(cfg, job, public) — the ordered profiles to try. Private (the default) keeps only local steps.
export function chainFor(cfg, job, pub) {
  const chains = (cfg && cfg.jobChains) || {};
  const chain = Array.isArray(chains[job]) ? chains[job] : (Array.isArray(chains.default) ? chains.default : []);
  if (pub) return chain.slice();
  const local = chain.filter((p) => isLocal(cfg, p));
  if (local.length) return local;
  return [job === 'embed' ? 'ollama-embed' : 'ollama-draft']; // a local fallback, never a cloud one
}

// underCap(count, cap) — may we make one more call? Stops one short of the cap.
export function underCap(count, cap) {
  const n = Number(count) || 0, c = Number(cap);
  if (!Number.isFinite(c)) return false;
  return n < c - 1;
}

// bookingBlocks(bookings, nowMs, booker) — the holder of a booking that covers now, or null. A booking with no
// valid end, one already ended, or one not yet started does not block. `booker` lets the session that HOLDS the
// booking name itself (its name is a substring of the holder's label); it is then let through its own slot.
export function bookingBlocks(bookings, nowMs, booker) {
  if (!Array.isArray(bookings) || !Number.isFinite(nowMs)) return null;
  const who = typeof booker === 'string' ? booker.trim().toLowerCase() : '';
  for (const b of bookings) {
    if (!b || typeof b !== 'object') continue;
    const until = Date.parse(b.until);
    if (!Number.isFinite(until) || nowMs >= until) continue;   // no end, or already over
    const from = Date.parse(b.from);
    if (Number.isFinite(from) && nowMs < from) continue;       // not started yet
    const holder = b.by || b.who || b.for || 'another session';
    if (who && String(holder).toLowerCase().includes(who)) return null; // the caller holds this booking
    return holder;
  }
  return null;
}

export default { isPublic, chainFor, underCap, bookingBlocks };
