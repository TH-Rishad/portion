import { extraSeed, perUnit } from './nutrients.js'
export const labels = ['Calories', 'Protein', 'Carbs', 'Fat', 'Fiber', 'Sodium'],
  units = ['kcal', 'g', 'g', 'g', 'g', 'mg'],
  meals = ['Breakfast', 'Lunch', 'Dinner', 'Snacks']
export const categories = [
  'Dairy',
  'Protein',
  'Vegetables',
  'Fruit',
  'Grains & bread',
  'Oils',
  'Condiments',
  'Snacks',
  'Drinks',
  'Frozen',
  'Other',
]
const seedCategory = {
  paratha: 'Frozen',
  wrap: 'Grains & bread',
  oil: 'Oils',
  salt: 'Condiments',
  knorr: 'Condiments',
  sugar: 'Condiments',
  coffee: 'Drinks',
  tea: 'Drinks',
  milk: 'Dairy',
  eagle: 'Dairy',
}
for (const id of 'egg chick raw salmon shrimp shrimpRaw prawn lentil mung red'.split(' '))
  seedCategory[id] = 'Protein'
// Foods saved before categories existed fall back to the sample list, then Other.
export const categoryOf = (f) =>
  categories.includes(f.category)
    ? f.category
    : (Object.hasOwn(seedCategory, f.id) && seedCategory[f.id]) || 'Other'
// A food measured in g or ml can also have a known weight for one piece.
export const pieceOf = (f) =>
  ['g', 'ml'].includes(f?.unit) && Number.isFinite(f.piece) && f.piece > 0 ? f.piece : null
