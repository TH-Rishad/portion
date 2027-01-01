// Combine two copies of a diary that were edited separately since a shared
// earlier version. An edit made on one side is always kept. Where both sides
// changed the same single value, the copy saved last wins.
const plain = (x) => !!x && typeof x === 'object' && !Array.isArray(x)
const sorted = (x) =>
  Array.isArray(x)
    ? x.map(sorted)
    : plain(x)
      ? Object.fromEntries(
          Object.keys(x)
            .sort()
            .map((k) => [k, sorted(x[k])]),
        )
      : x
const text = (x) => JSON.stringify(sorted(x)) ?? 'undefined'
const same = (a, b) => a === b || text(a) === text(b)
const keyed = (list) =>
  Array.isArray(list) &&
  list.every((x) => plain(x) && typeof x.id === 'string') &&
  new Set(list.map((x) => x.id)).size === list.length

function choose(base, a, b, later, join) {
  if (join === tally && a !== undefined && b !== undefined) return tally(base, a, b)
  if (same(a, b) || same(b, base)) return a
  if (same(a, base)) return b
  // Changed on one side and removed on the other: keep the change.
  if (a === undefined) return b
  if (b === undefined) return a
  return join ? join(base, a, b, later) : later === 'a' ? a : b
}
const fields = (join) => (base, a, b, later) => {
  if (!plain(a) || !plain(b)) return later === 'a' ? a : b
  const out = {}
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const get = (o) => (plain(o) && Object.hasOwn(o, k) ? o[k] : undefined)
    const value = choose(get(base), get(a), get(b), later, join)
    if (value !== undefined) out[k] = value
  }
  return out
}
// Foods, saved meals and workouts carry ids. Each one is kept whole so that,
// for example, a new serving size is never paired with the old nutrients.
function byId(base, a, b, later) {
  if (!keyed(a) || !keyed(b)) return later === 'a' ? a : b
  const index = (list) => new Map((keyed(list) ? list : []).map((x) => [x.id, x]))
  const [was, left, right] = [index(base), index(a), index(b)]
  return [...new Set([...left.keys(), ...right.keys()])]
    .map((id) => choose(was.get(id), left.get(id), right.get(id), later))
    .filter((x) => x !== undefined)
}
// Entries in a meal have no id of their own and the same food can be logged
// twice, so compare them by content and count.
function entries(base, a, b, later) {
  const split = (list) => {
    const left = [...(base || [])],
      added = []
    for (const x of list) {
      const i = left.findIndex((y) => same(x, y))
      if (i < 0) added.push(x)
      else left.splice(i, 1)
    }
    return { removed: left, added }
  }
  const ours = split(a),
    theirs = split(b)
  // One entry corrected on both sides is a single entry, not two.
  const spare = [...theirs.removed]
  for (const gone of ours.removed) {
    const i = spare.findIndex((x) => same(x, gone))
    if (i < 0) continue
    spare.splice(i, 1)
    const x = ours.added.findIndex((e) => e.id === gone.id),
      y = theirs.added.findIndex((e) => e.id === gone.id)
    if (x >= 0 && y >= 0) later === 'a' ? theirs.added.splice(y, 1) : ours.added.splice(x, 1)
  }
  const kept = [...(base || [])]
  for (const gone of [...ours.removed, ...spare])
    kept.splice(
      kept.findIndex((x) => same(x, gone)),
      1,
    )
  return [...kept, ...ours.added, ...theirs.added]
}
// Water is a running total for the day, so glasses added on each device add up.
function tally(base, a, b) {
  return Math.min(15000, Math.max(0, a + b - (base || 0)))
}
const anything = (base, a, b, later) =>
  Array.isArray(a) && Array.isArray(b) ? byId(base, a, b, later) : fields(anything)(base, a, b, later)
const rules = {
  foods: byId,
  combos: byId,
  logs: fields(fields(entries)),
  plans: fields(fields()),
  targets: fields(),
  workouts: fields(byId),
  water: fields(tally),
  profile: undefined,
  rotation: undefined,
}
export function mergeDiaries(base, ours, theirs, oursIsLater) {
  const later = oursIsLater ? 'a' : 'b'
  const out = {}
  for (const k of new Set([...Object.keys(ours), ...Object.keys(theirs)])) {
    const join = Object.hasOwn(rules, k) ? rules[k] : anything
    // Equal water totals can still be two different glasses, so always add them up.
    const value =
      k === 'water' && ours.water && theirs.water
        ? join(base.water, ours.water, theirs.water)
        : choose(base[k], ours[k], theirs[k], later, join)
    if (value !== undefined) out[k] = value
  }
  // A food deleted on one device may have been used on the other. Bring it back.
  const known = new Set(out.foods.map((f) => f.id))
  const pool = [...ours.foods, ...theirs.foods, ...base.foods]
  const need = [
    ...[out.logs, out.plans].flatMap((m) => Object.values(m).flatMap((d) => Object.values(d).flat())),
    ...out.combos.flatMap((c) => c.parts),
    ...out.foods.flatMap((f) => f.parts || []),
  ].map((p) => p.id)
  out.foods = [...out.foods]
  while (need.length) {
    const id = need.pop()
    if (known.has(id)) continue
    known.add(id)
    const food = pool.find((f) => f.id === id)
    if (!food) continue
    out.foods.push(food)
    need.push(...(food.parts || []).map((p) => p.id))
  }
  return structuredClone(out)
}
