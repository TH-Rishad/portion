// Water, weekly tape measurements and the series behind the progress charts.
import { dayTotal, defaults, plus, target, week } from './model.js'
import { trainingStats } from './training.js'

export const tapes = [
  ['neck', 'Neck', 20, 80],
  ['waist', 'Waist', 40, 250],
  ['bicep', 'Bicep', 10, 80],
]
export const maxWater = 15000
export const referenceWater = 2000
const isDay = (d) => /^\d{4}-\d\d-\d\d$/.test(d)
const plain = (x) => !!x && typeof x === 'object' && !Array.isArray(x)
export const validWater = (ml) => Number.isInteger(ml) && ml >= 0 && ml <= maxWater
export const validTape = (key, cm) => {
  const t = tapes.find(([k]) => k === key)
  return !!t && Number.isFinite(cm) && cm >= t[2] && cm <= t[3]
}
export function validateBody(s) {
  const { water, measures } = s
  if (
    water !== undefined &&
    (!plain(water) || !Object.entries(water).every(([d, ml]) => isDay(d) && validWater(ml)))
  )
    throw Error('Invalid water entry in diary.')
  // Each set of measurements is filed under the Monday of its week.
  if (
    measures !== undefined &&
    (!plain(measures) ||
      !Object.entries(measures).every(
        ([d, m]) =>
          isDay(d) &&
          week(d)[0] === d &&
          plain(m) &&
          Object.keys(m).length > 0 &&
          Object.entries(m).every(([k, cm]) => validTape(k, cm)),
      ))
  )
    throw Error('Invalid measurements in diary.')
}
export function saveWater(s, day, ml) {
  if (ml !== null && !validWater(ml)) throw Error('Check the water amount.')
  s.water ??= {}
  if (ml === null) delete s.water[day]
  else s.water[day] = ml
}
export function saveMeasures(s, day, values) {
  const entry = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '' && v != null))
  if (!Object.entries(entry).every(([k, v]) => validTape(k, v))) throw Error('Check your measurements.')
  s.measures ??= {}
  const monday = week(day)[0]
  if (Object.keys(entry).length) s.measures[monday] = entry
  else delete s.measures[monday]
}
// The latest reading of one measurement in the weeks before the given day.
export function priorMeasure(s, day, key) {
  const monday = week(day)[0]
  const d = Object.keys(s.measures || {})
    .filter((k) => k < monday && s.measures[k][key] != null)
    .sort()
    .pop()
  return d ? { week: d, cm: s.measures[d][key] } : null
}

// Targets follow the same rule as calories: the one saved on or before the date.
export const waterGoal = (s, day) => target(s, day)?.profile?.water || referenceWater
export function exerciseGoal(s, day) {
  const p = target(s, day)?.profile
  return p?.weeklyMinutes || (p?.lifts > 0 && p.minutes > 0 ? p.lifts * p.minutes : null)
}
export function weightGoal(s, day) {
  const p = target(s, day)?.profile
  if (!p) return null
  if (p.goal) return p.goalKg > 0 ? p.goalKg : null
  return !p.mode && p.weight > 0 ? p.weight : null
}

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null)
export const weeksBack = (day, count) =>
  Array.from({ length: count }, (_, i) => week(plus(day, 7 * (i + 1 - count))))

// Four weeks show single days. Longer ranges show the mean of recorded days per week.
function intake(s, day, weeks, value, goal) {
  const through = weeksBack(day, weeks).map((w) => w.filter((d) => d <= day))
  const groups = weeks <= 4 ? through.flat().map((d) => [d]) : through
  const points = groups.map((days) => {
    const rows = days.filter((d) => value(d) != null)
    return {
      from: days[0],
      to: days.at(-1),
      count: rows.length,
      value: mean(rows.map(value)),
      goal: mean((rows.length ? rows : days).map(goal)),
    }
  })
  const all = through.flat().filter((d) => value(d) != null)
  return { points, count: all.length, avg: mean(all.map(value)), goal: mean(all.map(goal)) }
}
export const nutrientSeries = (s, day, weeks, i) =>
  intake(
    s,
    day,
    weeks,
    (d) => (Object.values(s.logs[d] || {}).flat().length ? dayTotal(s, d)[i] : null),
    (d) => (target(s, d)?.n || defaults)[i],
  )
export const waterSeries = (s, day, weeks) =>
  intake(
    s,
    day,
    weeks,
    (d) => s.water?.[d] ?? null,
    (d) => waterGoal(s, d),
  )
// Exercise is planned by the week, so every range shows weekly minutes.
export function exerciseSeries(s, day, weeks) {
  const points = weeksBack(day, weeks).map((all) => {
    const days = all.filter((d) => d <= day)
    const t = trainingStats(s, days)
    return {
      from: days[0],
      to: days.at(-1),
      count: t.sessions,
      value: t.minutes,
      goal: exerciseGoal(s, days.at(-1)),
      partial: days.length < 7,
    }
  })
  // Leave out weeks before the first workout and the unfinished week from the average.
  const first = Object.keys(s.workouts || {}).sort()[0]
  const full = points.filter((p) => !p.partial && first && p.to >= first)
  const aimed = full.filter((p) => p.goal)
  return {
    points,
    count: points.reduce((n, p) => n + p.count, 0),
    avg: mean(full.map((p) => p.value)),
    goal: aimed.length === full.length ? mean(aimed.map((p) => p.goal)) : null,
  }
}
function readings(rows, goal) {
  const points = rows.map(([d, value]) => ({ from: d, to: d, count: 1, value, goal }))
  return {
    points,
    count: points.length,
    last: points.at(-1)?.value ?? null,
    change: points.length > 1 ? points.at(-1).value - points[0].value : null,
    goal,
  }
}
export function weightSeries(s, day, weeks) {
  const start = weeksBack(day, weeks)[0][0]
  const rows = Object.entries(s.weights || {})
    .filter(([d]) => d >= start && d <= day)
    .sort(([a], [b]) => (a < b ? -1 : 1))
  return readings(rows, weightGoal(s, day))
}
export const measureSeries = (s, day, weeks, key) =>
  readings(
    weeksBack(day, weeks)
      .map((w) => [w[0], s.measures?.[w[0]]?.[key]])
      .filter(([, cm]) => cm != null),
    null,
  )
