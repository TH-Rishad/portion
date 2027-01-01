import { useState } from 'react'
import { Dumbbell, Plus, X, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { useApp, Header, Dates, Dialog, Field, Qty, Tabs, pretty, today, fmt, uid, IconBtn } from './ui'
import { week } from './model'
import { Steps } from './steps'
import { modes, validSession, saveTraining, trainingStats, exerciseHistory } from './training'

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
            {a.lifts} strength · {fmt(a.sets)} sets · {fmt(a.reps)} reps · {fmt(a.volume)} kg lifted ·{' '}
            {fmt(a.km, 2)} km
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
            Top set · {t.topReps} × {t.kg ? fmt(t.kg, 2) + ' kg' : 'bodyweight'}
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
                [stats.km, 'km'],
              ].map(([v, k]) => (
                <div key={k}>
                  <b>{fmt(v, 2)}</b>
                  <small>{k}</small>
                </div>
              ))}
            </div>
            <small>
              {stats.lifts} strength sessions
              {s.profile?.lifts > 0 ? ' of ' + s.profile.lifts + ' planned' : ''} · {fmt(stats.reps)}{' '}
              reps. Lifted weight counts external load × reps. Steps and exercise do not increase your
              calorie target.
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
                  ? 'Record a gym session, walk, run or other activity. You can add strength exercises set by set.'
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
              <strong>
                {x.type} · {x.minutes} min{x.distance !== null ? ' · ' + fmt(x.distance, 2) + ' km' : ''}
              </strong>
              {x.exercises.map((e, i) => (
                <div key={i}>
                  <b>{e.name}</b>
                  <p>
                    {e.sets
                      .map((t) => t.reps + ' × ' + (t.kg ? fmt(t.kg, 2) + ' kg' : 'bodyweight'))
                      .join(' · ')}
                  </p>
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
export function WorkoutEditor() {
  const { day, s, modal, close, commit } = useApp()
  const [x, set] = useState(
    () =>
      modal.entry || {
        type: 'Strength',
        title: '',
        minutes: s.profile?.minutes || '',
        distance: '',
        exercises: [],
        ...modal.copy,
        id: uid(),
        note: '',
      },
  )
  const [confirm, ask] = useState(false)
  const patch = (changes) => set({ ...x, ...changes })
  const change = (i, fields) =>
    patch({ exercises: x.exercises.map((e, j) => (j === i ? { ...e, ...fields } : e)) })
  const clean = {
    ...x,
    title: x.title.trim() || x.type,
    distance: x.type === 'Cardio' && x.distance !== '' ? x.distance : null,
    exercises: x.type === 'Strength' ? x.exercises : [],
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
      <Tabs options={modes} value={modes.indexOf(x.type)} onChange={(i) => patch({ type: modes[i] })} />
      <Field label="Workout name">
        <input
          maxLength={100}
          value={x.title}
          placeholder={
            x.type === 'Strength'
              ? 'e.g. Upper body'
              : x.type === 'Cardio'
                ? 'e.g. Evening walk'
                : 'e.g. Yoga'
          }
          onChange={(e) => patch({ title: e.target.value })}
        />
      </Field>
      <div className="fields two">
        <Field label="Duration (minutes)">
          <Qty
            value={x.minutes}
            min={1}
            step={1}
            max={1440}
            onChange={(minutes) => patch({ minutes })}
          />
        </Field>
        {x.type === 'Cardio' && (
          <Field label="Distance (km, optional)">
            <Qty value={x.distance ?? ''} max={2000} onChange={(distance) => patch({ distance })} />
          </Field>
        )}
      </div>
      {x.type === 'Strength' && (
        <>
          <small>
            Optional set details. Enter 0 kg for bodyweight, or use the total external load per rep.
          </small>
          <datalist id="previousExercises">
            {exerciseHistory(s, day).map((l) => (
              <option key={l.key} value={l.name} />
            ))}
          </datalist>
          {x.exercises.map((e, i) => (
            <section className="setList" key={i}>
              <div className="flex">
                <input
                  className="grow"
                  maxLength={100}
                  list="previousExercises"
                  aria-label={'Exercise ' + (i + 1)}
                  value={e.name}
                  placeholder="Exercise name"
                  onChange={(a) => change(i, { name: a.target.value })}
                />
                <IconBtn
                  icon={X}
                  label="Remove exercise"
                  onClick={() => patch({ exercises: x.exercises.filter((_, j) => j !== i) })}
                />
              </div>
              <div className="setRow">
                <small>Set</small>
                <small>Reps</small>
                <small>Load (kg)</small>
              </div>
              {e.sets.map((t, j) => {
                const edit = (fields) =>
                  change(i, { sets: e.sets.map((a, k) => (j === k ? { ...a, ...fields } : a)) })
                return (
                  <div key={j} className="setRow">
                    <b>{j + 1}</b>
                    <Qty
                      label={'Set ' + (j + 1) + ' reps'}
                      min={1}
                      step={1}
                      value={t.reps}
                      onChange={(reps) => edit({ reps })}
                    />
                    <Qty label={'Set ' + (j + 1) + ' kg'} value={t.kg} onChange={(kg) => edit({ kg })} />
                    {e.sets.length > 1 && (
                      <IconBtn
                        label="Remove set"
                        icon={X}
                        onClick={() => change(i, { sets: e.sets.filter((_, k) => k !== j) })}
                      />
                    )}
                  </div>
                )
              })}
              <button
                className="link"
                onClick={() => change(i, { sets: [...e.sets, { ...e.sets.at(-1) }] })}
              >
                <Plus size={16} /> Add set
              </button>
            </section>
          ))}
          <button
            className="btn"
            onClick={() =>
              patch({ exercises: [...x.exercises, { name: '', sets: [{ reps: '', kg: 0 }] }] })
            }
          >
            <Plus size={17} /> Add exercise
          </button>
        </>
      )}
      <Field label="Notes">
        <textarea maxLength={1500} value={x.note} onChange={(e) => patch({ note: e.target.value })} />
      </Field>
      {!validSession(clean) && (
        <small>Enter whole minutes and complete any exercise names, reps and weights.</small>
      )}
    </Dialog>
  )
}
