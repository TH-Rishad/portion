import { Rotation } from './rotation'
import { More } from './ui'
import { dayRows } from './nutrients'
import { useState } from 'react'
import {
  Plus,
  Check,
  ShoppingBasket,
  Copy,
  ClipboardList,
  CalendarCheck,
  Pencil,
  Printer,
  ShoppingCart,
  CalendarDays,
} from 'lucide-react'
import {
  Header,
  Dates,
  Empty,
  IconBtn,
  Mini,
  Tabs,
  Qty,
  useApp,
  today,
  fmt,
  pretty,
  portion,
  num,
} from './ui'
import { meals, lookup, total, dayTotal, week, plus, shoppingRows, snapshot } from './model'
export function Planner() {
  const { s, day, setDay, go, pick, commit } = useApp()
  const days = week(day),
    count = days.filter((k) => Object.values(s.plans[k] || {}).flat().length).length
  function copy(k) {
    const dest = plus(k, 1)
    if (
      Object.values(s.plans[dest] || {}).flat().length &&
      !confirm('Replace the plan for ' + pretty(dest) + '?')
    )
      return
    commit(
      (d) => {
        d.plans[dest] = structuredClone(d.plans[k])
      },
      'Copied to ' + pretty(dest),
    )
    setDay(dest)
  }
  return (
    <>
      <Header title="Meal planner">
        <Dates weekly />
        <button className="primary" onClick={() => go(3)}>
          <ShoppingBasket />
          Check pantry
        </button>
      </Header>
      <div className="row tools">
        <p>{count} of 7 days planned · Plans stay separate from your food diary.</p>
        <button className="link" onClick={() => setDay(today())}>
          This week
        </button>
      </div>
      <Rotation days={days} key={days[0]} />
      <div className="planner">
        {days.map((k) => {
          const n = dayTotal(s, k, 'plans'),
            filled = !!Object.values(s.plans[k] || {}).flat().length
          return (
            <section key={k} className={'card plan ' + (k === today() ? 'current' : '')}>
              <div className="row">
                <h3>
                  {pretty(k, { weekday: 'long' })} <small>{pretty(k)}</small>
                </h3>
                {filled && (
                  <div className="flex wrap">
                    <button className="link" onClick={() => copy(k)}>
                      <Copy size={16} />
                      Copy to next day
                    </button>
                    <button
                      className="link"
                      onClick={() => {
                        setDay(k)
                        go(0)
                      }}
                    >
                      <CalendarCheck size={16} />
                      Open diary
                    </button>
                  </div>
                )}
              </div>
              <div className="slots">
                {meals.map((m, i) => {
                  const items = s.plans[k]?.[i] || []
                  return (
                    <button
                      className={'slot ' + (items.length ? 'filled' : '')}
                      key={m}
                      onClick={() => pick(k, i, 'plans')}
                    >
                      <span className="row">
                        {m}
                        {items.length ? <Pencil size={15} /> : <Plus size={18} />}
                      </span>
                      {items.map((p, j) => (
                        <small key={j}>
                          {portion(p.q, lookup(s, p.id).unit)} {lookup(s, p.id).name}
                        </small>
                      ))}
                      {items.length > 0 && <strong>{num(total(s, items)[0], 0)} kcal</strong>}
                    </button>
                  )
                })}
              </div>
              {filled && (
                <>
                  <Mini n={n} />
                  <More items={dayRows(s, k, 'plans')} />
                </>
              )}
            </section>
          )
        })}
      </div>
    </>
  )
}
export function Shopping() {
  const { s, day, setDay, commit, go, flash } = useApp(),
    days = week(day),
    key = days[0],
    inv = s.inventory[key] || {},
    rows = shoppingRows(s, days)
  const [mode, change] = useState(0),
    buy = rows.filter((f) => f.left > 0 && f.buy),
    remaining = buy.filter((f) => !f.bought),
    unsure = rows.filter((f) => f.left > 0 && !f.buy)
  const write = (fn) =>
    commit((d) => {
      d.inventory[key] ??= {}
      const data = d.inventory[key]
      data.stock ??= {}
      fn(data)
    })
  const edit = (id, data) => write((w) => (w.stock[id] = { ...w.stock[id], ...data }))
  const amount = (f, x) => portion(Math.ceil(x * 1000 - 1e-8) / 1000, f.unit)
  function all() {
    write((w) => {
      for (const f of unsure) w.stock[f.id] = { ...w.stock[f.id], buy: true }
    })
  }
  const [copyInfo, setCopy] = useState('')
  async function exportList() {
    const txt = remaining.map((f) => amount(f, f.left) + '  ' + f.name).join('\n')
    try {
      await navigator.clipboard.writeText(txt)
      flash('Shopping list copied')
    } catch {
      setCopy(txt)
    }
  }
  return (
    <>
      <Header title="Shopping">
        <Dates weekly />
        <button className="btn" onClick={() => go(1)}>
          <CalendarDays />
          Edit plan
        </button>
      </Header>
      {!rows.length ? (
        <div className="card blank">
          <ShoppingBasket />
          <h2>Your shopping list starts with a plan</h2>
          <p>Choose meals for this week to see the ingredients you need.</p>
          <button className="primary" onClick={() => go(1)}>
            Plan meals
          </button>
        </div>
      ) : (
        <>
          <div className="row tools">
            <Tabs
              options={['Pantry check', 'Checkout (' + buy.length + ')']}
              value={mode}
              onChange={change}
            />
            <small>
              {rows.length} ingredients · {rows.filter((f) => !f.left).length} in stock
            </small>
          </div>
          {!mode ? (
            <div className="card shop">
              <div className="row">
                <h2>Ingredients for the week</h2>
                <button className="link" onClick={all} disabled={!unsure.length}>
                  Select all remaining
                </button>
              </div>
              <p>
                Mark what you have, or enter a partial quantity. Select “Buy” for anything missing. Stock
                counts apply to this week.
              </p>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!inv.batches}
                  onChange={(e) => write((w) => (w.batches = e.target.checked))}
                />
                Round recipes up to whole batches
              </label>
              {rows.map((f) => (
                <div className="shoprow" key={f.id}>
                  <div>
                    <b>{f.name}</b>
                    <small>Need {amount(f, f.need)}</small>
                  </div>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={!f.left}
                      onChange={(e) =>
                        edit(f.id, { have: e.target.checked ? f.need : 0, buy: false, purchased: 0 })
                      }
                    />
                    Have all
                  </label>
                  <label className="qtyfield">
                    <Qty
                      label={'On hand ' + f.name}
                      value={f.have ?? 0}
                      onChange={(have) => edit(f.id, { have: Math.max(0, have), purchased: 0 })}
                    />
                    {f.unit}
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      disabled={!f.left}
                      checked={!!f.left && !!f.buy}
                      onChange={(e) => edit(f.id, { buy: e.target.checked, purchased: 0 })}
                    />
                    Buy {f.left ? amount(f, f.left) : ''}
                  </label>
                </div>
              ))}
              <div className="row tools">
                <small>
                  {unsure.length} unselected · {buy.length} to buy
                </small>
                <button className="primary" onClick={() => change(1)} disabled={!buy.length}>
                  <ShoppingCart />
                  Review checkout
                </button>
              </div>
            </div>
          ) : (
            <div className="card shop">
              <div className="row">
                <h2>Shopping list</h2>
                <small>{remaining.length} left</small>
              </div>
              {unsure.length > 0 && (
                <p>
                  {unsure.length} unchecked ingredients excluded.{' '}
                  <button className="link" onClick={() => change(0)}>
                    Review pantry
                  </button>
                </p>
              )}
              {!buy.length ? (
                <Empty>Select missing items in Pantry check.</Empty>
              ) : (
                <>
                  {buy.map((f) => (
                    <label key={f.id} className={'row buyrow ' + (f.bought ? 'done' : '')}>
                      <span className="check">
                        <input
                          type="checkbox"
                          checked={f.bought}
                          onChange={(e) => edit(f.id, { purchased: e.target.checked ? f.left : 0 })}
                        />
                        {f.name}
                      </span>
                      <b>{amount(f, f.left)}</b>
                    </label>
                  ))}
                  {!remaining.length && <p>All selected items purchased.</p>}
                  <div className="flex wrap tools">
                    <button className="btn" disabled={!remaining.length} onClick={exportList}>
                      <Copy />
                      Copy remaining
                    </button>
                    <button className="btn" onClick={() => window.print()}>
                      <Printer />
                      Print list
                    </button>
                  </div>
                  {copyInfo && (
                    <textarea
                      aria-label="Copy this list"
                      readOnly
                      onFocus={(e) => e.target.select()}
                      value={copyInfo}
                    />
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}
    </>
  )
}
