import { useState } from 'react'
import { Dialog, Field, useApp, fmt, portion, Mini } from './ui'
import { meals, sum } from './model'
import { readDays, previewDay, addDay } from './day-import'
export function ImportDay() {
  const { s, commit, setDay, go } = useApp()
  const [data, load] = useState(null),
    [d, choose] = useState(''),
    [error, warn] = useState('')
  const [omit, skip] = useState([]),
    [steps, take] = useState(true)
  const rows = data ? previewDay(s, data.source, d) : []
  const selected = rows.map((_, i) => i).filter((i) => !rows[i].duplicate && !omit.includes(i))
  const count = data?.source.steps?.[d],
    current = s.steps?.[d],
    hasSteps = count != null && count !== current
  function select(day) {
    choose(day)
    skip([])
    take(s.steps?.[day] == null)
  }
  async function read(file) {
    load(null)
    warn('')
    if (!file) return
    try {
      if (file.size > 25 * 1024 * 1024) throw Error('Select a file under 25 MB.')
      const content = readDays(JSON.parse(await file.text()))
      load(content)
      select(content.days[0])
    } catch (e) {
      warn(e instanceof SyntaxError ? 'Choose a Portion JSON file.' : e.message)
    }
  }
  function save() {
    commit((state) => addDay(state, data.source, d, selected, steps && hasSteps), 'Day imported')
    setDay(d)
    go(0)
  }
  return (
    <Dialog
      title="Import a day"
      actions={
        <button className="primary" disabled={!selected.length && !(steps && hasSteps)} onClick={save}>
          Import selected
        </button>
      }
    >
      <small>
        Select a Portion JSON export to add meals and steps. Existing food entries stay in place.
        Workouts and targets are unchanged.
      </small>
      <Field label="Diary file">
        <input type="file" accept=".json,application/json" onChange={(e) => read(e.target.files[0])} />
      </Field>
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      {data && (
        <>
          <Field label="Date">
            <select value={d} onChange={(e) => select(e.target.value)}>
              {data.days.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </Field>
          {rows.map(({ m, p, food, duplicate }, i) => (
            <label key={i} className="importRow">
              <input
                type="checkbox"
                disabled={duplicate}
                checked={selected.includes(i)}
                onChange={(e) => skip(e.target.checked ? omit.filter((n) => n !== i) : [...omit, i])}
              />
              <span>
                <b>
                  {meals[m]} · {typeof p.name === 'string' ? p.name : food.name}
                </b>
                <br />
                {portion(p.q, typeof p.unit === 'string' ? p.unit : food.unit)} · {fmt(p.n[0], 0)} kcal{' '}
                {duplicate ? '· Already logged' : ''}
                {typeof food.note === 'string' && <small>{food.note}</small>}
              </span>
            </label>
          ))}
          {count != null && (
            <label className="importRow">
              <input
                type="checkbox"
                disabled={!hasSteps}
                checked={steps && hasSteps}
                onChange={(e) => take(e.target.checked)}
              />
              {fmt(count)} steps{' '}
              {current != null ? (hasSteps ? '(replace ' + fmt(current) + ')' : '· Already logged') : ''}
            </label>
          )}
          {selected.length > 0 && (
            <div className="goalbox">
              <b>Food to add</b>
              <Mini n={sum(selected.map((i) => rows[i].p.n))} />
            </div>
          )}
        </>
      )}
    </Dialog>
  )
}
