import { report, dayTotal, labels, units, defaults, target } from './model.js'
import { nutrients, combineExtra, dayRows } from './nutrients.js'
import { trainingStats } from './training.js'
import { stepStats } from './routine.js'
import { tapes, waterGoal } from './body.js'

const rounded = (n) => (n == null ? '' : Math.round(n * 100) / 100)
export function monthRows(s, days) {
  const { logged, actual, goal } = report(s, days)
  const count = logged.length
  const detail = combineExtra(
    s,
    logged.flatMap((d) => dayRows(s, d)),
  )
  const steps = stepStats(s, days)
  const weights = days.filter((d) => s.weights?.[d] != null)
  const training = trainingStats(s, days)
  const rows = [
    ['Portion', days[0].slice(0, 7)],
    [
      'Workout days',
      training.days,
      'Sessions',
      training.sessions,
      'Minutes',
      training.minutes,
      'Sets',
      training.sets,
      'Reps',
      training.reps,
      'kg lifted',
      rounded(training.volume),
      'Rest recorded (seconds)',
      training.intervals ? training.rest : '',
      'Intervals recorded',
      training.intervals,
    ],
    ['Food days logged', count, 'Calendar days', days.length],
    ['Days using reference values', logged.filter((d) => !target(s, d)).length],
    [
      'Steps recorded',
      steps.count ? steps.total : '',
      'Step days',
      steps.count,
      'Daily mean',
      steps.avg,
    ],
    [
      'First weight (kg)',
      s.weights?.[weights[0]] ?? '',
      'Last weight (kg)',
      s.weights?.[weights.at(-1)] ?? '',
    ],
    [],
    [
      'Nutrient',
      'Unit',
      'Recorded total',
      'Daily mean',
      'Reference across logged days',
      'Mean reference',
      'Daily difference',
      'Percent of reference',
      'Basis',
    ],
  ]
  function add(name, unit, value, reference, basis) {
    const v = count ? value : null,
      t = count ? reference : null
    const compare = t != null && v != null
    rows.push([
      name,
      unit,
      rounded(v),
      rounded(v == null ? null : v / count),
      rounded(t),
      rounded(t == null ? null : t / count),
      rounded(compare ? (v - t) / count : null),
      rounded(compare ? (100 * v) / t : null),
      basis,
    ])
  }
  labels.forEach((l, i) =>
    add(l, units[i], actual[i], goal[i], i === 5 ? 'Upper limit' : 'Date-specific target or reference'),
  )
  nutrients.forEach(([name, u, dv], i) => {
    const partial = detail.gaps[i].length > 0
    add(
      name,
      u,
      detail.values[i],
      !partial && dv ? dv * count : null,
      partial ? 'Incomplete - known ingredients only' : dv ? 'FDA Daily Value' : 'No Daily Value',
    )
  })
  rows.push(
    [],
    [
      'Date',
      'Steps',
      'Weight kg',
      ...labels.map((x, i) => x + ' ' + units[i]),
      ...labels.map((x, i) => x + ' target ' + units[i]),
      'Water ml',
      'Water target ml',
      ...tapes.map(([, name]) => name + ' cm (week starting)'),
      'Workouts',
      'Minutes',
      'Strength sets',
      'Reps',
      'kg lifted',
      'Rest recorded (seconds)',
      'Intervals recorded',
    ],
  )
  for (const d of days) {
    const t = trainingStats(s, [d])
    rows.push([
      d,
      s.steps?.[d] ?? '',
      s.weights?.[d] ?? '',
      ...(logged.includes(d) ? dayTotal(s, d).map(rounded) : labels.map(() => '')),
      ...(target(s, d)?.n || defaults),
      s.water?.[d] ?? '',
      waterGoal(s, d),
      ...tapes.map(([key]) => s.measures?.[d]?.[key] ?? ''),
      ...(t.sessions
        ? [
            t.sessions,
            t.minutes,
            t.sets,
            t.reps,
            rounded(t.volume),
            t.intervals ? t.rest : '',
            t.intervals,
          ]
        : Array(7).fill('')),
    ])
  }
  return rows
}
export function exportReport(s, days) {
  const csv = monthRows(s, days)
    .map((row) => row.map((x) => '"' + String(x ?? '').replaceAll('"', '""') + '"').join(','))
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  a.download = 'portion-' + days[0].slice(0, 7) + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
