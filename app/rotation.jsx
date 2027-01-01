import { useState } from 'react'
import { Repeat2, Plus, Pencil } from 'lucide-react'
import { useApp, Tabs, fmt, portion, pretty } from './ui'
import { lookup, total } from './model'
import { buildRotation, writeRotation } from './routine'
const letter = (i) => 'ABC'[i]
const clean = (items) => items.map(({ id, q }) => ({ id, q }))
export function Rotation({ days }) {
  const { s, commit, open } = useApp()
  const [show, expand] = useState(false)
  const [c, set] = useState(() => {
    const used = [],
      names = new Set()
    for (const d of days)
      for (const m of [1, 2]) {
        const v = s.plans[d]?.[m]
        if (!v?.length) continue
        const name = JSON.stringify(clean(v))
        if (!names.has(name) && used.length < 3) {
          used.push(clean(v))
          names.add(name)
        }
      }
    const old = s.rotation
    const dishes = (old?.dishes || used).map((parts) => parts.filter((p) => lookup(s, p.id)))
    return {
      count: old?.count || used.length || 1,
      mode: old?.mode || 0,
      slots: old?.slots || [1, 2],
      enabled: old?.enabled || days.map(() => true),
      replace: false,
      dishes: [0, 1, 2].map((i) => dishes[i] || []),
    }
  })
  const u = (patch) => set((v) => ({ ...v, ...patch }))
  const rows = buildRotation(s, days, c),
    changes = rows.filter((v) => !v.keep)
  const overwrite = changes.filter((v) => v.occupied).length,
    ready = c.dishes.slice(0, c.count).every((v) => v.length)
  const edit = (i) =>
    open({
      type: 'meal',
      kind: 'plans',
      day: days[0],
      m: 1,
      parts: c.dishes[i],
      dish: letter(i),
      onDish: (parts) => u({ dishes: c.dishes.map((p, j) => (i === j ? clean(parts) : p)) }),
    })
  function apply() {
    if (!ready || !changes.length) return
    if (overwrite && !confirm('Replace ' + overwrite + ' existing planned meals this week?')) return
    commit((d) => writeRotation(d, days, c), changes.length + ' meals planned')
    u({ replace: false })
    expand(false)
  }
  return (
    <section className="card rotation">
      <div className="row">
        <div>
          <h2>
            <Repeat2 size={21} /> Weekly rotation
          </h2>
          <small>Repeat one meal or rotate up to three across lunch and dinner.</small>
        </div>
        <button className={show ? 'btn' : 'primary'} onClick={() => expand(!show)} aria-expanded={show}>
          {show ? 'Close' : s.rotation ? 'Reuse rotation' : 'Plan the week'}
        </button>
      </div>
      {show && (
        <div className="rotForm">
          <div className="row">
            <strong>Meals to rotate</strong>
            <Tabs
              options={['1 meal', '2 meals', '3 meals']}
              value={c.count - 1}
              onChange={(i) => u({ count: i + 1 })}
            />
          </div>
          {c.dishes.slice(0, c.count).map((parts, i) => (
            <button className="dishEdit" key={i} onClick={() => edit(i)}>
              <b>{letter(i)}</b>
              <span className="grow">
                {parts.length
                  ? parts
                      .map((p) => portion(p.q, lookup(s, p.id).unit) + ' ' + lookup(s, p.id).name)
                      .join(' · ')
                  : 'Choose foods, recipes or a combo'}
                {parts.length > 0 && <small>{fmt(total(s, parts)[0], 0)} kcal per meal</small>}
              </span>
              {parts.length ? <Pencil size={17} /> : <Plus size={18} />}
            </button>
          ))}
          <div className="flex wrap">
            {['Lunch', 'Dinner'].map((name, i) => (
              <label key={name} className="check">
                <input
                  type="checkbox"
                  checked={c.slots.includes(i + 1)}
                  onChange={(e) =>
                    u({
                      slots: e.target.checked ? [...c.slots, i + 1] : c.slots.filter((x) => x !== i + 1),
                    })
                  }
                />
                {name}
              </label>
            ))}
          </div>
          {c.count > 1 && c.slots.length === 2 && (
            <>
              <Tabs
                options={['Switch daily', 'Switch each meal']}
                value={c.mode}
                onChange={(mode) => u({ mode })}
              />
              <small>
                {c.mode
                  ? 'Alternate meals in order, starting with A at lunch.'
                  : 'Lunch and dinner match. Move to the next meal each day.'}
              </small>
            </>
          )}
          <div className="row">
            <strong>
              {pretty(days[0])} – {pretty(days[6])}
            </strong>
            <button className="link" onClick={() => u({ enabled: days.map(() => true) })}>
              All days
            </button>
          </div>
          <div className="rotWeek">
            <span />
            <div>
              {days.map((d, i) => (
                <button
                  key={d}
                  aria-pressed={c.enabled[i]}
                  onClick={() => u({ enabled: c.enabled.map((v, j) => (i === j ? !v : v)) })}
                >
                  {pretty(d, { weekday: 'short' })}
                </button>
              ))}
            </div>
            {[1, 2].map((m) => (
              <div className="rotLine" key={m}>
                <small>{m === 1 ? 'Lunch' : 'Dinner'}</small>
                <div>
                  {days.map((d) => {
                    const r = rows.find((v) => v.d === d && v.m === m)
                    return (
                      <span key={d} className={r && !r.keep ? 'chosen' : ''}>
                        {!r ? '–' : r.keep ? 'Kept' : letter(r.ix)}
                      </span>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
          <small>Tap a day to skip it. Existing meals are kept by default.</small>
          {rows.some((r) => r.occupied) && (
            <label className="check">
              <input
                type="checkbox"
                checked={c.replace}
                onChange={(e) => u({ replace: e.target.checked })}
              />
              Replace planned lunches and dinners in the selection
            </label>
          )}
          <div className="row">
            <small>
              {changes.length
                ? c.dishes
                    .slice(0, c.count)
                    .map((v, i) => letter(i) + ' × ' + changes.filter((r) => r.ix === i).length)
                    .join('   ·   ')
                : 'No available slots. Check the days and meals selected.'}
            </small>
            <button className="primary" disabled={!ready || !changes.length} onClick={apply}>
              Plan {changes.length} meals
            </button>
          </div>
          <small>
            Only the selected week changes. You can reuse this rotation in another week. Your diary stays
            separate.
          </small>
        </div>
      )}
    </section>
  )
}
