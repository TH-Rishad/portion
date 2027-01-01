import { TrainingCard } from './exercise'
import { exportReport } from './summary'
import { Download, Printer } from 'lucide-react'
import { More } from './ui'
import { dayRows } from './nutrients'
import { Steps } from './steps'
import { useState } from 'react'
import { Target, ChartColumn } from 'lucide-react'
import { Header, Dates, Tabs, useApp, fmt, num, pretty } from './ui'
import { labels, units, colors, date, target, report, dayTotal, defaults } from './model'
import { WeightCard } from './goals'
import { Progress } from './progress'
export { Goals } from './goals'
export function Reports() {
  const { s, day, setDay, open, go, reportView: period = 1, setReportView: toggle } = useApp(),
    [metric, choose] = useState(0),
    [avg, mode] = useState(1)
  const days = period
    ? Array.from(
        { length: new Date(date(day).getFullYear(), date(day).getMonth() + 1, 0).getDate() },
        (_, i) => day.slice(0, 8) + String(i + 1).padStart(2, '0'),
      )
    : [day]
  const { logged, actual, goal } = report(s, days),
    k = period && avg && logged.length ? 1 / logged.length : 1
  const chart = days.map((d) => ({
      d,
      n: dayTotal(s, d)[metric],
      goal: (target(s, d)?.n || defaults)[metric],
      yes: logged.includes(d),
    })),
    top = Math.max(...chart.flatMap((z) => [z.n, z.goal])) * 1.12
  const views = (
    <Tabs options={['Daily', 'Monthly', 'Progress']} value={period} onChange={toggle} />
  )
  if (period === 2)
    return (
      <>
        <Header title="Reports">
          <Dates />
          <button className="btn" onClick={() => open({ type: 'goal' })}>
            <Target />
            Targets
          </button>
        </Header>
        <div className="row tools">{views}</div>
        <Progress />
      </>
    )
  return (
    <>
      <Header title="Reports">
        <Dates monthly={!!period} />
        <button className="btn" onClick={() => open({ type: 'goal' })}>
          <Target />
          Targets
        </button>
      </Header>
      <div className="row tools">
        {views}
        <small>
          {logged.length} of {days.length} days logged
        </small>
      </div>
      {period > 0 && (
        <section className="card monthSummary">
          <div className="row">
            <h2>{pretty(day, { month: 'long', year: 'numeric' })}</h2>
            <div className="flex wrap">
              <button className="btn" onClick={() => exportReport(s, days)}>
                <Download size={18} />
                CSV
              </button>
              <button className="btn" onClick={() => window.print()}>
                <Printer size={18} />
                Print / PDF
              </button>
            </div>
          </div>
          <div className="monthMetrics">
            {[0, 1, 4, 5].map((i) => (
              <div key={i}>
                <small>{labels[i]}</small>
                <strong>
                  {logged.length ? num(actual[i] / logged.length, i) : '—'} <em>{units[i]}</em>
                </strong>
                <small>
                  {logged.length
                    ? (i === 5 ? 'Limit ' : 'Target ') + num(goal[i] / logged.length, i)
                    : 'No entries'}
                </small>
              </div>
            ))}
          </div>
          <small>
            Daily averages use dates with food entries. Each date uses its own saved targets. A partially
            logged day counts as one day.
          </small>
        </section>
      )}
      <Steps key={day + period + ':' + s.steps?.[day]} days={period ? days : null} />
      <TrainingCard days={period ? days : null} />
      {!period && <WeightCard key={day} />}
      {period > 0 && (
        <section className="card report">
          <div className="row">
            <h2>Intake by day</h2>
            <select value={metric} onChange={(e) => choose(+e.target.value)}>
              {labels.map((l, i) => (
                <option key={l} value={i}>
                  {l} ({units[i]})
                </option>
              ))}
            </select>
          </div>
          <div className="plot" style={{ '--tone': colors[metric] }}>
            {chart.map(({ d, n, goal: g, yes }, i) => (
              <button
                key={d}
                title={
                  pretty(d) +
                  ' · ' +
                  (yes ? num(n, metric) + ' / ' + num(g, metric) + ' ' + units[metric] : 'No entries')
                }
                aria-label={'View ' + d}
                onClick={() => {
                  setDay(d)
                  toggle(0)
                }}
              >
                <span style={{ height: (n / top) * 100 + '%' }}></span>
                <i style={{ bottom: (g / top) * 100 + '%' }} />
                {i % 5 === 0 && <small>{i + 1}</small>}
              </button>
            ))}
          </div>
          <p>
            Bars show intake. Dashes show the daily {metric === 5 ? 'limit' : 'target'}. Select a day for
            details.
          </p>
        </section>
      )}
      <section className="card report">
        <div className="row">
          <h2>{period ? 'Monthly breakdown' : 'Daily breakdown'}</h2>
          {period ? (
            <Tabs options={['Total', 'Daily average']} value={avg} onChange={mode} />
          ) : (
            <button className="link" onClick={() => go(0)}>
              Open diary
            </button>
          )}
        </div>
        {logged.length ? (
          <>
            <p>
              {period
                ? 'Only logged days count toward these totals and averages. Partial days count as logged. '
                : ''}
              {logged.some((d) => !target(s, d))
                ? 'Dates without personal goals use 2,000 kcal reference values.'
                : ''}
            </p>
            <div className="rline sub">
              <span>Nutrient</span>
              <span>Intake</span>
              <span>Target</span>
              <span>Difference</span>
            </div>
            {labels.map((l, i) => (
              <div key={i} className="rline">
                <b>
                  {l}
                  {i === 5 ? ' limit' : ''}
                  <small>{units[i]}</small>
                </b>
                <b>{num(actual[i] * k, i)}</b>
                <span>{num(goal[i] * k, i)}</span>
                <span>
                  {actual[i] > goal[i] ? '+' : ''}
                  {num((actual[i] - goal[i]) * k, i)}
                  <small>{fmt((actual[i] / goal[i]) * 100, 0)}%</small>
                </span>
              </div>
            ))}
            <More
              items={logged.flatMap((d) => dayRows(s, d))}
              days={logged.length}
              average={!!(period && avg)}
              expanded
            />
          </>
        ) : (
          <div className="blank">
            <ChartColumn />
            <h3>No meals logged this {period ? 'month' : 'day'}</h3>
            <p>Your comparisons will appear after you log food.</p>
            <button className="btn" onClick={() => go(0)}>
              Open diary
            </button>
          </div>
        )}
      </section>
    </>
  )
}
