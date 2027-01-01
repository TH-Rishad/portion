import { useState } from 'react'
import { GlassWater, Ruler } from 'lucide-react'
import { useApp, Field, Qty, fmt, pretty, today } from './ui'
import { week } from './model'
import {
  tapes,
  maxWater,
  saveWater,
  saveMeasures,
  priorMeasure,
  validTape,
  validWater,
  waterGoal,
} from './body'

const signed = (x) => (x > 0 ? '+' : '') + fmt(x)
export function WaterButtons({ day, amounts = [250, 500] }) {
  const { s, commit } = useApp()
  const current = s.water?.[day] ?? 0
  return amounts.map((ml) => (
    <button
      key={ml}
      type="button"
      className="btn"
      aria-label={'Add ' + ml + ' ml of water'}
      disabled={day > today() || current + ml > maxWater}
      onClick={() => commit((d) => saveWater(d, day, (d.water?.[day] ?? 0) + ml), 'Water saved')}
    >
      +{ml} ml
    </button>
  ))
}
export function WaterCard() {
  const { s, day, commit } = useApp()
  const current = s.water?.[day],
    goal = waterGoal(s, day)
  const [value, change] = useState(current ?? '')
  const ready = day <= today() && validWater(value) && value !== current
  return (
    <section className="card report water">
      <div className="row">
        <h2>
          <GlassWater size={20} /> Water
        </h2>
        <span>
          <b>{fmt(current ?? 0, 0)}</b> / {fmt(goal, 0)} ml
        </span>
      </div>
      <div className="quickBar">
        <i style={{ width: Math.min(100, (100 * (current ?? 0)) / goal) + '%' }} />
      </div>
      <div className="flex wrap">
        <WaterButtons day={day} />
      </div>
      <form
        className="weigh"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) commit((d) => saveWater(d, day, value), 'Water saved')
        }}
      >
        <Field label={'Total on ' + pretty(day) + ' (ml)'}>
          <Qty step={1} max={maxWater} value={value} onChange={change} />
        </Field>
        <button className="btn" disabled={!ready}>
          {current == null ? 'Log water' : 'Update'}
        </button>
        {current != null && (
          <button
            className="link"
            type="button"
            onClick={() => commit((d) => saveWater(d, day, null), 'Water removed')}
          >
            Remove
          </button>
        )}
      </form>
    </section>
  )
}
export function MeasureCard({ charted = false }) {
  const { s, day, commit, go } = useApp()
  const days = week(day),
    saved = s.measures?.[days[0]]
  const [values, set] = useState(() =>
    Object.fromEntries(tapes.map(([key]) => [key, saved?.[key] ?? ''])),
  )
  const filled = tapes.filter(([key]) => values[key] !== '')
  const wrong = filled.filter(([key]) => !validTape(key, values[key]))
  const changed = tapes.some(([key]) => values[key] !== (saved?.[key] ?? ''))
  const ready = days[0] <= today() && filled.length > 0 && !wrong.length && changed
  return (
    <section className="card report measures">
      <div className="row">
        <h2>
          <Ruler size={20} /> Weekly measurements
        </h2>
        <small>{pretty(days[0]) + ' – ' + pretty(days[6])}</small>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) commit((d) => saveMeasures(d, day, values), 'Measurements saved')
        }}
      >
        <div className="fields">
          {tapes.map(([key, name, min, max]) => {
            const before = priorMeasure(s, day, key)
            return (
              <div key={key}>
                <Field label={name + ' (cm)'}>
                  <Qty
                    min={min}
                    max={max}
                    value={values[key]}
                    onChange={(v) => set({ ...values, [key]: v })}
                  />
                </Field>
                <small>
                  {!before
                    ? 'No earlier week'
                    : saved?.[key] != null
                      ? signed(saved[key] - before.cm) + ' since ' + pretty(before.week)
                      : 'Last ' + fmt(before.cm)}
                </small>
              </div>
            )
          })}
        </div>
        {wrong.map(([key, name, min, max]) => (
          <small key={key} role="alert">
            {name} should be between {min} and {max} cm.
          </small>
        ))}
        <div className="flex wrap">
          <button className="btn" disabled={!ready}>
            {saved ? 'Update' : 'Save week'}
          </button>
          {saved && (
            <button
              className="link"
              type="button"
              onClick={() => commit((d) => saveMeasures(d, day, {}), 'Measurements removed')}
            >
              Remove
            </button>
          )}
          {!charted && (
            <button className="link" type="button" onClick={() => go(4, 2)}>
              View progress
            </button>
          )}
        </div>
      </form>
      <p>One entry per week. Measure at the same spots and time of day for a fair comparison.</p>
    </section>
  )
}
