export const movements = {
  Chest: ['Dumbbell bench press', 'Incline dumbbell press'],
  Shoulders: ['Shoulder press', 'Lateral raise'],
  Arms: ['Bicep curl', 'Tricep pushdown'],
  Back: ['Lat pulldown', 'Seated row', 'Deadlift'],
  Legs: ['Leg curl', 'Leg extension', 'Leg press'],
  Core: ['Seated crunch'],
}
export function resizeSets(sets, count) {
  if (!Number.isInteger(count) || count < 1 || count > 99) throw Error('Choose 1 to 99 sets.')
  return Array.from({ length: count }, (_, i) => {
    const old = sets[i]
    return {
      reps: old?.reps ?? '',
      kg: old ? old.kg : (sets.at(-1)?.kg ?? null),
      rest: i === count - 1 ? null : (old?.rest ?? null),
    }
  })
}
export const restTime = (n) =>
  n == null ? '—' : Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
const whole = (v, max) => Number.isInteger(v) && v > 0 && v <= max
const load = (v, max) => Number.isFinite(v) && v >= 0 && v <= max
const named = (v) => typeof v === 'string' && !!v.trim() && v.length <= 100
export function validSession(x) {
  return (
    !!x &&
    named(x.id) &&
    x.type === 'Strength' &&
    named(x.title) &&
    whole(x.minutes, 1440) &&
    typeof x.note === 'string' &&
    x.note.length <= 1500 &&
    Array.isArray(x.exercises) &&
    x.exercises.length > 0 &&
    x.exercises.every(
      (e) =>
        e &&
        named(e.name) &&
        Array.isArray(e.sets) &&
        e.sets.length > 0 &&
        e.sets.every(
          (t, i) =>
            t &&
            whole(t.reps, 10000) &&
            (t.kg == null || load(t.kg, 5000)) &&
            (t.rest == null ||
              (i < e.sets.length - 1 && Number.isInteger(t.rest) && load(t.rest, 86400))),
        ),
    )
  )
}
export function validateTraining(data) {
  if (data === undefined) return
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    Object.entries(data).some(
      ([day, list]) =>
        !/^\d{4}-\d\d-\d\d$/.test(day) ||
        !Array.isArray(list) ||
        !list.every(validSession) ||
        new Set(list.map((x) => x.id)).size !== list.length,
    )
  )
    throw Error('Invalid exercise data in diary.')
}
export function saveTraining(s, day, id, entry) {
  if (entry && (!validSession(entry) || entry.id !== id)) throw Error('Check your workout details.')
  s.workouts ??= {}
  const items = (s.workouts[day] ??= [])
  const i = items.findIndex((x) => x.id === id)
  if (entry) items[i === -1 ? items.length : i] = entry
  else if (i >= 0) items.splice(i, 1)
  if (!items.length) delete s.workouts[day]
}
export function trainingStats(s, days) {
  const stats = { days: 0, sessions: 0, minutes: 0, sets: 0, reps: 0, volume: 0, rest: 0, intervals: 0 }
  for (const day of days) {
    const items = s.workouts?.[day] || []
    if (items.length) stats.days++
    for (const x of items) {
      stats.sessions++
      stats.minutes += x.minutes
      for (const e of x.exercises)
        for (const set of e.sets) {
          stats.sets++
          stats.reps += set.reps
          stats.volume += (set.kg ?? 0) * set.reps
          if (set.rest != null) {
            stats.rest += set.rest
            stats.intervals++
          }
        }
    }
  }
  return stats
}

// Compare each movement using its recorded external load and reps.
// Multiple sessions on one date count as one training day for that movement.
export function exerciseHistory(s, through) {
  const records = new Map()
  for (const d of Object.keys(s.workouts || {})
    .filter((d) => d <= through)
    .sort()
    .reverse()) {
    for (const x of s.workouts[d]) {
      for (const e of x.exercises) {
        const name = e.name.trim().replace(/\s+/g, ' '),
          key = name.toLowerCase()
        if (!records.has(key)) records.set(key, { key, name, days: [] })
        const { days } = records.get(key)
        if (days.at(-1)?.date !== d)
          days.push({ date: d, sets: 0, reps: 0, volume: 0, kg: null, topReps: 0 })
        const item = days.at(-1)
        for (const { kg, reps } of e.sets) {
          item.sets++
          item.reps += reps
          item.volume += (kg ?? 0) * reps
          if ((kg ?? -1) > (item.kg ?? -1) || ((kg ?? -1) === (item.kg ?? -1) && reps > item.topReps)) {
            item.kg = kg
            item.topReps = reps
          }
        }
      }
    }
  }
  return [...records.values()]
}
