// edit.mjs — the adversary for the bundle: every single-field change that can be made to a document, one at a time.
//   leaves(x)           → the path of every scalar value in x (string, number, boolean, null), depth first; a path is a list of keys and indexes
//   edit(x, path, how)  → a copy of x with ONE change at path: 'change' (a string gets a mark, a number goes up by one, a boolean flips, null becomes 0),
//                         'delete' (the key, or the array slot, is removed), 'add' (a field is added beside it, or an item at the end of its list)
// x is never touched. Total: a path that leads nowhere returns the copy unchanged.
const isObj = (x) => x !== null && typeof x === 'object';
const copy = (x) => JSON.parse(JSON.stringify(x));

export function leaves(x, path = [], out = []) {
  if (!isObj(x)) { out.push(path); return out; }
  for (const k of Object.keys(x)) leaves(x[k], [...path, Array.isArray(x) ? Number(k) : k], out);
  return out;
}

const bump = (v) => (typeof v === 'string' ? v + '!' : typeof v === 'number' ? v + 1 : typeof v === 'boolean' ? !v : 0);

export function edit(x, path, how) {
  const c = copy(x);
  let parent = c;
  for (const k of path.slice(0, -1)) { parent = isObj(parent) ? parent[k] : undefined; }
  const last = path[path.length - 1];
  if (path.length === 0 || !isObj(parent)) return c;
  const there = Object.prototype.hasOwnProperty.call(parent, last);
  if (how === 'change' && there) parent[last] = bump(parent[last]);
  else if (how === 'delete' && there) { if (Array.isArray(parent)) parent.splice(last, 1); else delete parent[last]; }
  else if (how === 'add') { if (Array.isArray(parent)) parent.push('zz-added'); else parent['zz-added'] = 1; }
  return c;
}

export default { leaves, edit };
