import { useState, useEffect } from 'react'
import { Dumbbell, Footprints, Plus } from 'lucide-react'
import { meals, dayTotal, defaults, target, total, colors, labels, units } from './model'
import { useApp, pretty, today, num, fmt } from './ui'
import Dish from './art'
import { WaterButtons } from './body-cards'
import { waterGoal } from './body'

export function Today({ expand }) {
  const { s, pick, open, setDay, go } = useApp()
  const [date, change] = useState(today)
  useEffect(() => {
    const refresh = () => change(today())
    const timer = setInterval(refresh, 60000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  const current = dayTotal(s, date),
    personal = target(s, date),
    goal = personal?.n || defaults
  const left = goal[0] - current[0]
  return (
    <div className="glance">
      <div className="row">
        <h1>Today</h1>
        <b>{pretty(date, { weekday: 'short', month: 'short', day: 'numeric' })}</b>
      </div>
      <div className="energy">
        <div className="glanceTitle">
          <strong>{num(current[0], 0)}</strong> / {num(goal[0], 0)} kcal
        </div>
        <div className="quickBar">
          <i style={{ width: Math.min(100, (current[0] / goal[0]) * 100) + '%' }} />
        </div>
        <button className="energyFoot" onClick={() => open({ type: 'goal' })}>
          {num(Math.abs(left), 0)} kcal {left >= 0 ? 'left' : 'over'}
          <span>{personal ? 'My targets' : 'Reference targets'}</span>
        </button>
      </div>
      <div className="card glanceData">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i}>
            <div className="row">
              <b>{labels[i]}</b>
              <span>
                {num(current[i], i)} / {num(goal[i], i)} {units[i]}
                {i === 5 ? ' limit' : ''}
              </span>
            </div>
            <div className="quickBar">
              <i
                style={{
                  background: colors[i],
                  width: Math.min(100, (current[i] / goal[i]) * 100) + '%',
                }}
              />
            </div>
          </div>
        ))}
        <button
          className="row link"
          onClick={() => {
            setDay(date)
            expand()
          }}
        >
          <Footprints size={18} />{' '}
          {s.steps?.[date] != null ? fmt(s.steps[date], 0) + ' steps' : 'Log steps'}
        </button>
      </div>
      <div className="card glanceData">
        <div className="row glanceWater">
          <b>Water</b>
          <span>
            {fmt(s.water?.[date] ?? 0, 0)} / {fmt(waterGoal(s, date), 0)} ml
          </span>
          <WaterButtons day={date} amounts={[250]} />
        </div>
      </div>
      <button
        className="btn"
        onClick={() => {
          setDay(date)
          go(5)
        }}
      >
        <Dumbbell size={18} />
        Exercise · {s.workouts?.[date]?.length || 0} logged
      </button>
      <div className="quickMeals">
        {meals.map((meal, m) => (
          <button className="card" key={meal} onClick={() => pick(date, m)}>
            <Dish i={m} />
            <span>
              {meal}
              <small>{num(total(s, s.logs[date]?.[m] || [])[0], 0)} kcal</small>
            </span>
            <Plus size={16} />
          </button>
        ))}
      </div>
      <button
        className="btn"
        onClick={() => {
          setDay(date)
          expand()
        }}
      >
        Open full diary
      </button>
    </div>
  )
}
