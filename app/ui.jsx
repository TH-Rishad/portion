import { createContext, useContext, useEffect, useRef } from 'react'
import { X, ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import { labels, units, colors, date, week, plus, iso } from './model'
export const C = createContext(null)
export const useApp = () => useContext(C)
export const uid = () => crypto.randomUUID()
export const fmt = (x, d = 1) => Number(x).toLocaleString('en-US', { maximumFractionDigits: d })
export const num = (x, i) => fmt(x, i === 0 || i === 5 ? 0 : 1)
export const portion = (q, u) =>
  fmt(q, 2) + ' ' + u + (q > 1 && !['g', 'ml', 'tsp', 'tbsp'].includes(u) ? 's' : '')
export const pretty = (k, opt = { month: 'short', day: 'numeric' }) =>
  date(k).toLocaleDateString('en-US', opt)
export const today = () => iso(new Date())
export function Mini({ n }) {
  return (
    <div className="mini">
      {n.map((v, i) => (
        <span key={i}>
          <b style={{ background: colors[i] }} />
          {i > 0 ? labels[i] + ' ' : ''}
          <strong>
            {num(v, i)} {units[i]}
          </strong>
        </span>
      ))}
    </div>
  )
}
export function Dialog({ title, children, actions, onClose }) {
  const { close } = useApp()
  const ref = useRef()
  useEffect(() => {
    const d = ref.current
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        ;(onClose || close)()
      }}
      onClick={(e) => {
        if (e.target === ref.current) (onClose || close)()
      }}
    >
      <div className="modal">
        <div className="row modalHead">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={onClose || close}>
            <X />
          </button>
        </div>
        <div className="scroll">{children}</div>
        {actions && <div className="actions">{actions}</div>}
      </div>
    </dialog>
  )
}
export function Field({ label, children }) {
  return (
    <label className="field">
      {label}
      {children}
    </label>
  )
}
export function Qty({ value, onChange, label, step = 'any', min = 0, max = 9999999 }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value === '' ? '' : +e.target.value)}
      min={min}
      step={step}
      max={max}
    />
  )
}
export function Tabs({ options, value, onChange }) {
  return (
    <div className="tabs">
      {options.map((t, i) => (
        <button
          key={i}
          className={i === value ? 'on' : ''}
          aria-pressed={i === value}
          onClick={() => onChange(i)}
        >
          {t}
        </button>
      ))}
    </div>
  )
}
export function Dates({ monthly = false, weekly = false }) {
  const { day, setDay } = useApp()
  const days = week(day)
  const move = (n) => {
    if (monthly) {
      let d = date(day)
      d.setDate(1)
      d.setMonth(d.getMonth() + n)
      setDay(iso(d))
    } else setDay(plus(day, n * (weekly ? 7 : 1)))
  }
  return (
    <div className="dates">
      <button className="icon" aria-label="Previous" onClick={() => move(-1)}>
        <ChevronLeft />
      </button>
      <label className="cal">
        <CalendarDays size={17} />
        {weekly
          ? pretty(days[0]) +
            ' – ' +
            pretty(days[6], { month: 'short', day: 'numeric', year: 'numeric' })
          : pretty(
              day,
              monthly
                ? { month: 'long', year: 'numeric' }
                : { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' },
            )}
        <input
          aria-label="Choose date"
          type="date"
          value={day}
          onClick={(e) => {
            try {
              e.target.showPicker()
            } catch {}
          }}
          onChange={(e) => e.target.value && setDay(e.target.value)}
        />
      </label>
      <button className="icon" aria-label="Next" onClick={() => move(1)}>
        <ChevronRight />
      </button>
    </div>
  )
}
export function Header({ title, children }) {
  return (
    <div className="row heading">
      <h1>{title}</h1>
      <div className="flex wrap">{children}</div>
    </div>
  )
}
export function Empty({ children }) {
  return <div className="empty">{children}</div>
}
export function IconBtn({ icon: Icon, label, onClick }) {
  return (
    <button className="icon" title={label} aria-label={label} onClick={onClick}>
      <Icon size={18} />
    </button>
  )
}
export const valid = (q) => Number.isFinite(q) && q > 0 && q <= 9999999

import { nutrients, combineExtra } from './nutrients'
export function More({ items, data, days = 1, average = false, expanded = false }) {
  const { s } = useApp()
  if (!data && !items?.length) return null
  const { values, gaps } = data || combineExtra(s, items)
  const incomplete = gaps.some((x) => x.length > 0)
  return (
    <details className="more" open={expanded || undefined}>
      <summary>More nutrients</summary>
      <div className="extras">
        <div className="sub">
          <span>Nutrient</span>
          <span>{average ? 'Daily avg' : 'Amount'}</span>
          <span>% DV</span>
        </div>
        {nutrients.map(([name, unit, dv], i) => {
          const v = values[i],
            x = v / (average ? days : 1),
            gap = gaps[i],
            part = gap.length > 0,
            known = v !== null
          return (
            <div key={name}>
              <span>{name}</span>
              <b>
                {known
                  ? (part ? '≥ ' : '') + (x > 0 && x < 0.01 ? '<0.01' : fmt(x, 2)) + ' ' + unit
                  : '—'}
              </b>
              <span>{dv && known && !part ? fmt((100 * v) / dv / days, 0) + '%' : '—'}</span>
              {part && (
                <small>
                  {known ? 'Partial · missing ' : 'Unavailable for '}
                  {gap.join(', ')}
                </small>
              )}
            </div>
          )
        })}
      </div>
      <small>
        {incomplete ? 'Partial amounts include known ingredients only. ' : ''}Estimates use labels and
        USDA references. Percentages use{' '}
        <a
          href="https://www.fda.gov/food/nutrition-facts-label/daily-value-nutrition-and-supplement-facts-labels"
          target="_blank"
          rel="noreferrer"
        >
          FDA Daily Values
        </a>
        {days > 1 ? ' across ' + days + ' logged days' : ''}. Total sugars and caffeine have no Daily
        Value.
      </small>
    </details>
  )
}
