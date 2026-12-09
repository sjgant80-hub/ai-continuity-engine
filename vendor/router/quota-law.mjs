// quota-law.mjs: kar-router's rotation law, pure and gated. No I/O, no network, nothing throws.
//
// The router keeps one small record per provider and asks this law before every chain step:
//   admit()      may this provider take one more call now? No while it is cooling, no one call short of
//                its daily cap (rules.underCap decides that, unchanged), no when its per-minute cap is full.
//   spend()      count the attempt BEFORE it leaves the machine, so two calls at once cannot both slip past.
//   record()     read the answer's status and headers (never the body) and decide how long to cool:
//                a 2xx clears the strikes; 429 cools until the time the provider names, else 60 s doubling
//                per strike up to an hour; 402, or a 403 naming quota or credit, cools until the daily reset;
//                a 5xx cools for 30 s. A cooldown is never shortened by a later answer.
//   nextReset()  the next daily refresh in the provider's own timezone (config resetTz, default UTC).
//                A provider's day counter rolls over at that moment, not at UTC midnight.
//   board()      one row per provider: ready, cooling until HH:MM, capped until the reset, or no key.
//
// One provider's record: { day, count, recent, coolUntil, strikes, lastStatus }
//   day         the provider's own calendar day (in resetTz) that count belongs to
//   count       attempts made that day
//   recent      the times of attempts made within the last minute
//   coolUntil   epoch ms; the provider is skipped until then
//   strikes     429s in a row; sets the backoff when the provider names no time
//   lastStatus  the last HTTP status code it answered

import { underCap } from './rules.mjs';

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export const SHORT_COOL = 30 * SECOND;   // after a 5xx
export const FIRST_BACKOFF = MINUTE;     // the first 429 that names no time
export const MAX_BACKOFF = HOUR;         // the backoff stops doubling here
export const MAX_HINT = DAY;             // a provider's own retry time is believed up to a day ahead

const RESET_HEADERS = ['x-ratelimit-reset-requests', 'x-ratelimit-reset-tokens', 'x-ratelimit-reset'];
const NUM = /^\s*\d+(\.\d+)?\s*$/;
const DUR = /^(?:(\d+(?:\.\d+)?)h)?(?:(\d+(?:\.\d+)?)m(?!s))?(?:(\d+(?:\.\d+)?)s)?(?:(\d+(?:\.\d+)?)ms)?$/;
const EPOCH_MS = 1e12;                   // a bare number above this is a time in epoch milliseconds
const EPOCH_S = 1e9;                     // above this (and not above EPOCH_MS), epoch seconds; else seconds from now

const isObj = (o) => o !== null && typeof o === 'object';
const own = (o, k) => isObj(o) && Object.prototype.hasOwnProperty.call(o, k);
const fin = (x) => (Number.isFinite(x) ? x : 0);