export const colors = ['#0c755b', '#6856c7', '#e4a028', '#eb754f', '#328a58', '#4384bf']
export const defaults = [2000, 50, 275, 78, 28, 2300]
const base = [
  [
    'egg',
    'Whole egg',
    'egg',
    1,
    [82.94, 7.2848, 0.4176, 5.5158, 0, 82.36],
    '65 g with shell, about 58 g edible. Excludes cooking oil.',
  ],
  [
    'paratha',
    'Paratha',
    'piece',
    1,
    [240, 7, 40, 8, 6, 290],
    '80 g • US panel, sodium approximate. HK sticker lists 260 kcal at 80 g.',
  ],
  [
    'wrap',
    'Whole wheat tortilla',
    'wrap',
    1,
    [200, 7, 30, 6, 3.5, 389],
    '63 g • estimated nutrients and generic sodium.',
  ],
  [
    'chick',
    'Chicken breast, roasted',
    'g',
    100,
    [165, 31.02, 0, 3.57, 0, 74],
    'Skinless, plain. Use cooked weight.',
  ],
  [
    'raw',
    'Chicken breast, raw',
    'g',
    100,
    [120, 22.5, 0, 2.62, 0, 45],
    'Boneless, skinless. Use raw weight.',
  ],
  ['salmon', 'Atlantic salmon, raw', 'g', 110, [228.8, 22.46, 0, 14.76, 0, 65], 'Farmed • raw weight.'],
  ['shrimp', 'Prawns, cooked', 'g', 100, [99, 24, 0.2, 0.28, 0, 111], 'Peeled, plain.'],
  ['shrimpRaw', 'Prawns, raw', 'g', 100, [85, 20.1, 0, 0.51, 0, 119], 'Peeled, untreated.'],
  [
    'prawn',
    'Cooked prawn',
    'piece',
    1,
    [9.14, 2.22, 0.02, 0.03, 0, 10],
    'Based on 34 cooked peeled prawns per 314 g.',
  ],
  ['lentil', 'Plain boiled lentils', 'g', 100, [116, 9.02, 20.13, 0.38, 7.9, 2], 'No oil or salt.'],
  [
    'oil',
    'Pietro Coricelli avocado oil',
    'g',
    6,
    [53.73913, 0, 0, 6, 0, 0],
    'Pure oil • label estimate.',
  ],
  [
    'salt',
    'Meadows reduced-sodium salt',
    'g',
    1,
    [0, 0, 0, 0, 0, 266],
    '¼ level teaspoon estimated at 1.25 g.',
  ],
  [
    'knorr',
    'Knorr chicken cube',
    'cube',
    1,
    [30, 1, 1.8, 2, 0, 2400],
    '10 g • two 5 g servings per cube.',
  ],
  ['mung', 'Yellow split mung, dry', 'g', 100, [348, 24.5, 59.9, 1.2, 8, 15], 'Dry weight • estimate.'],
  ['red', 'Masoor, dry', 'g', 100, [358, 23.9, 63.1, 2.17, 10.8, 7], 'Red lentils • dry weight.'],
  [
    'coffee',
    'Davidoff Espresso 57',
    'g',
    1,
    [3.53, 0.122, 0.754, 0.005, 0, 0.37],
    '1 level tsp instant coffee, estimated.',
  ],
  [
    'tea',
    'Taj Mahal black tea',
    'tsp',
    1,
    [2, 0, 0.71, 0, 0, 7],
    '1 tsp for about 237 ml brewed, strained.',
  ],
  [
    'milk',
    'Skim milk powder',
    'g',
    19,
    [70.3, 6.7, 9.9161, 0.1368, 0, 104.31],
    '3 measured tsp • carbs, fat and sodium estimated.',
  ],
  [
    'eagle',
    'Nestlé Eagle condensed milk',
    'g',
    10,
    [32.9, 0.77, 5.59, 0.83, 0, 13],
    'Sweetened, full cream.',
  ],
  ['sugar', 'Taikoo sugar', 'g', 2, [8, 0, 2, 0, 0, 0], '½ level tsp, estimated.'],
].map(([id, name, unit, qty, n, note]) => ({ id, name, unit, qty, n, note, more: extraSeed[id] }))
const parts = (o) => Object.entries(o).map(([id, q]) => ({ id, q }))
const recipes = [
  {
    id: 'daal',
    name: 'Mixed mung & masoor daal',
    unit: 'g',
    qty: 100,
    yield: 630,
    parts: parts({ mung: 100, red: 100, oil: 6, salt: 1.25, knorr: 2 }),
    note: 'Weigh the finished daal including liquid, without the pot. The salt is approximately ¼ teaspoon.',
  },
  {
    id: 'latte',
    name: 'Davidoff milk coffee',
    unit: 'cup',
    qty: 1,
    yield: 1,
    parts: parts({ coffee: 1, milk: 19, sugar: 2 }),
    note: 'Dissolve in hot water.',
  },
  {
    id: 'chai',
    name: 'Taj Mahal milk tea',
    unit: 'cup',
    qty: 1,
    yield: 1,
    parts: parts({ tea: 1, milk: 19, eagle: 10, sugar: 2 }),
    note: 'Brew and strain the tea before adding the milk and sugar.',
  },
]
export function initial() {
  return {
    moreVersion: 1,
    foods: [...recipes, ...base],
    combos: [
      {
        id: 'combo1',
        name: 'Paratha, eggs, daal & coffee',
        parts: parts({ paratha: 1, egg: 3, daal: 100, latte: 1 }),
      },
      {
        id: 'combo2',
        name: 'Tortilla, chicken, eggs & tea',
        parts: parts({ wrap: 1, chick: 100, egg: 3, chai: 1 }),
      },
    ],
    logs: {},
    plans: {},
    inventory: {},
    targets: {},
    profile: null,
  }
}
export const lookup = (s, id) => s.foods.find((f) => f.id === id)
export const zeros = () => [0, 0, 0, 0, 0, 0]
export const sum = (ns) => ns.reduce((a, b) => a.map((x, i) => x + b[i]), zeros())
export const scale = (n, k) => n.map((v) => v * k)
export function nutrition(s, f, q = f.qty) {
  return f.parts
    ? scale(sum(f.parts.map((p) => nutrition(s, lookup(s, p.id), p.q))), q / f.yield)
    : scale(f.n, q / f.qty)
}
export function snapshot(s, p) {
  const f = lookup(s, p.id)
  return { ...p, name: f.name, unit: f.unit, trace: perUnit(s, f), n: nutrition(s, f, p.q) }
}
// Recipes hold plain foods, so a chosen recipe is replaced by its ingredients.
export function recipeParts(s, items) {
  const out = new Map()
  const add = (id, q) => out.set(id, (out.get(id) || 0) + q)
  for (const { id, q } of items) {
    const f = lookup(s, id)
    if (f.parts) for (const p of f.parts) add(p.id, (p.q * q) / f.yield)
    else add(id, q)
  }
  return [...out].map(([id, q]) => ({ id, q: +q.toFixed(4) })).filter((p) => p.q > 0)
}
export const total = (s, items = []) => sum(items.map((p) => p.n || nutrition(s, lookup(s, p.id), p.q)))
export const dayTotal = (s, day, typ = 'logs') => total(s, Object.values(s[typ][day] || {}).flat())
export const iso = (dt) =>
  [
    dt.getFullYear(),
    String(dt.getMonth() + 1).padStart(2, '0'),
    String(dt.getDate()).padStart(2, '0'),
  ].join('-')
