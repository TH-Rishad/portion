import { useState } from 'react'
import { Dumbbell, Plus, X, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { useApp, Header, Dates, Dialog, Field, Qty, pretty, today, fmt, uid, IconBtn } from './ui'
import { week } from './model'
import { Steps } from './steps'
import {
  movements,
  resizeSets,
  restTime,
  validSession,
  saveTraining,
  trainingStats,
  exerciseHistory,
} from './training'

export function TrainingCard({ days }) {
  const { day, s, go, open } = useApp()
  const a = trainingStats(s, days || [day])
  return (
    <section className="card report training">
      <div className="row">
        <h2>
          <Dumbbell size={20} /> Exercise
        </h2>
        <button className="link" onClick={() => go(5)}>
          View workouts
        </button>
      </div>
      {a.sessions ? (
        <>
          <strong>
            {a.sessions} session{a.sessions !== 1 ? 's' : ''} · {fmt(a.minutes)} min
            {days ? ' · ' + a.days + ' active days' : ''}
          </strong>
          <small>
            {fmt(a.sets)} sets · {fmt(a.reps)} reps · {fmt(a.volume)} kg lifted
            {a.intervals > 0 && ' · ' + restTime(a.rest) + ' recorded rest (m:ss)'}
          </small>
        </>
      ) : (
        <small>No sessions logged {days ? 'this month' : 'for ' + pretty(day)}.</small>
      )}
      {!days && day <= today() && (
        <button className="btn" onClick={() => open({ type: 'workout' })}>
          <Plus size={17} /> Log workout
        </button>
      )}
    </section>
  )
}
function LiftHistory() {
  const { s, day, setDay } = useApp()
  const [key, select] = useState('')
  const lifts = exerciseHistory(s, day)
  const current = lifts.find((l) => l.key === key) || lifts[0]
  if (!current) return null
  const days = current.days.slice(0, 8)
  const peak = Math.max(...days.map((x) => x.volume)) || 0
  const max = peak || Math.max(...days.map((x) => x.reps))
  return (
    <section className="card report training">
      <h2>Strength history</h2>
      <select aria-label="Exercise history" value={current.key} onChange={(e) => select(e.target.value)}>
        {lifts.map((l) => (
          <option key={l.key} value={l.key}>
            {l.name}
          </option>
        ))}
      </select>
      <small>
        Latest training days through {pretty(day)}. Bars show {peak ? 'load × reps' : 'bodyweight reps'}.
        Select a date for all sets.
      </small>
      {days.map((t) => (
        <button className="liftRecord" key={t.date} onClick={() => setDay(t.date)}>
          <span className="row">
            <b>{pretty(t.date, { month: 'short', day: 'numeric', year: 'numeric' })}</b>
            <span>
              {t.sets} sets · {t.reps} reps
            </span>
          </span>
          <span className="quickBar">
            <i
              style={{
                background: 'var(--green)',
                width: (100 * (peak ? t.volume : t.reps)) / max + '%',
              }}
            />
          </span>
          <small>
            Top set · {t.topReps} ×{' '}
            {t.kg == null ? 'load unlogged' : t.kg ? fmt(t.kg, 2) + ' kg' : 'bodyweight'}
          </small>
        </button>
      ))}
    </section>
  )
}
export function Exercise() {
  const { day, s, setDay, open } = useApp()
  const days = week(day),
    stats = trainingStats(s, days)
  const current = s.workouts?.[day] || []
  const recent = Object.keys(s.workouts || {})
    .filter((d) => d < day)
    .sort()
    .reverse()
    .flatMap((d) => s.workouts[d].map((x) => ({ x, d })))
    .slice(0, 5)
  const allowed = day <= today()
  return (
    <>
      <Header title="Exercise">
        {day !== today() && (
          <button className="btn" onClick={() => setDay(today())}>
            Today
          </button>
        )}
        <Dates />
        <button className="primary" disabled={!allowed} onClick={() => open({ type: 'workout' })}>
          <Plus size={18} /> Log workout
        </button>
      </Header>
      <div className="diary">
        <div className="mealcol">
          <section className="card report training weekwork">
            <div className="row">
              <h2>Week of {pretty(days[0])}</h2>
              <span>{stats.days} active days</span>
            </div>
            <div className="trainDays">
              {days.map((d) => {
                const t = trainingStats(s, [d])
                return (
                  <button key={d} onClick={() => setDay(d)} aria-pressed={day === d}>
                    <small>{pretty(d, { weekday: 'short' })}</small>
                    <b>{pretty(d, { day: 'numeric' })}</b>
                    <small>{t.minutes ? t.minutes + 'm' : '–'}</small>
                  </button>
                )
              })}
            </div>
            <div className="trainTotals">
              {[
                [stats.minutes, 'Minutes'],
                [stats.sets, 'Sets'],
                [stats.volume, 'kg lifted'],
                [stats.reps, 'Reps'],
              ].map(([v, k]) => (
                <div key={k}>
                  <b>{fmt(v, 2)}</b>
                  <small>{k}</small>
                </div>
              ))}
            </div>
            <small>
              {stats.sessions} strength sessions
              {s.profile?.lifts > 0 ? ' of ' + s.profile.lifts + ' planned' : ''}.
              {stats.intervals > 0 &&
                ' Recorded rest ' +
                  restTime(stats.rest) +
                  ' across ' +
                  stats.intervals +
                  ' intervals.'}{' '}
              Volume uses logged external load × reps. Exercise and steps leave your calorie target
              unchanged.
            </small>
          </section>
          <div className="row sectionTitle">
            <h2>{pretty(day, { weekday: 'long', month: 'short', day: 'numeric' })}</h2>
            <small>{current.length} logged</small>
          </div>
          {!current.length && (
            <div className="card report training">
              <h3>{allowed ? 'No workouts logged' : 'Future date'}</h3>
              <p>
                {allowed
                  ? 'Choose your lifts, then log the reps, weight and rest between sets for each exercise.'
                  : 'Select today or a past day to log a completed workout.'}
              </p>
            </div>
          )}
          {current.map((x) => (
            <section key={x.id} className="card report training">
              <div className="row">
                <h3>{x.title}</h3>
                <button className="link" onClick={() => open({ type: 'workout', entry: x })}>
                  <Pencil size={16} /> Edit
                </button>
              </div>
              <strong>Resistance training · {x.minutes} min</strong>
              {x.exercises.map((e, i) => (
                <div key={i}>
                  <b>{e.name}</b>
                  <div className="setSummary">
                    <small>Set</small>
                    <small>Reps</small>
                    <small>kg</small>
                    <small>Rest after</small>
                    {e.sets.map((t, j) => (
                      <div key={j}>
                        <b>{j + 1}</b>
                        <span>{t.reps}</span>
                        <span>{t.kg == null ? '—' : fmt(t.kg, 2)}</span>
                        <span>{restTime(t.rest)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {x.note && <p>{x.note}</p>}
            </section>
          ))}
        </div>
        <div className="mealcol">
          <Steps key={day} />
          <LiftHistory />
          {allowed && recent.length > 0 && (
            <section className="card report training">
              <h2>Repeat a workout</h2>
              <small>Review the details before saving a new session.</small>
              {recent.map(({ x, d }) => (
                <button
                  className="row choice"
                  key={d + x.id}
                  onClick={() => open({ type: 'workout', copy: x })}
                >
                  <span>
                    {x.title}
                    <br />
                    <small>
                      {pretty(d)} · {x.minutes} min
                    </small>
                  </span>
                  <RotateCcw size={17} />
                </button>
              ))}
            </section>
          )}
        </div>
      </div>
    </>
  )
}
function Movement({ exercise: e, index: i, history, update, remove }) {
  const preset = Object.values(movements).flat()
  const extra = history.filter((name) => !preset.includes(name))
  const [custom, toggle] = useState(!!e.name && !preset.includes(e.name) && !extra.includes(e.name))
  function resize(n) {
    if (
      n < e.sets.length &&
      e.sets.slice(n).some((t) => t.reps !== '' || t.kg != null || t.rest != null) &&
      !window.confirm('Remove the final ' + (e.sets.length - n) + ' sets and their rest intervals?')
    )
      return
    update({ sets: resizeSets(e.sets, n) })
  }
  return (
    <section className="setList">
      <div className="row">
        <b>Exercise {i + 1}</b>
        <IconBtn icon={X} label={'Remove exercise ' + (i + 1)} onClick={remove} />
      </div>
      <select
        aria-label={'Choose exercise ' + (i + 1)}
        value={custom ? '__custom' : e.name}
        onChange={(event) => {
          const v = event.target.value
          toggle(v === '__custom')
          update({ name: v === '__custom' ? '' : v })
        }}
      >
        <option value="" disabled>
          Choose an exercise
        </option>
        {Object.entries(movements).map(([group, items]) => (
          <optgroup label={group} key={group}>
            {items.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </optgroup>
        ))}
        {extra.length > 0 && (
          <optgroup label="Your exercises">
            {extra.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </optgroup>
        )}
        <option value="__custom">Custom resistance exercise…</option>
      </select>
      {custom && (
        <input
          aria-label="Custom resistance exercise"
          maxLength={100}
          placeholder="Exercise name"
          value={e.name}
          onChange={(a) => update({ name: a.target.value })}
        />
      )}
      <div className="row">
        <label className="setCount">
          Sets{' '}
          <select
            aria-label={'Set count for exercise ' + (i + 1)}
            value={e.sets.length}
            onChange={(a) => resize(+a.target.value)}
          >
            {Array.from({ length: 99 }, (_, k) => (
              <option key={k}>{k + 1}</option>
            ))}
          </select>
        </label>
        <button
          className="link"
          disabled={e.sets.length >= 99}
          onClick={() => resize(e.sets.length + 1)}
        >
          <Plus size={15} />
          Add set
        </button>
      </div>
      <div className="setRow">
        <small>Set</small>
        <small>Reps</small>
        <small>kg</small>
        <small>Rest after (s)</small>
      </div>
      {e.sets.map((t, j) => {
        const edit = (fields) =>
          update({ sets: e.sets.map((a, k) => (j === k ? { ...a, ...fields } : a)) })
        const label = 'Set ' + (j + 1)
        return (
          <div className="setRow" key={j}>
            <b>{j + 1}</b>
            <Qty
              label={label + ' reps'}
              min={1}
              step={1}
              max={10000}
              value={t.reps}
              onChange={(reps) => edit({ reps })}
            />
            <Qty
              label={label + ' kg'}
              value={t.kg ?? ''}
              max={5000}
              onChange={(kg) => edit({ kg: kg === '' ? null : kg })}
            />
            {j < e.sets.length - 1 ? (
              <Qty
                label={'Rest after set ' + (j + 1) + ' in seconds'}
                step={1}
                max={86400}
                value={t.rest ?? ''}
                onChange={(rest) => edit({ rest: rest === '' ? null : rest })}
              />
            ) : (
              <small>Finished</small>
            )}
          </div>
        )
      })}
      {e.sets.length > 1 && (
        <button
          className="link"
          onClick={() =>
            update({
              sets: e.sets.map((t, i) =>
                i
                  ? {
                      ...t,
                      reps: t.reps === '' ? e.sets[0].reps : t.reps,
                      kg: t.kg ?? e.sets[0].kg,
                      rest: i === e.sets.length - 1 ? null : (t.rest ?? e.sets[0].rest),
                    }
                  : t,
              ),
            })
          }
        >
          Fill blanks from set 1
        </button>
      )}
    </section>
  )
}
export function WorkoutEditor() {
  const { day, s, modal, close, commit } = useApp()
  const empty = () => ({ name: '', sets: resizeSets([], 3) })
  const [x, set] = useState(
    () =>
      modal.entry || {
        type: 'Strength',
        title: '',
        minutes: s.profile?.minutes || '',
        exercises: [empty()],
        ...modal.copy,
        id: uid(),
        note: '',
      },
  )
  const [keys, items] = useState(() => x.exercises.map(() => uid()))
  const [confirm, ask] = useState(false)
  const patch = (changes) => {
    ask(false)
    set({ ...x, ...changes })
  }
  const history = exerciseHistory(s, day).map((l) => l.name)
  const clean = {
    ...x,
    title: x.title.trim() || 'Resistance training',
    exercises: x.exercises.map((e) => ({ ...e, name: e.name.trim() })),
  }
  function save(remove = false) {
    if (day > today() || (!remove && !validSession(clean))) return
    commit(
      (d) => saveTraining(d, day, x.id, remove ? null : clean),
      remove ? 'Workout removed' : 'Workout saved',
    )
    close()
  }
  return (
    <Dialog
      title={(modal.entry ? 'Edit workout' : 'Log workout') + ' · ' + pretty(day)}
      actions={
        <>
          {modal.entry && (
            <button className="link removeSession" onClick={() => (confirm ? save(true) : ask(true))}>
              <Trash2 size={16} />
              {confirm ? 'Confirm deletion' : 'Delete'}
            </button>
          )}
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={!validSession(clean)} onClick={() => save()}>
            Save
          </button>
        </>
      }
    >
      <div className="fields two">
        <Field label="Workout name">
          <input
            maxLength={100}
            value={x.title}
            placeholder="e.g. Push day"
            onChange={(e) => patch({ title: e.target.value })}
          />
        </Field>
        <Field label="Duration (minutes)">
          <Qty
            value={x.minutes}
            min={1}
            step={1}
            max={1440}
            onChange={(minutes) => patch({ minutes })}
          />
        </Field>
      </div>
      <small>
        Enter reps for each set. Weight and rest are optional. Use the combined weight for two dumbbells,
        or 0 kg for bodyweight. Enter rest in seconds between sets.
      </small>
      {x.exercises.map((e, i) => (
        <Movement
          key={keys[i]}
          index={i}
          exercise={e}
          history={history}
          update={(fields) =>
            patch({ exercises: x.exercises.map((a, j) => (i === j ? { ...a, ...fields } : a)) })
          }
          remove={() => {
            if (
              e.sets.some((t) => t.reps !== '' || t.kg != null || t.rest != null) &&
              !window.confirm('Remove this exercise and its sets?')
            )
              return
            items(keys.filter((_, j) => i !== j))
            patch({ exercises: x.exercises.filter((_, j) => i !== j) })
          }}
        />
      ))}
      <button
        className="btn"
        onClick={() => {
          items([...keys, uid()])
          patch({ exercises: [...x.exercises, empty()] })
        }}
      >
        <Plus size={17} />
        Add exercise
      </button>
      <Field label="Notes">
        <textarea maxLength={1500} value={x.note} onChange={(e) => patch({ note: e.target.value })} />
      </Field>
      {!validSession(clean) && (
        <small>
          Choose an exercise, enter whole minutes and complete the reps for each set. Rest must be a
          whole number of seconds.
        </small>
      )}
    </Dialog>
  )
}