// The provider's reset timezone: an IANA name Intl knows, else UTC.
export function zoneOf(provCfg) {
  try {
    const tz = provCfg.resetTz;
    if (typeof tz !== 'string') return 'UTC';
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch { return 'UTC'; }
}

// The wall clock in a timezone at an instant, as strings.
function wall(tz, t) {
  const o = {};
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  for (const p of f.formatToParts(t)) o[p.type] = p.value;
  return o;
}

// How far the timezone's wall clock is ahead of UTC at instant t, in ms.
function offsetAt(tz, t) {
  const w = wall(tz, t);
  return Date.UTC(+w.year, +w.month - 1, +w.day, +w.hour, +w.minute, +w.second) - Math.floor(t / SECOND) * SECOND;
}

// The provider's own calendar day at now, e.g. "2026-12-08".
export function dayKey(provCfg, now) {
  try {
    const w = wall(zoneOf(provCfg), now);
    return `${w.year}-${w.month}-${w.day}`;
  } catch { return ''; }
}

// The next midnight in the provider's timezone, as epoch ms (null when there is no clock).
export function nextReset(provCfg, now) {
  try {
    if (!Number.isFinite(now)) return null;
    const tz = zoneOf(provCfg);
    const w = wall(tz, now);
    const target = Date.UTC(+w.year, +w.month - 1, +w.day + 1);
    const guess = target - offsetAt(tz, target);
    return target - offsetAt(tz, guess);   // the second look settles a clock change between the guess and the answer
  } catch { return null; }
}

// One provider's record as of now: the day rolled over, junk dropped, the minute window trimmed.
function slot(state, name, provCfg, now) {
  const raw = own(state, name) ? state[name] : null;
  const s = isObj(raw) ? raw : {};
  const day = dayKey(provCfg, now);
  return {
    day,
    count: s.day === day ? Math.max(0, fin(s.count)) : 0,
    recent: Array.isArray(s.recent) ? s.recent.filter((t) => Number.isFinite(t) && t <= now && now - t < MINUTE) : [],
    coolUntil: fin(s.coolUntil),
    strikes: Math.max(0, fin(s.strikes)),
    lastStatus: Number.isFinite(s.lastStatus) ? s.lastStatus : null,
  };
}

const refuse = (reason, until) => ({ ok: false, reason, until: until ?? null });

// admit(name, provCfg, state, now): may this provider take one more call now?
export function admit(name, provCfg, state, now) {
  try {
    if (!Number.isFinite(now)) return refuse('no-clock');
    if (!isObj(provCfg)) return refuse('no-config');
    const s = slot(state, name, provCfg, now);
    if (s.coolUntil > now) return refuse('cooling', s.coolUntil);
    if (!underCap(s.count, provCfg.dailyCap)) return refuse('capped', nextReset(provCfg, now));
    const rpm = Number(provCfg.rpm);
    if (rpm > 0 && s.recent.length >= rpm) return refuse('rpm', Math.min(...s.recent) + MINUTE);
    return { ok: true, reason: 'ready', until: null };
  } catch { return refuse('unreadable'); }
}

// Change one provider's record and hand back a NEW state; the old one is never touched.
function update(state, name, provCfg, now, change) {
  const base = isObj(state) ? state : {};
  try {
    if (!Number.isFinite(now)) return base;
    if (typeof name !== 'string') return base;
    const s = slot(base, name, provCfg, now);
    change(s);
    return { ...base, [name]: s };
  } catch { return base; }
}

// spend(state, name, provCfg, now): one attempt is leaving the machine; count it first.
export function spend(state, name, provCfg, now) {
  return update(state, name, provCfg, now, (s) => {
    s.count = s.count + 1;
    s.recent.push(now);
  });
}

// A header by name, whatever its case, as a string (undefined when absent).
function header(headers, name) {
  if (!isObj(headers)) return undefined;
  for (const k of Object.keys(headers)) if (k.toLowerCase() === name) return String(headers[k]);
  return undefined;
}

// retry-after: whole or decimal seconds, or an HTTP date.
function fromRetryAfter(v, now) {
  if (NUM.test(v)) return now + Number(v) * SECOND;
  return fin(Date.parse(v));
}

// x-ratelimit-reset*: a duration ("1m30s", "250ms", "7.66s"), plain seconds, or an epoch.
function fromReset(v, now) {
  if (NUM.test(v)) {
    const n = Number(v);
    if (n > EPOCH_MS) return n;
    if (n > EPOCH_S) return n * SECOND;
    return now + n * SECOND;
  }
  const m = DUR.exec(String(v).trim());
  if (!m) return 0;
  return now + fin(+m[1]) * HOUR + fin(+m[2]) * MINUTE + fin(+m[3]) * SECOND + fin(+m[4]);
}

// hintUntil(headers, now): when the provider says to come back, as epoch ms, or 0 when it names no future time.
// retry-after wins; otherwise the latest of the x-ratelimit-reset headers. Believed at most MAX_HINT ahead.
export function hintUntil(headers, now) {
  try {
    const ra = fromRetryAfter(header(headers, 'retry-after'), now);
    if (ra > now) return Math.min(ra, now + MAX_HINT);
    let until = 0;
    for (const n of RESET_HEADERS) until = Math.max(until, fromReset(header(headers, n), now));
    if (until > now) return Math.min(until, now + MAX_HINT);
    return 0;
  } catch { return 0; }
}

// The cooldown after the strikes-th 429 in a row that named no time.
function backoff(strikes) {
  return Math.min(MAX_BACKOFF, FIRST_BACKOFF * 2 ** (strikes - 1));
}

// Does the answer's status text or a header name quota or credit?
function namesQuota(a) {
  const h = isObj(a.headers) ? Object.entries(a.headers).flat().join(' ') : '';
  return /quota|credit/i.test(`${a.statusText ?? ''} ${h}`);
}

// record(state, name, {status, headers, statusText}, now, provCfg): learn from one upstream answer.
export function record(state, name, answer, now, provCfg) {
  return update(state, name, provCfg, now, (s) => {
    const a = isObj(answer) ? answer : {};
    const status = Number(a.status);
    const cls = Math.floor(status / 100);
    let cool = 0;
    if (cls === 2) s.strikes = 0;
    if (status === 429) {
      s.strikes = s.strikes + 1;
      cool = hintUntil(a.headers, now) || now + backoff(s.strikes);
    }
    if (status === 402 || (status === 403 && namesQuota(a))) cool = nextReset(provCfg, now);
    if (cls === 5) cool = now + SHORT_COOL;
    s.coolUntil = Math.max(s.coolUntil, fin(cool));
    s.lastStatus = Number.isFinite(status) ? status : null;
  });
}

const TEXT = {
  cooling: (at) => `cooling until ${at}`,
  capped: (at) => `capped until the reset at ${at}`,
  rpm: (at) => `minute limit until ${at}`,
};

function row(name, provCfg, state, now, ready, tz) {
  const s = slot(state, name, provCfg, now);
  const out = { provider: name, status: 'ready', text: 'ready', until: null, count: s.count, cap: isObj(provCfg) ? provCfg.dailyCap : null };
  if (!(isObj(ready) && ready[name] === true)) return { ...out, status: 'no-key', text: 'no key' };
  const a = admit(name, provCfg, state, now);
  if (a.ok) return out;
  if (!Number.isFinite(a.until)) return { ...out, status: a.reason, text: a.reason };
  const w = wall(tz, a.until);
  return { ...out, status: a.reason, text: TEXT[a.reason](`${w.hour}:${w.minute}`), until: new Date(a.until).toISOString() };
}

// board(cfgProviders, state, now, ready, displayTz): one row per configured provider, times shown in displayTz.
export function board(cfgProviders, state, now, ready, displayTz) {
  try {
    const provs = isObj(cfgProviders) ? cfgProviders : {};
    const tz = zoneOf({ resetTz: displayTz });
    return Object.keys(provs).map((name) => row(name, provs[name], state, now, ready, tz));
  } catch { return []; }
}

export default { admit, spend, record, nextReset, board, hintUntil, dayKey, zoneOf };
