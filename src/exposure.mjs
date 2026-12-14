// exposure.mjs — what a bad day costs, worked out from the buyer's own figures and a share this suite measured.
//   exposure({ perDay, days, cost }, { worse, of }) → { tasks, cost, share } or null
//     perDay  how many tasks the AI does for you in a day (a number you know)
//     days    how many days you would run on the replacement before the first provider is back (a number you choose)
//     cost    what one task that comes out wrong, or breaks a contract, costs you (a number you know)
//     worse   how many of the suite's tasks the drill found worse on that replacement, of `of` tasks
// It multiplies, and refuses anything that is not a plain number inside a sane range (a negative, a text, NaN, Infinity,
// a share above one) with null instead of a figure that looks right. No price or saving is built in: every figure is yours.
export const LIMITS = Object.freeze({ perDay: 10000000, days: 3650, cost: 1000000000 });

const num = (x, top) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= top;

export function exposure(input, measured) {
  const i = input || {}, m = measured || {};
  if (!num(i.perDay, LIMITS.perDay) || !num(i.days, LIMITS.days) || !num(i.cost, LIMITS.cost) || !num(m.of, 1000000) || m.of < 1 || !num(m.worse, m.of)) return null;
  const share = m.worse / m.of, tasks = i.perDay * i.days * share;
  return { share, tasks: Math.round(tasks), cost: Math.round(tasks * i.cost) };
}