export const date = (k) => new Date(k + 'T12:00:00')
export function plus(k, i) {
  const d = date(k)
  d.setDate(d.getDate() + i)
  return iso(d)
}
export function week(k) {
  const start = plus(k, -((date(k).getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => plus(start, i))
}
export function groceries(s, days, batches = false) {
  const grouped = {},
    out = {}
  for (const day of days)
    for (const { id, q } of Object.values(s.plans[day] || {}).flat())
      grouped[id] = (grouped[id] || 0) + q
  const add = (id, q) => (out[id] = (out[id] || 0) + q)
  for (const [id, q] of Object.entries(grouped)) {
    const f = lookup(s, id)
    if (f.parts) {
      const k = batches ? Math.ceil(q / f.yield - 1e-9) : q / f.yield
      f.parts.forEach((p) => add(p.id, k * p.q))
    } else add(id, q)
  }
  return Object.entries(out)
    .map(([id, need]) => ({ ...lookup(s, id), need }))
    .sort((a, b) => a.name.localeCompare(b.name))
}
export function shoppingRows(s, days) {
  const inv = s.inventory[days[0]] || {}
  return groceries(s, days, inv.batches).map((f) => {
    const rec = inv.stock?.[f.id] || {},
      left = Math.max(0, f.need - (rec.have || 0))
    return {
      ...f,
      ...rec,
      left: left < 1e-7 ? 0 : left,
      bought: !!rec.purchased && rec.purchased >= left - 1e-7,
    }
  })
}
export const goalNames = ['Maintenance', 'Weight loss · high protein', 'Weight gain · high protein']
export const levels = [
  [1, 'Resting energy only', 'BMR only, without everyday activity.'],
  [1.2, 'Sedentary', 'Little or no exercise.'],
  [1.375, 'Light', 'One to three workouts per week.'],
  [1.465, 'Moderate', 'Four to five workouts per week.'],
  [1.55, 'Active', 'Daily exercise, or three to four intense workouts each week.'],
  [1.725, 'Very active', 'Six or seven intense workouts per week.'],
  [1.9, 'Extra active', 'Very intense daily workouts or a physically demanding job.'],
]
export const formulas = ['Mifflin–St Jeor', 'Revised Harris–Benedict', 'Katch–McArdle']
export function profileDefaults(saved) {
  const p = {
    mode: 0,
    sex: 'm',
    age: '',
    weight: '',
    height: '',
    goal: 0,
    lifts: 0,
    minutes: 45,
    goalKg: '',
    pace: 500,
    formula: 0,
    fatPct: '',
    sets: '',
    exercises: '',
    setsMode: 0,
    perExercise: '',
    tape: 0,
    neck: '',
    waist: '',
    hip: '',
    energyUnit: 0,
    n: defaults,
    ...saved,
  }
  if (p.level == null) p.level = p.lifts === 6 ? 4 : p.lifts === 3 ? 3 : [1, 2, 4][p.activity || 0]
  return p
}
export function tapeFat(p) {
  const { waist: w, neck: n, height: h, hip, sex } = p
  if (!(w > 0 && n > 0 && h > 0 && w > n && (sex === 'm' || hip > 0))) return null
  const density =
    sex === 'm'
      ? 1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h)
      : 1.29579 - 0.35004 * Math.log10(w + hip - n) + 0.221 * Math.log10(h)
  const result = 495 / density - 450
  return result > 0 && result < 100 ? Math.round(result * 10) / 10 : null
}
export function training(p) {
  const sets = p.setsMode ? p.exercises * p.perExercise : p.sets
  return { minutes: p.lifts * p.minutes, sets: p.lifts * sets, perSession: sets }
}
export function energy(input) {
  const p = profileDefaults(input),
    { age: a, height: h, weight: w, formula, sex } = p
  const pct = p.tape ? tapeFat(p) : p.fatPct
  if (formula === 2 && !(pct > 0 && pct < 100)) return null
  const bmr =
    formula === 2
      ? 370 + 21.6 * (1 - pct / 100) * w
      : formula === 1
        ? sex === 'm'
          ? 13.397 * w + 4.799 * h - 5.677 * a + 88.362
          : 9.247 * w + 3.098 * h - 4.33 * a + 447.593
        : 10 * w + 6.25 * h - 5 * a + (sex === 'm' ? 5 : -161)
  const maintenance = bmr * levels[p.level][0]
  const kcal =
    p.goal === 1 && p.useFixed
      ? Math.round(p.fixedKcal)
      : Math.round(maintenance + [0, -1, 1][p.goal] * p.pace)
  return { bmr, maintenance, kcal }
}
export function estimate(input) {
  const p = profileDefaults(input)
  const result = energy(p)
  if (!result) return null
  const { kcal } = result
  const protein = Math.round(p.weight * (p.goal === 0 ? (p.lifts ? 1.6 : 1) : p.lifts ? 1.9 : 1.5))
  const fat = Math.round((kcal * 0.28) / 9)
  return [
    kcal,
    protein,
    Math.round((kcal - protein * 4 - fat * 9) / 4),
    fat,
    Math.round(kcal * 0.014),
    2300,
  ]
}
export function weighTrend(s, day) {
  const group = (offset) => {
    const a = Array.from({ length: 7 }, (_, i) => s.weights?.[plus(day, -offset - i)]).filter(
      (v) => v > 0,
    )
    return { count: a.length, avg: a.length ? a.reduce((a, b) => a + b, 0) / a.length : null }
  }
  const now = group(0),
    last = group(7)
  return { now, last, change: now.count >= 3 && last.count >= 3 ? now.avg - last.avg : null }
}
export function target(s, d) {
  let k = Object.keys(s.targets)
    .filter((k) => k <= d)
    .sort()
    .pop()
  return k ? s.targets[k] : null
}
export function report(s, days) {
  const logged = days.filter((d) => Object.values(s.logs[d] || {}).flat().length)
  return {
    logged,
    actual: sum(logged.map((d) => dayTotal(s, d))),
    goal: sum(logged.map((d) => target(s, d)?.n || defaults)),
  }
}

export function loadDiary(saved) {
  if (!saved) return initial()
  if (saved.moreVersion) return saved
  const original = initial()
  const same = (a, b) => a?.length === b?.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-6)
  for (const f of saved.foods) {
    const b = lookup(original, f.id)
    if (
      !f.parts &&
      !f.more &&
      b?.more &&
      b.name === f.name &&
      b.qty === f.qty &&
      b.unit === f.unit &&
      same(f.n, b.n)
    )
      f.more = b.more.slice()
  }
  for (const day of Object.values(saved.logs))
    for (const p of Object.values(day).flat()) {
      if (p.trace) continue
      const f = lookup(original, p.id)
      if (f && p.name === f.name && p.unit === f.unit && same(p.n, nutrition(original, f, p.q)))
        p.trace = perUnit(original, f)
    }
  saved.moreVersion = 1
  return saved
}
