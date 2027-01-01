// Order is part of the diary format. Append, never reorder.
// Label references from https://www.fda.gov/food/nutrition-facts-label/daily-value-nutrition-and-supplement-facts-labels
export const nutrients = [
  ['Total sugars', 'g', null],
  ['Added sugars', 'g', 50],
  ['Saturated fat', 'g', 20],
  ['Cholesterol', 'mg', 300],
  ['Potassium', 'mg', 4700],
  ['Calcium', 'mg', 1300],
  ['Iron', 'mg', 18],
  ['Magnesium', 'mg', 420],
  ['Zinc', 'mg', 11],
  ['Vitamin B12', 'µg', 2.4],
  ['Vitamin D', 'µg', 20],
  ['Caffeine', 'mg', null],
]
export const blankMore = () => nutrients.map(() => null)
// USDA FoodData Central SR Legacy, calculated at the original serving weights.
// Explicit package values take priority. null means unreported. Added sugar is
// zero for unsweetened single ingredients, and unknown for unquantified blends.
export const extraSeed = {
  egg: [0.2146, 0, 1.81308, 215.76, 80.04, 32.48, 1.015, 6.96, 0.7482, 0.5162, 1.16, 0],
  paratha: [2, 2, 2, 0, 211, 20, 2, null, null, null, 0, 0],
  wrap: [1.5372, null, 3.07314, 0, 165.06, 153.72, 1.6569, 53.55, 1.2096, 0, 0, 0],
  chick: [0, 0, 1.01, 85, 256, 15, 1.04, 29, 1, 0.34, 0.1, 0],
  raw: [0, 0, 0.563, 73, 334, 5, 0.37, 28, 0.68, 0.21, 0, 0],
  salmon: [0, 0, 3.355, 60.5, 399.3, 9.9, 0.374, 29.7, 0.396, 3.553, 12.1, 0],
  shrimp: [null, 0, 0.056, 189, 259, 70, 0.51, 39, 1.64, null, null, 0],
  shrimpRaw: [null, 0, 0.101, 161, 264, 64, 0.52, 35, 1.34, null, null, 0],
  prawn: [null, 0, 0.00517, 17.45471, 23.91941, 6.46471, 0.0471, 3.60176, 0.15146, null, null, 0],
  lentil: [1.8, 0, 0.053, 0, 369, 19, 3.33, 36, 1.27, 0, 0, 0],
  oil: [0, 0, (6 * 16) / 92, 0, 0, 0, 0, 0, 0, 0, null, 0],
  salt: [0, 0, 0, 0, null, null, null, null, null, 0, 0, 0],
  knorr: [1.2, null, 1.6, null, null, null, null, null, null, null, null, 0],
  mung: [6.6, 0, 0.348, 0, 1246, 132, 6.74, 189, 2.68, 0, 0, 0],
  red: [null, 0, 0.379, 0, 668, 48, 7.39, 59, 3.6, 0, 0, 0],
  coffee: [0, 0, 0.00197, 0, 35.35, 1.41, 0.0441, 3.27, 0.0035, 0, 0, 31.42],
  tea: [0, 0, 0.00474, 0, 87.69, 0, 0.0474, 7.11, 0.0474, 0, 0, 47.4],
  milk: [9.8762, 0, 0.09481, 3.8, 340.86, 238.83, 0.0608, 20.9, 0.7752, 0.7657, null, 0],
  eagle: [5.58, null, 0.55, 3.4, 37.1, 28.4, 0.019, 2.6, 0.094, 0.044, 0.02, 0],
  sugar: [2, 2, 0, 0, 0.04, 0.02, 0.001, 0, 0.0002, 0, 0, 0],
}
export const fdcIds = {
  egg: 171287,
  wrap: 174081,
  chick: 171477,
  raw: 171077,
  salmon: 175167,
  shrimp: 175180,
  shrimpRaw: 175179,
  prawn: 175180,
  lentil: 172421,
  oil: 173573,
  mung: 174256,
  red: 174284,
  coffee: 171893,
  tea: 173227,
  milk: 170877,
  eagle: 171275,
  sugar: 169655,
}

function portionExtra(s, f, q) {
  if (f?.parts) return combineExtra(s, f.parts, q / f.yield)
  const values = nutrients.map((_, i) =>
    Number.isFinite(f?.more?.[i]) ? (f.more[i] * q) / f.qty : null,
  )
  return { values, gaps: values.map((x) => (x === null ? [f?.name || 'Unknown food'] : [])) }
}
// A saved diary row keeps the quantities for one unit, even if the food changes.
export const perUnit = (s, f) => portionExtra(s, f, 1)
export function combineExtra(s, items, factor = 1) {
  const values = blankMore(),
    gaps = nutrients.map(() => new Set())
  for (const item of items) {
    if (!(item.q > 0)) continue
    const food = s.foods.find((f) => f.id === item.id)
    const data = item.n
      ? item.trace || { values: blankMore(), gaps: nutrients.map(() => [item.name || 'Older entry']) }
      : perUnit(s, food)
    nutrients.forEach((_, i) => {
      const x = data.values[i]
      if (Number.isFinite(x)) values[i] = (values[i] ?? 0) + x * item.q * factor
      for (const title of data.gaps[i]) gaps[i].add(title)
    })
  }
  return { values, gaps: gaps.map((g) => [...g]) }
}
export const dayRows = (s, d, kind = 'logs') => Object.values(s[kind][d] || {}).flat()
export const forServing = (s, f) => portionExtra(s, f, f.qty)
