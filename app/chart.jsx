import { useEffect, useRef, useState } from 'react'
import { date, plus } from './model'
import { pretty } from './ui'

// Round axis steps: 1, 2, 2.5 or 5 times a power of ten.
export function scaleTicks(low, high, count = 4) {
  const raw = (high - low || Math.abs(high) || 1) / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((x) => x >= raw - 1e-9)
  const first = Math.floor(low / step + 1e-9),
    last = Math.ceil(high / step - 1e-9)
  return Array.from({ length: last - first + 1 }, (_, i) => +((first + i) * step).toPrecision(10))
}
const span = ({ from, to }) => (from === to ? pretty(from) : pretty(from) + ' – ' + pretty(to))
const room = { left: 46, right: 12, top: 22, bottom: 26 }

// kind "bar" puts points in even slots from zero. kind "line" spaces them by date.
export function Chart({
  name,
  points,
  kind = 'bar',
  tone,
  unit,
  goalName,
  show,
  start,
  end,
  height = 210,
}) {
  const box = useRef()
  const [width, resize] = useState(640),
    [active, focus] = useState(null)
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => resize(Math.max(200, e.contentRect.width)))
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [])
  const values = points.flatMap((p) => [p.value, p.goal]).filter((v) => v != null)
  let low = Math.min(...values),
    high = Math.max(...values)
  if (kind === 'bar') low = 0
  else {
    const pad = Math.max((high - low) * 0.1, 0.5)
    low -= pad
    high += pad
  }
  const ticks = scaleTicks(low, high || 1)
  low = ticks[0]
  high = ticks.at(-1)
  const w = width - room.left - room.right,
    h = height - room.top - room.bottom
  const y = (v) => room.top + h * (1 - (v - low) / (high - low))
  const slot = w / points.length,
    first = +date(start),
    days = Math.max(1, +date(end) - first)
  const x = (i) =>
    room.left + (kind === 'bar' ? slot * (i + 0.5) : (w * (+date(points[i].from) - first)) / days)
  const thick = Math.max(2, Math.min(24, slot - 2))
  const bar = (i) => {
    const top = y(points[i].value),
      base = y(0),
      r = Math.min(4, thick / 2, base - top),
      a = x(i) - thick / 2
    return `M${a},${base}V${top + r}q0,${-r} ${r},${-r}h${thick - 2 * r}q${r},0 ${r},${r}V${base}Z`
  }
  // The target follows its value on each date, so a changed target shows as a step.
  const goals = points.map((p, i) => ({ goal: p.goal, i })).filter((p) => p.goal != null)
  const goalPath =
    kind === 'line'
      ? goals.length && `M${room.left},${y(goals[0].goal)}H${room.left + w}`
      : goals
          .map(({ goal, i }, j) => {
            const a = room.left + slot * i
            const joined = j && goals[j - 1].i === i - 1
            return (joined ? 'V' + y(goal) : `M${a},${y(goal)}`) + 'H' + (a + slot)
          })
          .join('')
  const lastGoal = goals.at(-1)?.goal
  const marks =
    kind === 'bar'
      ? points.map((p) => p.from)
      : [0, 1, 2, 3, 4].map((i) => plus(start, Math.round((i * days) / 4 / 864e5)))
  const every =
    kind === 'bar' ? Math.ceil(points.length / Math.max(2, Math.floor(w / 62))) : w < 300 ? 2 : 1
  const nearest = (clientX) => {
    const at = clientX - box.current.getBoundingClientRect().left
    return points.reduce((best, _, i) => (Math.abs(x(i) - at) < Math.abs(x(best) - at) ? i : best), 0)
  }
  const keys = (e) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!move) return
    e.preventDefault()
    focus(Math.min(points.length - 1, Math.max(0, (active ?? points.length) + move)))
  }
  const index = active != null && active < points.length ? active : null
  const p = index == null ? null : points[index]
  const text = (q) => (q.value == null ? 'No entries' : show(q.value) + ' ' + unit)
  return (
    <>
      <div
        className="chart"
        ref={box}
        role="group"
        aria-label={name + ' chart. Use the left and right arrow keys to read values.'}
        tabIndex={0}
        style={{ height }}
        onPointerMove={(e) => focus(nearest(e.clientX))}
        onPointerDown={(e) => focus(nearest(e.clientX))}
        onPointerLeave={(e) => e.pointerType === 'mouse' && focus(null)}
        onBlur={() => focus(null)}
        onKeyDown={keys}
      >
        <svg width={width} height={height} aria-hidden="true">
          {ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={room.left} x2={room.left + w} y1={y(t)} y2={y(t)} />
              <text x={room.left - 8} y={y(t) + 4} textAnchor="end">
                {t.toLocaleString('en-US')}
              </text>
            </g>
          ))}
          {marks.map(
            (d, i) =>
              i % every === 0 && (
                <text
                  key={d}
                  y={height - 6}
                  x={kind === 'bar' ? x(i) : room.left + (w * i) / 4}
                  textAnchor={kind === 'bar' ? 'middle' : i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}
                >
                  {pretty(d)}
                </text>
              ),
          )}
          {p && <line className="cross" x1={x(index)} x2={x(index)} y1={room.top} y2={room.top + h} />}
          {kind === 'bar' &&
            points.map(
              (q, i) =>
                q.value > 0 && (
                  <path
                    key={q.from}
                    d={bar(i)}
                    fill={tone}
                    opacity={index == null || index === i ? 1 : 0.55}
                  />
                ),
            )}
          {goalPath && <path className="aim" d={goalPath} />}
          {kind === 'line' && (
            <>
              <path
                d={points.map((q, i) => (i ? 'L' : 'M') + x(i) + ',' + y(q.value)).join('')}
                fill="none"
                stroke={tone}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {points.map(
                (q, i) =>
                  (points.length <= 16 || i === points.length - 1 || i === index) && (
                    <circle key={q.from} className="dot" cx={x(i)} cy={y(q.value)} r="5" fill={tone} />
                  ),
              )}
            </>
          )}
          {lastGoal != null && (
            <text className="aimName" x={room.left + w} y={y(lastGoal) - 6} textAnchor="end">
              {goalName} {show(lastGoal)}
            </text>
          )}
        </svg>
        {p && (
          <div
            className="tip"
            style={x(index) > width / 2 ? { right: width - x(index) + 10 } : { left: x(index) + 10 }}
          >
            <b>{text(p)}</b>
            {p.goal != null && (
              <span>
                {goalName} {show(p.goal)} {unit}
              </span>
            )}
            <small>
              {span(p)}
              {p.from !== p.to && p.count > 0 && p.noun ? ' · ' + p.count + ' ' + p.noun : ''}
            </small>
          </div>
        )}
        <span className="srOnly" role="status">
          {p ? span(p) + ': ' + text(p) : ''}
        </span>
      </div>
      <details className="chartTable">
        <summary>Show as table</summary>
        <div>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>
                  {name} ({unit})
                </th>
                {goals.length > 0 && <th>{goalName}</th>}
              </tr>
            </thead>
            <tbody>
              {points
                .filter((q) => q.value != null)
                .reverse()
                .map((q) => (
                  <tr key={q.from}>
                    <td>{span(q)}</td>
                    <td>{show(q.value)}</td>
                    {goals.length > 0 && <td>{q.goal == null ? '—' : show(q.goal)}</td>}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}
