export const modes = ['Strength', 'Cardio', 'Other']
const whole = (v, max) => Number.isInteger(v) && v > 0 && v <= max
const load = (v, max) => Number.isFinite(v) && v >= 0 && v <= max
const named = (v) => typeof v === 'string' && !!v.trim() && v.length <= 100
export function validSession(x) {
  return (
    !!x &&
    named(x.id) &&
    modes.includes(x.type) &&
    named(x.title) &&
    whole(x.minutes, 1440) &&
    typeof x.note === 'string' &&
    x.note.length <= 1500 &&
    (x.distance === null || (x.type === 'Cardio' && load(x.distance, 2000))) &&
    Array.isArray(x.exercises) &&
    (x.type === 'Strength' || !x.exercises.length) &&
    x.exercises.every(
      (e) =>
        e &&
        named(e.name) &&
        Array.isArray(e.sets) &&
        e.sets.length > 0 &&
        e.sets.every((t) => t && whole(t.reps, 10000) && load(t.kg, 5000)),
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
  const stats = { days: 0, sessions: 0, lifts: 0, minutes: 0, sets: 0, reps: 0, volume: 0, km: 0 }
  for (const day of days) {
    const items = s.workouts?.[day] || []
    if (items.length) stats.days++
    for (const x of items) {
      stats.sessions++
      if (x.type === 'Strength') stats.lifts++
      stats.minutes += x.minutes
      stats.km += x.distance || 0
      for (const e of x.exercises)
        for (const set of e.sets) {
          stats.sets++
          stats.reps += set.reps
          stats.volume += set.kg * set.reps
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
          days.push({ date: d, sets: 0, reps: 0, volume: 0, kg: 0, topReps: 0 })
        const item = days.at(-1)
        for (const { kg, reps } of e.sets) {
          item.sets++
          item.reps += reps
          item.volume += kg * reps
          if (kg > item.kg || (kg === item.kg && reps > item.topReps)) {
            item.kg = kg
            item.topReps = reps
          }
        }
      }
    }
  }
  return [...records.values()]
}
