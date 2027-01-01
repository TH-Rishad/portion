export function stepStats(s, days) {
  const rows = days.map((key) => s.steps?.[key]).filter((x) => Number.isInteger(x) && x >= 0)
  const count = rows.length,
    total = rows.reduce((a, b) => a + b, 0)
  return { total, count, avg: count ? Math.round(total / count) : null }
}
export function buildRotation(s, days, config) {
  const { dishes, count, mode, slots, enabled, replace } = config
  const active = days.filter((d, i) => enabled[i])
  const results = []
  const targets = [1, 2].filter((m) => slots.includes(m))
  active.forEach((d, i) =>
    targets.forEach((m, j) => {
      const ix = (mode === 0 ? i : i * targets.length + j) % count
      const old = s.plans[d]?.[m]
      const keep = !replace && !!old?.length
      results.push({ d, m, ix, keep, occupied: !!old?.length, parts: keep ? old : dishes[ix] })
    }),
  )
  return results
}
export function writeRotation(s, days, config) {
  const rows = buildRotation(s, days, config)
  if (rows.some((r) => !r.parts?.length)) return
  for (const { d, m, keep, parts } of rows) {
    if (keep) continue
    s.plans[d] ??= {}
    s.plans[d][m] = parts.map(({ id, q }) => ({ id, q }))
  }
  const { count, mode, slots, dishes, enabled } = config
  s.rotation = { count, mode, slots, dishes: structuredClone(dishes), enabled }
}
