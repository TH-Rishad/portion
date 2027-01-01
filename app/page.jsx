import { ImportDay } from './importer'
import { Exercise, TrainingCard, WorkoutEditor } from './exercise'
import { Dumbbell } from 'lucide-react'
import { More } from './ui'
import { Today } from './today'
import { dayRows } from './nutrients'
import { Steps } from './steps'
import { useState, useRef, useEffect } from 'react'
import {
  BookOpen,
  CalendarDays,
  ShoppingBasket,
  ChartNoAxesColumn,
  NotebookTabs,
  Target,
  Plus,
  Pencil,
  Flame,
  Beef,
  Wheat,
  Droplets,
  Leaf,
  CloudDrizzle,
  Settings2,
  ArrowUpFromLine,
  Check,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { C, useApp, Header, Dates, Dialog, fmt, num, portion, pretty, today, Mini, IconBtn } from './ui'
import {
  initial,
  meals,
  week,
  plus,
  labels,
  units,
  colors,
  total,
  dayTotal,
  defaults,
  target,
  estimate,
  goalNames,
  lookup,
  snapshot,
} from './model'
import Dish from './art'
import { Library, FoodEditor, MealEditor } from './foods'
import { Planner, Shopping } from './planning'
import { WeightCard } from './goals'
import { WaterCard, MeasureCard } from './body-cards'
import { Reports, Goals } from './analysis'
const menu = [
  ['Food diary', BookOpen, Diary],
  ['Planner', CalendarDays, Planner],
  ['Foods & recipes', NotebookTabs, Library],
  ['Shopping', ShoppingBasket, Shopping],
  ['Reports', ChartNoAxesColumn, Reports],
  ['Exercise', Dumbbell, Exercise],
]
import { Profiles, Account, Reconnect } from './profiles'
import { diarySession } from './session'
import { UserRound } from 'lucide-react'
import { connected } from './drive'
import { keepStorage, saveFile } from './device'
import { UpdateNotice, reloadIfReady } from './update'
export default function App() {
  const [user, set] = useState(null)
  if (!user) return <Profiles enter={set} />
  return <Notebook key={user.record.id} user={user} exit={() => set(null)} />
}
function Notebook({ user, exit }) {
  const [{ state: s, record: account, status, error, combined }, update] = useState({
    ...user,
    status: 'Opening…',
    error: '',
  })
  const [compact, view] = useState(
    () => location.hash === '#today' || localStorage.getItem('portion.compact') === '1',
  )
  function showCompact(active) {
    view(active)
    localStorage.setItem('portion.compact', active ? '1' : '0')
    history.replaceState(null, '', active ? '#today' : location.pathname)
  }
  const [session] = useState(() => diarySession(user, update))
  const [day, setDay] = useState(today),
    [tab, setTab] = useState(0),
    [modal, open] = useState(user.fresh ? { type: 'goal' } : null),
    [notice, setNotice] = useState('')
  const timer = useRef()
  function flash(t) {
    clearTimeout(timer.current)
    setNotice(t)
    timer.current = setTimeout(() => setNotice(''), 2200)
  }
  useEffect(() => {
    function guard(e) {
      if (session.unsafe()) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    function refresh() {
      session.sync(!!user.enable).catch(() => {})
    }
    session.broadcast()
    keepStorage()
    refresh()
    const periodic = setInterval(refresh, 90000)
    window.addEventListener('beforeunload', guard)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(periodic)
      clearTimeout(timer.current)
      window.removeEventListener('beforeunload', guard)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [session, user])
  useEffect(() => {
    if (combined) flash('Combined with changes from your other device')
  }, [combined])
  useEffect(() => session.setEditing(!!modal && modal.type !== 'account'), [modal, session])
  function commit(fn, msg) {
    session.change(fn)
    if (msg) flash(msg)
  }
  const lock = async () => {
    await session.stop()
    if (!reloadIfReady()) exit()
  }
  function backup() {
    saveFile('portion-' + today() + '.json', JSON.stringify(s, null, 2), 'application/json')
  }
  const close = () => open(null)
  const [reportView, setReportView] = useState(1)
  const go = (i, view) => {
    if (view != null) setReportView(view)
    if (compact) showCompact(false)
    setTab(i)
    close()
    window.scrollTo(0, 0)
  }
  const pick = (day, m, kind = 'logs', parts, switchable) =>
    open({ type: 'meal', day, m, kind, parts, switchable })
  const Screen = menu[tab][2]
  return (
    <C.Provider
      value={{
        s,
        account,
        status,
        error,
        sync: session.sync,
        disableCloud: session.detach,
        lock,
        commit,
        day,
        setDay,
        go,
        open,
        close,
        modal,
        pick,
        flash,
        backup,
        reportView,
        setReportView,
      }}
    >
      <header>
        <div className="nav">
          <button className="brand" onClick={() => go(0)}>
            <img src="./favicon.svg" alt="" />
            Portion
          </button>
          <nav>
            {menu.map(([name, Icon], i) => (
              <button
                key={name}
                aria-current={!compact && tab === i ? 'page' : undefined}
                onClick={() => go(i)}
              >
                <Icon size={19} />
                <span>{name}</span>
              </button>
            ))}
          </nav>
          <button className="goalBtn" disabled={!s} onClick={() => open({ type: 'goal' })}>
            <Target size={19} />
            My targets
          </button>
          <button
            className="profileBtn"
            onClick={() => open({ type: 'account' })}
            aria-label="Profile and storage"
            title={account.name + ' · ' + status}
          >
            <UserRound size={19} />
            <span>{account.name}</span>
          </button>
        </div>
      </header>
      <main>
        <div className="accountLine">
          <button className="link" onClick={() => (compact ? go(0) : showCompact(true))}>
            {compact ? 'Full diary' : 'Compact Today'}
          </button>
          <button className="link" onClick={() => open({ type: 'account' })}>
            {account.name} · {status}
          </button>
        </div>
        <UpdateNotice before={session.stop} />
        {error && (
          <div role="alert" className="warn row">
            {error}
            <button className="btn" onClick={backup}>
              Export copy
            </button>
          </div>
        )}
        {account.cloud && !connected() && modal?.type !== 'account' && <Reconnect />}
        {compact ? <Today expand={() => go(0)} /> : <Screen />}
      </main>
      <div className="notify" role="status">
        {notice}
      </div>
      {modal?.type === 'account' && <Account />}
      {modal?.type === 'import' && <ImportDay />}
      {modal?.type === 'workout' && <WorkoutEditor />}
      {modal?.type === 'meal' && <MealEditor />}
      {modal?.type === 'food' && <FoodEditor />}
      {modal?.type === 'goal' && <Goals />}
    </C.Provider>
  )
}
function Diary() {
  const { s, day, setDay, open, pick, go } = useApp()
  const days = week(day),
    log = s.logs[day] || {},
    planned = s.plans[day] || {},
    n = dayTotal(s, day),
    active = target(s, day),
    goal = active?.n || defaults
  const remain = Math.round(goal[0] - n[0]),
    pct = Math.min(1, n[0] / goal[0])
  return (
    <>
      <Header title="Food diary">
        {day !== today() && (
          <button className="btn" onClick={() => setDay(today())}>
            Today
          </button>
        )}
        <Dates />
        <button className="primary" onClick={() => pick(day, 0, 'logs', undefined, true)}>
          <Plus size={19} />
          Log food
        </button>
      </Header>
      <div className="diary">
        <div className="mealcol">
          <div className="week card">
            <IconBtn icon={ChevronLeft} label="Previous week" onClick={() => setDay(plus(day, -7))} />
            {days.map((k) => (
              <button
                key={k}
                onClick={() => setDay(k)}
                aria-pressed={day === k}
                className={(day === k ? 'sel ' : '') + (k === today() ? 'today' : '')}
              >
                <span>{pretty(k, { weekday: 'short' })}</span>
                <strong>{pretty(k, { day: 'numeric' })}</strong>
                {Object.values(s.logs[k] || {}).flat().length > 0 && <i />}
              </button>
            ))}
            <IconBtn icon={ChevronRight} label="Next week" onClick={() => setDay(plus(day, 7))} />
          </div>
          <div className="row sectionTitle">
            <h2>Meals</h2>
            <button className="link" onClick={() => go(1)}>
              <CalendarDays size={17} />
              Meal planner
            </button>
          </div>
          {meals.map((meal, m) => {
            const items = log[m] || [],
              p = planned[m] || [],
              a = total(s, items)
            return (
              <section key={m} className="card meal">
                <div className="flex">
                  <Dish i={m} />
                  <div className="grow">
                    <h3>{meal}</h3>
                    <div className="mealCount">
                      {fmt(a[0], 0)} kcal <span>·</span> {items.length}{' '}
                      {items.length === 1 ? 'item' : 'items'}
                    </div>
                  </div>
                  <button
                    className="add"
                    onClick={() => pick(day, m)}
                    aria-label={'Add food to ' + meal}
                  >
                    <Plus size={17} />
                    Add food
                  </button>
                </div>
                {!!items.length && (
                  <div className="entries">
                    {items.map((p, i) => (
                      <button key={i} className="row" onClick={() => pick(day, m)}>
                        <span>
                          {p.name} <small>{portion(p.q, p.unit)}</small>
                        </span>
                        <span>
                          {num(p.n[0], 0)} kcal <Pencil size={13} />
                        </span>
                      </button>
                    ))}
                    <Mini n={a} />
                    <More items={items} />
                  </div>
                )}
                {!!p.length && !items.length && (
                  <button className="planNote" onClick={() => pick(day, m, 'logs', p)}>
                    <CalendarCheck size={17} />
                    Log plan · {p.map((p) => lookup(s, p.id).name).join(', ')}
                  </button>
                )}
              </section>
            )
          })}
        </div>
        <aside className="side">
          <div className="energy">
            <div className="row">
              <h2>Daily energy</h2>
              <button
                className="icon"
                aria-label="Set daily targets"
                onClick={() => open({ type: 'goal' })}
              >
                <Settings2 size={20} />
              </button>
            </div>
            <div className="energyBody">
              <div className="ring">
                <svg viewBox="0 0 140 140">
                  <circle cx="70" cy="70" r="61" fill="none" stroke="#ffffff29" strokeWidth="11" />
                  <circle
                    cx="70"
                    cy="70"
                    r="61"
                    fill="none"
                    stroke="#baf783"
                    strokeLinecap="round"
                    strokeWidth="11"
                    pathLength="100"
                    strokeDasharray={pct * 100 + ' 100'}
                    transform="rotate(-90 70 70)"
                  />
                </svg>
                <strong>{fmt(n[0], 0)}</strong>
                <span>kcal eaten</span>
              </div>
              <div className="energyVals">
                <span>
                  <Target size={16} />
                  Daily target
                </span>
                <b>
                  {fmt(goal[0], 0)} <em>kcal</em>
                </b>
                <span>
                  <Flame size={16} />
                  {remain >= 0 ? 'Remaining' : 'Over target'}
                </span>
                <b>
                  {fmt(Math.abs(remain), 0)} <em>kcal</em>
                </b>
              </div>
            </div>
            <button className="energyFoot" onClick={() => open({ type: 'goal' })}>
              {active ? active.name : 'Reference targets'}
              <span>
                {active ? 'Edit' : 'Personalize'} <Pencil size={14} />
              </span>
            </button>
          </div>
          <section className="card nutrient">
            <div className="row">
              <h2>Nutrients</h2>
              <button className="link" onClick={() => go(4)}>
                View report
              </button>
            </div>
            {labels.slice(1).map((l, j) => {
              const i = j + 1,
                Icon = [Beef, Wheat, Droplets, Leaf, CloudDrizzle][j]
              return (
                <div className="meter" key={i} style={{ '--tone': colors[i] }}>
                  <div className="row">
                    <b>
                      <Icon size={18} />
                      {l}
                    </b>
                    <span>
                      <strong>{num(n[i], i)}</strong> / {fmt(goal[i])} {units[i]}
                    </span>
                  </div>
                  <div className="track">
                    <div style={{ width: Math.min(100, (n[i] / goal[i]) * 100) + '%' }} />
                  </div>
                </div>
              )
            })}
            <small>Sodium is a daily limit.</small>
            <More items={dayRows(s, day)} />
          </section>
          <WaterCard key={'water' + day + ':' + s.water?.[day]} />
          <Steps key={'steps' + day + ':' + s.steps?.[day]} />
          <TrainingCard />
          <WeightCard key={day} />
          <MeasureCard key={'tape' + day + JSON.stringify(s.measures)} />
        </aside>
      </div>
    </>
  )
}
