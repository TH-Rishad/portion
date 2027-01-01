import { useState } from 'react'
import { Footprints } from 'lucide-react'
import { useApp, Field, Qty, fmt, pretty, today } from './ui'
import { week } from './model'
import { stepStats } from './routine'
export function Steps({ days }) {
  const { s, day, setDay, commit } = useApp(),
    current = s.steps?.[day]
  const [value, change] = useState(current ?? '')
  const dates = days || week(day),
    stats = stepStats(s, dates),
    peak = Math.max(1, ...dates.map((k) => s.steps?.[k] || 0))
  function log(n) {
    commit(
      (d) => {
        d.steps ??= {}
        if (n === null) delete d.steps[day]
        else d.steps[day] = n
      },
      n === null ? 'Steps removed' : 'Steps saved',
    )
  }
  return (
    <section className="card report steps">
      <div className="row">
        <h2>
          <Footprints size={20} /> Steps
        </h2>
        <small>{days ? 'Month' : pretty(dates[0]) + ' – ' + pretty(dates[6])}</small>
      </div>
      {!days && (
        <form
          className="weigh"
          onSubmit={(e) => {
            e.preventDefault()
            if (Number.isInteger(value) && value >= 0 && value <= 200000 && day <= today()) log(value)
          }}
        >
          <Field label={'Steps on ' + pretty(day)}>
            <Qty step={1} max={200000} value={value} onChange={change} />
          </Field>
          <button
            className="btn"
            disabled={
              day > today() ||
              value === current ||
              !Number.isInteger(value) ||
              value < 0 ||
              value > 200000
            }
          >
            {current == null ? 'Log steps' : 'Update'}
          </button>
          {current != null && (
            <button
              className="link"
              type="button"
              onClick={() => {
                change('')
                log(null)
              }}
            >
              Remove
            </button>
          )}
        </form>
      )}
      <div className="stepGraph">
        {dates.map((d) => {
          const v = s.steps?.[d],
            name = pretty(d) + ' · ' + (v == null ? 'No entry' : fmt(v, 0) + ' steps')
          return (
            <button
              type="button"
              key={d}
              aria-label={name}
              title={name}
              className={d === day ? 'focusDay' : ''}
              onClick={() => setDay(d)}
            >
              <span>{v != null && <i style={{ height: Math.max(4, (100 * v) / peak) + '%' }} />}</span>
              {!days && <small>{pretty(d, { weekday: 'short' })}</small>}
            </button>
          )
        })}
      </div>
      {days && (
        <small>
          {pretty(day)} · {current == null ? 'No entry' : fmt(current, 0) + ' steps'}
        </small>
      )}
      <div className="fields">
        <div>
          <small>Total</small>
          <b>{stats.count ? fmt(stats.total, 0) : '—'}</b>
        </div>
        <div>
          <small>Daily avg</small>
          <b>{stats.count ? fmt(stats.avg, 0) : '—'}</b>
        </div>
        <div>
          <small>Days logged</small>
          <b>
            {stats.count} / {dates.length}
          </b>
        </div>
      </div>
      <small>
        {!days && day > today() ? 'Choose today or a past date to log steps. ' : ''}Averages use recorded
        days. Steps don’t increase your calorie budget.
      </small>
    </section>
  )
}
