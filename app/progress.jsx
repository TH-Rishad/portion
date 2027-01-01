import { useState } from 'react'
import { useApp, Tabs, fmt, num } from './ui'
import { labels, units, colors } from './model'
import { Chart } from './chart'
import { WaterCard, MeasureCard } from './body-cards'
import { WeightCard } from './goals'
import {
  tapes,
  weeksBack,
  nutrientSeries,
  waterSeries,
  exerciseSeries,
  weightSeries,
  measureSeries,
} from './body'

const ranges = [4, 13, 52]
const daysLogged = (n) => n + (n === 1 ? ' day' : ' days') + ' logged'
const signed = (x, d = 1) => (x > 0 ? '+' : '') + fmt(x, d)
function Panel({ title, control, lead, note, empty, className = '', children }) {
  return (
    <section className={'card report progress ' + className}>
      <div className="row">
        <h2>{title}</h2>
        {control}
      </div>
      {empty ? (
        <p>{empty}</p>
      ) : (
        <>
          <div className="lead">
            <strong>{lead}</strong>
            <small>{note}</small>
          </div>
          {children}
        </>
      )}
    </section>
  )
}
export function Progress() {
  const { s, day, open } = useApp()
  const [range, choose] = useState(0),
    [metric, pick] = useState(0)
  const weeks = ranges[range],
    start = weeksBack(day, weeks)[0][0],
    bounds = { start, end: day }
  const daily = weeks <= 4
  const tag = (series, noun) => series.points.map((p) => ({ ...p, noun }))
  const percent = (r) => (r.goal ? fmt((100 * r.avg) / r.goal, 0) + '% of ' : '')
  const limit = metric === 5,
    food = nutrientSeries(s, day, weeks, metric),
    water = waterSeries(s, day, weeks),
    work = exerciseSeries(s, day, weeks),
    weight = weightSeries(s, day, weeks)
  const setTargets = (
    <button className="link" onClick={() => open({ type: 'goal' })}>
      Set target
    </button>
  )
  return (
    <>
      <div className="tools">
        <Tabs options={['4 weeks', '3 months', '1 year']} value={range} onChange={choose} />
      </div>
      <Panel
        title="Nutrients"
        control={
          <select aria-label="Nutrient" value={metric} onChange={(e) => pick(+e.target.value)}>
            {labels.map((l, i) => (
              <option key={l} value={i}>
                {l} ({units[i]})
              </option>
            ))}
          </select>
        }
        empty={!food.count && 'Log meals in the diary to see your intake here.'}
        lead={num(food.avg ?? 0, metric) + ' ' + units[metric] + ' a day'}
        note={
          percent(food) +
          `your ${limit ? 'limit' : 'target'} on average · ${daysLogged(food.count)}` +
          (daily ? '' : ' · bars are weekly averages')
        }
      >
        <Chart
          {...bounds}
          name={labels[metric]}
          points={tag(food, 'logged')}
          tone={colors[metric]}
          unit={units[metric]}
          goalName={limit ? 'Limit' : 'Target'}
          show={(v) => num(v, metric)}
        />
      </Panel>
      <Panel
        title="Weight"
        control={weight.count > 0 && weight.goal == null && setTargets}
        empty={!weight.count && 'No weight logged in this period.'}
        lead={fmt(weight.last ?? 0) + ' kg'}
        note={[
          weight.change != null && signed(weight.change) + ' kg in this period',
          weight.goal != null &&
            (Math.abs(weight.last - weight.goal) < 0.05
              ? 'at your goal'
              : fmt(Math.abs(weight.last - weight.goal)) + ' kg from your goal'),
        ]
          .filter(Boolean)
          .join(' · ')}
      >
        <Chart
          {...bounds}
          name="Weight"
          kind="line"
          points={weight.points}
          tone="var(--green)"
          unit="kg"
          goalName="Goal"
          show={(v) => fmt(v)}
        />
      </Panel>
      <Panel
        title="Exercise"
        control={work.count > 0 && !work.points.at(-1).goal && setTargets}
        empty={!work.count && 'No workouts logged in this period.'}
        lead={work.avg == null ? 'First week' : fmt(work.avg, 0) + ' min a week'}
        note={
          (work.goal && work.avg != null ? percent(work) + 'your target on average · ' : '') +
          work.count +
          (work.count === 1 ? ' session' : ' sessions') +
          ' · the current week joins the average when it ends'
        }
      >
        <Chart
          {...bounds}
          name="Exercise"
          points={tag(work, 'logged')}
          tone={colors[1]}
          unit="min"
          goalName="Target"
          show={(v) => fmt(v, 0)}
        />
      </Panel>
      <Panel
        title="Water"
        empty={!water.count && 'Log water below or in the diary to see it here.'}
        lead={fmt(water.avg ?? 0, 0) + ' ml a day'}
        note={
          percent(water) +
          `your target on average · ${daysLogged(water.count)}` +
          (daily ? '' : ' · bars are weekly averages')
        }
      >
        <Chart
          {...bounds}
          name="Water"
          points={tag(water, 'logged')}
          tone={colors[5]}
          unit="ml"
          goalName="Target"
          show={(v) => fmt(v, 0)}
        />
      </Panel>
      <div className="tapes">
        {tapes.map(([key, name]) => {
          const r = measureSeries(s, day, weeks, key)
          return (
            <Panel
              key={key}
              title={name}
              empty={!r.count && 'No measurements in this period.'}
              lead={fmt(r.last ?? 0) + ' cm'}
              note={r.change == null ? 'First entry' : signed(r.change) + ' cm in this period'}
            >
              <Chart
                {...bounds}
                name={name}
                kind="line"
                height={170}
                points={r.points}
                tone="var(--green)"
                unit="cm"
                show={(v) => fmt(v)}
              />
            </Panel>
          )
        })}
      </div>
      <div className="progressLog">
        <MeasureCard charted key={'m' + day + JSON.stringify(s.measures)} />
        <WaterCard key={'w' + day + s.water?.[day]} />
        <WeightCard key={day} />
      </div>
    </>
  )
}
