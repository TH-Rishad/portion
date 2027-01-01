import { useEffect, useState } from 'react'
import { week } from './model'
import { stepStats } from './routine'
import { maxWater, referenceWater } from './body'
import { Download } from 'lucide-react'
import { Tabs, Dialog, Field, Qty, useApp, today, fmt, num, valid } from './ui'
import {
  labels,
  units,
  energy,
  estimate,
  goalNames,
  levels,
  formulas,
  profileDefaults,
  weighTrend,
  tapeFat,
  training,
  target,
} from './model'

const whole = (v, max) => Number.isInteger(v) && v > 0 && v <= max
export function Goals() {
  const { s, close, commit, backup } = useApp()
  const [p, set] = useState(() => profileDefaults(s.profile))
  const [start, when] = useState(today()),
    u = (patch) => set({ ...p, ...patch })
  const current = target(s, start)
  const counts = stepStats(s, week(today()))
  const fixed = p.goal === 1 && !!p.useFixed
  const pct = p.tape ? tapeFat(p) : p.fatPct
  const ready =
    p.age >= 19 && p.age <= 80 && p.height >= 100 && p.height <= 240 && p.weight >= 35 && p.weight <= 300
  const result = ready ? energy(p) : null,
    calc = result ? estimate(p) : null,
    n = p.mode ? p.n : calc
  const routine = training(p)
  const readySets =
    !p.lifts ||
    (whole(p.minutes, 600) &&
      (p.setsMode
        ? whole(p.exercises, 100) && whole(p.perExercise, 100)
        : p.sets === '' || whole(p.sets, 500)))
  const goalReady =
    !p.goal ||
    p.goalKg === '' ||
    (p.goalKg >= 35 && p.goalKg <= 300 && (p.goal === 1 ? p.goalKg < p.weight : p.goalKg > p.weight))
  const referenceOnly = !p.mode && (p.level === 0 || (p.goal === 1 && !fixed && p.pace === 1000))
  const low = n && (n[0] < (p.sex === 'm' ? 1500 : 1200) || n[2] <= 0)
  const optional = (v, max) => v == null || v === '' || whole(v, max)
  const validInputs =
    !!start &&
    optional(p.water, maxWater) &&
    optional(p.weeklyMinutes, 10080) &&
    n &&
    n.every(valid) &&
    !referenceOnly &&
    (p.mode ||
      (!low &&
        readySets &&
        goalReady &&
        (!fixed || (p.fixedKcal > 0 && p.fixedKcal < result?.maintenance))))
  const save = () => {
    if (!validInputs) return
    const profile = { ...p, n }
    commit((d) => {
      d.profile = profile
      d.targets[start] = { n, name: p.mode ? 'Custom targets' : goalNames[p.goal], profile }
    }, 'Targets saved')
    close()
  }
  const q = (key, label, max = 300, step = 'any') => (
    <Field label={label}>
      <Qty value={p[key]} onChange={(value) => u({ [key]: value })} max={max} step={step} />
    </Field>
  )
  const menu = (key, label, list) => (
    <Field label={label}>
      <select value={p[key]} onChange={(e) => u({ [key]: +e.target.value })}>
        {list.map((l, i) => (
          <option key={i} value={i}>
            {l}
          </option>
        ))}
      </select>
    </Field>
  )
  const amount = (x) => fmt(x * (p.energyUnit ? 4.184 : 1), 0) + (p.energyUnit ? ' kJ' : ' kcal')
  return (
    <Dialog
      title="My targets"
      actions={
        <>
          <button className="link push" onClick={backup}>
            <Download size={16} />
            Export data
          </button>
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button disabled={!validInputs} className="primary" onClick={save}>
            Save targets
          </button>
        </>
      }
    >
      <Tabs
        options={['Estimate targets', 'Set manually']}
        value={p.mode}
        onChange={(mode) => u({ mode, n: mode && calc && !referenceOnly && !low ? calc : p.n })}
      />
      {current && (
        <small>
          Saved for this date · {fmt(current.n[0], 0)} kcal. Changes below are previews until saved.
        </small>
      )}
      {!p.mode ? (
        <>
          <div className="fields two">
            {menu('goal', 'Goal', goalNames)}
            {p.goal !== 0 && q('goalKg', 'Goal weight (kg)')}
          </div>
          <div className="fields">
            {q('weight', 'Weight (kg)')}
            {q('height', 'Height (cm)', 240)}
            {q('age', 'Age (years)', 80, 1)}
          </div>
          {!goalReady && <small>Check the direction of your goal weight or leave it empty.</small>}
          <div className="fields two">
            <Field label="Sex for equation">
              <select value={p.sex} onChange={(e) => u({ sex: e.target.value })}>
                <option value="m">Male</option>
                <option value="f">Female</option>
              </select>
            </Field>
            {menu('formula', 'Resting energy', formulas)}
          </div>
          {p.formula === 2 && (
            <div className="goalbox">
              <Tabs
                options={['Body fat %', 'Tape estimate']}
                value={p.tape}
                onChange={(tape) => u({ tape })}
              />
              {p.tape ? (
                <>
                  <div className={'fields ' + (p.sex === 'm' ? 'two' : '')}>
                    {q('waist', 'Waist (cm)')}
                    {q('neck', 'Neck (cm)')}
                    {p.sex === 'f' && q('hip', 'Hips (cm)')}
                  </div>
                  <small>
                    Measure just below the larynx.{' '}
                    {p.sex === 'm'
                      ? 'Measure your relaxed waist at the navel.'
                      : 'Use the narrowest waist and widest hip circumference.'}{' '}
                    The Navy tape method is an approximation.
                  </small>
                </>
              ) : (
                q('fatPct', 'Current body fat (%)', 99.9)
              )}
              {pct > 0 && pct < 100 && p.weight > 0 ? (
                <strong>
                  {fmt(pct)}% body fat · {fmt((1 - pct / 100) * p.weight)} kg lean mass
                </strong>
              ) : (
                <small>
                  Enter a percentage or tape measurements to calculate Katch–McArdle. You can also switch
                  to Mifflin–St Jeor.
                </small>
              )}
            </div>
          )}
          <h3>Resistance training</h3>
          <div className="fields two">
            {menu('lifts', 'Sessions per week', ['None', 1, 2, 3, 4, 5, 6, 7])}
            {p.lifts > 0 && q('minutes', 'Minutes per session', 600, 1)}
          </div>
          {p.lifts > 0 && (
            <>
              <Tabs
                options={['Total sets', 'Sets per exercise']}
                value={p.setsMode}
                onChange={(setsMode) => u({ setsMode })}
              />
              {p.setsMode ? (
                <div className="fields two">
                  {q('exercises', 'Exercises per session', 100, 1)}
                  {q('perExercise', 'Sets per exercise', 100, 1)}
                </div>
              ) : (
                q('sets', 'Working sets per session (optional)', 500, 1)
              )}
              {readySets ? (
                <strong>
                  {fmt(routine.minutes)} min per week
                  {routine.sets > 0
                    ? ' · ' +
                      routine.perSession +
                      ' sets per session · ' +
                      routine.sets +
                      ' sets per week'
                    : ''}
                </strong>
              ) : (
                <small>Use positive whole numbers for your training details.</small>
              )}
            </>
          )}
          {menu(
            'level',
            'Overall weekly activity',
            levels.map(([f, name]) => name + ' (×' + f + ')'),
          )}
          <small>
            {levels[p.level][2]} Include walking and lifting together. Duration and working sets describe
            your routine. Your selected activity factor accounts for it once.
          </small>
          {p.lifts >= 5 && (
            <div className="goalbox">
              <b>Mostly seated outside the gym?</b>
              <small>
                For lifting with rest between sets, Moderate is a conservative starting point. Compare
                your weight trend after 2–3 weeks. Long, intense sessions or more walking may put you
                closer to Active.
              </small>
              {counts.count > 0 && (
                <small>
                  This week · {fmt(counts.avg, 0)} steps per logged day ({counts.count} of 7 days)
                </small>
              )}
              {p.level !== 3 && (
                <button className="btn" onClick={() => u({ level: 3 })}>
                  Preview Moderate
                </button>
              )}
            </div>
          )}
          <details>
            <summary>Which activity level fits?</summary>
            {levels.slice(1).map(([f, l, d]) => (
              <p key={f}>
                <b>{l}</b> · {d}
              </p>
            ))}
            <p>
              Calculator.net uses elevated heart rate for 15–30 minutes as exercise, 45–120 minutes as
              intense and 2 hours or more as very intense. Rest between sets can make a gym session less
              intense.
            </p>
          </details>
          <div className="row">
            <h3>Daily estimate</h3>
            <Tabs
              options={['kcal', 'kJ']}
              value={p.energyUnit}
              onChange={(energyUnit) => u({ energyUnit })}
            />
          </div>
          {!ready && <p>Enter measurements for an adult aged 19–80, 35–300 kg and 100–240 cm.</p>}
          {result && (
            <div className="goalbox">
              <div className="row">
                <span>Resting energy</span>
                <b>{amount(result.bmr)}</b>
              </div>
              {p.level > 0 && (
                <>
                  <div className="row">
                    <span>Maintenance (×{levels[p.level][0]})</span>
                    <b>{amount(result.maintenance)}</b>
                  </div>
                  {p.goal > 0 && <small>Choose a weekly pace. Actual weight changes vary.</small>}
                </>
              )}
            </div>
          )}
          {p.goal > 0 && p.level !== 0 && (
            <div className="paces">
              {[250, 500, 1000].map((v) => (
                <button
                  key={v}
                  aria-pressed={!fixed && p.pace === v}
                  onClick={() => u({ pace: v, useFixed: false })}
                >
                  <span>
                    {v / 1000} kg/week
                    <small>
                      {v === 1000 && p.goal === 1
                        ? 'Extreme · comparison only'
                        : (p.goal === 1 ? '−' : '+') + amount(v) + '/day'}
                    </small>
                  </span>
                  <strong>{result ? amount(result.maintenance + (p.goal === 1 ? -v : v)) : '—'}</strong>
                </button>
              ))}
            </div>
          )}
          {p.goal === 1 && p.level > 0 && (
            <>
              <label className="check">
                <input
                  type="checkbox"
                  checked={fixed}
                  onChange={(e) => u({ useFixed: e.target.checked, fixedKcal: p.fixedKcal || 2000 })}
                />
                Use a custom daily calorie target
              </label>
              {fixed && (
                <div className="goalbox">
                  <Field label="Daily calories (kcal)">
                    <Qty value={p.fixedKcal ?? ''} onChange={(fixedKcal) => u({ fixedKcal })} />
                  </Field>
                  {result && (
                    <small>
                      {p.fixedKcal > 0 && p.fixedKcal < result.maintenance
                        ? 'Estimated daily deficit · ' +
                          amount(result.maintenance - p.fixedKcal) +
                          '. Macros adjust to your chosen calories.'
                        : 'Choose a number below maintenance for weight loss.'}
                    </small>
                  )}
                </div>
              )}
            </>
          )}
          {referenceOnly ? (
            <p className="warn">
              {!p.level
                ? 'Resting energy is for reference. Select an activity level to estimate daily needs.'
                : 'Rapid loss can make muscle retention harder. Choose a more gradual plan to save.'}
            </p>
          ) : low ? (
            <p className="warn">
              This estimate is outside the supported range. Review the inputs with a dietitian.
            </p>
          ) : calc ? (
            <div className="goalbox emphasis">
              <div className="row">
                <h3>{amount(n[0])} daily</h3>
                {p.goal !== 0 && !fixed && goalReady && p.goalKg > 0 && (
                  <b>About {Math.ceil((Math.abs(p.weight - p.goalKg) * 1000) / p.pace)} weeks</b>
                )}
              </div>
              <div className="fields">
                {labels.slice(1).map((l, i) => (
                  <div key={l}>
                    <small>
                      {l}
                      {i === 4 ? ' limit' : ''}
                    </small>
                    <b>
                      {num(n[i + 1], i + 1)} {units[i + 1]}
                    </b>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <details>
            <summary>Formulas and assumptions</summary>
            <p>
              {formulas[p.formula]} estimates resting energy. Your activity multiplier sets maintenance.
              The loss and gain options use daily differences of 250, 500 or 1,000 kcal. The diary uses
              kcal.
            </p>
            <p>
              Portion uses {p.goal === 0 ? (p.lifts ? 1.6 : 1) : p.lifts ? 1.9 : 1.5} g protein per kg,
              28% of calories for fat, remaining calories for carbs, 14 g of fiber per 1,000 kcal and a
              2,300 mg sodium limit. These are editable estimates for healthy adults. Seek individual
              advice for medical diets, pregnancy or nursing.
            </p>
            <p>
              <a
                href="https://www.calculator.net/calorie-calculator.html"
                target="_blank"
                rel="noreferrer"
              >
                Calorie calculator
              </a>{' '}
              ·{' '}
              <a
                href="https://www.calculator.net/body-fat-calculator.html"
                target="_blank"
                rel="noreferrer"
              >
                Body fat method
              </a>{' '}
              ·{' '}
              <a href="https://pubmed.ncbi.nlm.nih.gov/40841871/" target="_blank" rel="noreferrer">
                Protein
              </a>
            </p>
          </details>
        </>
      ) : (
        <>
          <p>Set daily amounts in kcal, grams and milligrams. Sodium is a limit.</p>
          <div className="fields">
            {labels.map((l, i) => (
              <Field key={l} label={l + ' (' + units[i] + ')'}>
                <Qty value={p.n[i]} onChange={(v) => u({ n: p.n.map((a, j) => (i === j ? v : a)) })} />
              </Field>
            ))}
          </div>
        </>
      )}
      <h3>Water and exercise</h3>
      <div className="fields two">
        <Field label="Water per day (ml)">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={maxWater}
            step={1}
            placeholder={referenceWater}
            value={p.water ?? ''}
            onChange={(e) => u({ water: e.target.value === '' ? '' : +e.target.value })}
          />
        </Field>
        <Field label="Exercise per week (minutes)">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={10080}
            step={1}
            placeholder={p.lifts > 0 && p.minutes > 0 ? p.lifts * p.minutes : 'No target'}
            value={p.weeklyMinutes ?? ''}
            onChange={(e) => u({ weeklyMinutes: e.target.value === '' ? '' : +e.target.value })}
          />
        </Field>
      </div>
      <small>
        Optional. Left empty, water uses a 2,000 ml reference for drinks, and exercise uses your sessions
        × minutes when you have set them. Needs vary with heat, body size and training.
      </small>
      <Field label="Apply from">
        <input type="date" value={start} onChange={(e) => when(e.target.value)} />
      </Field>
      <small>
        Previous dates keep their targets. This replaces any target on the selected day until the next
        saved target.
      </small>
    </Dialog>
  )
}

export function WeightCard() {
  const { s, day, commit } = useApp()
  const saved = s.weights?.[day] ?? ''
  const [value, change] = useState(saved)
  // Show a weight that arrived from another device.
  useEffect(() => change(saved), [saved])
  const t = weighTrend(s, day),
    goal = target(s, day)?.profile,
    has = s.weights?.[day] != null
  const log = (kg) =>
    commit(
      (d) => {
        d.weights ??= {}
        if (kg === null) delete d.weights[day]
        else d.weights[day] = kg
      },
      kg === null ? 'Weight removed' : 'Weight logged',
    )
  return (
    <section className="card report">
      <div className="row">
        <h2>Weight trend</h2>
        {goal?.goalKg > 0 && goal.goal !== 0 && <strong>Goal · {goal.goalKg} kg</strong>}
      </div>
      <div className="weigh">
        <Field label="Weight on this date (kg)">
          <Qty value={value} onChange={change} min={35} max={300} />
        </Field>
        <button
          className="btn"
          disabled={value < 35 || value > 300 || value === s.weights?.[day]}
          onClick={() => log(value)}
        >
          {has ? 'Update' : 'Log weight'}
        </button>
        {has && (
          <button
            className="link"
            onClick={() => {
              log(null)
              change('')
            }}
          >
            Remove
          </button>
        )}
      </div>
      <div className="fields">
        {[t.now, t.last].map((w, i) => (
          <div key={i}>
            <small>{i ? 'Prior 7 days' : 'Last 7 days'}</small>
            <b>{w.avg ? fmt(w.avg, 2) + ' kg' : '—'}</b>
            <small>{w.count} of 7 logged</small>
          </div>
        ))}
        <div>
          <small>Change</small>
          <b>{t.change === null ? '—' : (t.change > 0 ? '+' : '') + fmt(t.change, 2) + ' kg'}</b>
          {goal?.goal === 1 && !goal.useFixed && !goal.mode && goal.pace > 0 && (
            <small>Goal −{goal.pace / 1000} kg</small>
          )}
        </div>
      </div>
      <p>
        Compare morning weights up to the selected day. Each week needs at least three readings. Logging
        a weight leaves your saved calorie target unchanged.
      </p>
    </section>
  )
}
