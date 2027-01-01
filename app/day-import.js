import { loadDiary, iso, date, meals, snapshot, lookup, categories, pieceOf } from './model.js'
import { validate } from './storage.js'
import { nutrients } from './nutrients.js'

// Only copy the selected meals and their food definitions. Leave unrelated
// history, goals, inventory and account settings on the receiving device.
export function readDays(data) {
  const source = loadDiary(validate(data))
  const days = [...new Set([...Object.keys(source.logs), ...Object.keys(source.steps || {})])]
    .filter((k) => Object.values(source.logs[k] || {}).flat().length || source.steps?.[k] != null)
    .sort()
    .reverse()
  if (!days.length) throw Error('This file has no food or step entries.')
  for (const d of days) {
    const count = source.steps?.[d]
    if (
      !/^\d{4}-\d\d-\d\d$/.test(d) ||
      iso(date(d)) !== d ||
      (count != null && (!Number.isInteger(count) || count < 0 || count > 200000)) ||
      Object.keys(source.logs[d] || {}).some((k) => !Object.hasOwn(meals, k) || !/^\d$/.test(k))
    )
      throw Error('Invalid date, step count or meal.')
  }
  return { source, days }
}
export function previewDay(s, source, d) {
  const saved = s.logs[d] || {}
  const list = []
  for (let m = 0; m < meals.length; m++) {
    const existing = [...(saved[m] || [])]
    for (const p of source.logs[d]?.[m] || []) {
      const food = lookup(source, p.id)
      const i = existing.findIndex(
        (r) =>
          (r.id === p.id || r.name === (typeof p.name === 'string' ? p.name : food.name)) &&
          r.unit === (typeof p.unit === 'string' ? p.unit : food.unit) &&
          r.q === p.q,
      )
      const duplicate = i !== -1
      if (duplicate) existing.splice(i, 1)
      list.push({ m, p, food, duplicate })
    }
  }
  return list
}
export function addDay(s, source, d, selected, takeSteps) {
  const rows = previewDay(s, source, d)
  const foods = new Map()
  const mapFood = (food) => {
    if (foods.has(food.id)) return foods.get(food.id)
    const existing = lookup(s, food.id)
    const id = existing ? crypto.randomUUID() : food.id
    let item = {
      id,
      name: food.name,
      unit: food.unit,
      qty: food.qty,
      note: typeof food.note === 'string' ? food.note : '',
    }
    if (food.parts) {
      item.parts = food.parts.map((p) => ({ id: mapFood(lookup(source, p.id)), q: p.q }))
      item.yield = food.yield
    } else {
      item.n = food.n
      if (categories.includes(food.category)) item.category = food.category
      if (pieceOf(food)) item.piece = food.piece
      item.more = nutrients.map((_, i) =>
        Number.isFinite(food.more?.[i]) && food.more[i] >= 0 ? food.more[i] : null,
      )
    }
    const same =
      existing &&
      existing.name === item.name &&
      existing.unit === item.unit &&
      existing.qty === item.qty &&
      (item.parts
        ? item.yield === existing.yield && JSON.stringify(item.parts) === JSON.stringify(existing.parts)
        : JSON.stringify(existing.n) === JSON.stringify(item.n) &&
          JSON.stringify(existing.more ?? nutrients.map(() => null)) === JSON.stringify(item.more))
    if (!same) s.foods.push(item)
    const result = same ? existing.id : id
    foods.set(food.id, result)
    return result
  }
  for (const i of new Set(selected)) {
    const { m, p, food, duplicate } = rows[i]
    if (duplicate) continue
    const id = mapFood(food)
    const entry = snapshot(s, { id, q: p.q })
    entry.n = p.n.slice()
    if (typeof p.name === 'string') entry.name = p.name
    if (typeof p.unit === 'string') entry.unit = p.unit
    const trace = p.trace
    if (
      Array.isArray(trace?.values) &&
      Array.isArray(trace.gaps) &&
      trace.values.length === nutrients.length &&
      trace.gaps.length === nutrients.length &&
      trace.values.every((x) => x === null || Number.isFinite(x)) &&
      trace.gaps.every((g) => Array.isArray(g) && g.every((x) => typeof x === 'string'))
    )
      entry.trace = trace
    else delete entry.trace
    s.logs[d] ??= {}
    ;(s.logs[d][m] ??= []).push(entry)
  }
  if (takeSteps && source.steps?.[d] != null) {
    s.steps ??= {}
    s.steps[d] = source.steps[d]
  }
}
