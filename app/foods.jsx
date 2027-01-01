import { nutrients, blankMore, forServing, fdcIds } from './nutrients'
import { More } from './ui'
import { useState } from 'react'
import {
  Search,
  Plus,
  Trash2,
  Pencil,
  BookMarked,
  ChefHat,
  Package,
  Bookmark,
  Check,
  X,
  Utensils,
  Copy,
} from 'lucide-react'
import {
  useApp,
  Dialog,
  Field,
  Qty,
  Tabs,
  Header,
  Mini,
  Empty,
  IconBtn,
  valid,
  uid,
  fmt,
  num,
  portion,
  pretty,
} from './ui'
import { meals, labels, units, zeros, lookup, total, nutrition, scale, snapshot, plus } from './model'
const lower = (x) => x.trim().toLowerCase()
const clean = (rows) => rows.map(({ id, q }) => ({ id, q }))
function Query({ value, set }) {
  return (
    <label className="search">
      <Search size={18} />
      <input
        aria-label="Search foods"
        placeholder="Search foods and recipes"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )
}
function Rows({ items, set }) {
  const { s } = useApp()
  return (
    <div className="selected">
      {items.map((item, i) => {
        const f = lookup(s, item.id),
          unit = item.unit || f.unit
        return (
          <div key={i} className="part">
            <div className="grow">
              {item.name || f.name}
              <small>{num(total(s, [item])[0], 0)} kcal</small>
            </div>
            <Qty
              label={'Quantity of ' + f.name}
              value={item.q}
              onChange={(q) =>
                set(
                  items.map((v, j) =>
                    i !== j
                      ? v
                      : {
                          ...v,
                          q,
                          ...(v.n
                            ? {
                                orig: v.orig || v.n,
                                ref: v.ref || v.q,
                                n: scale(v.orig || v.n, q / (v.ref || v.q)),
                              }
                            : {}),
                        },
                  ),
                )
              }
            />
            <small>{unit}</small>
            <IconBtn
              icon={X}
              label={'Remove ' + f.name}
              onClick={() => set(items.filter((_, j) => j !== i))}
            />
          </div>
        )
      })}
    </div>
  )
}
function Picker({ add, onlyFoods = false }) {
  const { s } = useApp(),
    [q, set] = useState(''),
    [filter, choose] = useState(0)
  const list = s.foods.filter(
    (f) => (onlyFoods ? !f.parts : filter === 1 ? !!f.parts : true) && lower(f.name).includes(lower(q)),
  )
  return (
    <>
      <Query value={q} set={set} />
      {!onlyFoods && (
        <Tabs options={['All foods', 'Recipes', 'Combos']} value={filter} onChange={choose} />
      )}
      <div className="picklist">
        {(filter === 2 ? s.combos.filter((f) => lower(f.name).includes(lower(q))) : list).map((f) => (
          <button
            key={f.id}
            className="flex choice"
            onClick={() => add(filter === 2 ? f.parts : [{ id: f.id, q: f.qty }])}
          >
            <span className="token">
              {filter === 2 ? <Bookmark /> : f.parts ? <ChefHat /> : <Package />}
            </span>
            <span className="grow">
              {f.name}
              <small>
                {filter === 2
                  ? f.parts.map((p) => lookup(s, p.id).name).join(' · ')
                  : portion(f.qty, f.unit)}{' '}
                · {num(filter === 2 ? total(s, f.parts)[0] : nutrition(s, f)[0], 0)} kcal
              </small>
            </span>
            <Plus size={18} />
          </button>
        ))}
        {!(filter === 2 ? s.combos.filter((f) => lower(f.name).includes(lower(q))) : list).length && (
          <Empty>
            {filter === 2
              ? 'No matching combos. Save one from a meal.'
              : 'No matching foods. Add one in Foods & recipes.'}
          </Empty>
        )}
      </div>
    </>
  )
}
export function MealEditor() {
  const { s, modal: a, close, commit, flash, open } = useApp(),
    plan = a.kind === 'plans'
  const [m, setM] = useState(a.m),
    [rows, setRows] = useState(() => structuredClone(a.parts || s[a.kind][a.day]?.[m] || [])),
    [name, setName] = useState(''),
    [combo, toggle] = useState(false)
  const existing = !a.onDish && s[a.kind][a.day]?.[m]?.length
  function save() {
    if (a.onDish) {
      a.onDish(rows)
      close()
      return
    }
    const line = rows.map((p) =>
      plan
        ? { id: p.id, q: p.q }
        : p.n
          ? { name: p.name, id: p.id, unit: p.unit, n: p.n, q: p.q, trace: p.trace }
          : snapshot(s, p),
    )
    commit(
      (d) => {
        d[a.kind][a.day] ??= {}
        d[a.kind][a.day][m] = line
        if (combo) d.combos.unshift({ name: name.trim(), id: uid(), parts: clean(rows) })
      },
      plan ? 'Plan updated' : 'Diary updated',
    )
    close()
  }
  const planned = s.plans[a.day]?.[m] || [],
    prev = s[a.kind][plus(a.day, -1)]?.[m] || []
  return (
    <Dialog
      title={
        a.onDish
          ? 'Rotation meal ' + a.dish
          : (plan ? 'Plan ' : 'Log ') + meals[m].toLowerCase() + ' · ' + pretty(a.day)
      }
      actions={
        <>
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button
            className="primary"
            disabled={
              (!existing && !rows.length) ||
              rows.some((p) => !valid(p.q)) ||
              (combo && (!lower(name) || !rows.length))
            }
            onClick={save}
          >
            {!rows.length && existing
              ? 'Clear meal'
              : a.onDish
                ? 'Use meal'
                : plan
                  ? 'Save plan'
                  : 'Save meal'}
          </button>
        </>
      }
    >
      {a.switchable && (
        <Field label="Meal">
          <select
            value={m}
            onChange={(e) => {
              const next = +e.target.value
              if (
                JSON.stringify(rows) !== JSON.stringify(s.logs[a.day]?.[m] || []) &&
                !confirm('Discard changes to this meal?')
              )
                return
              setM(next)
              setRows(structuredClone(s.logs[a.day]?.[next] || []))
              toggle(false)
            }}
          >
            {meals.map((v, i) => (
              <option key={i} value={i}>
                {v}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="flex wrap">
        {!plan && !!planned.length && (
          <button className="chip" onClick={() => setRows([...rows, ...clean(planned)])}>
            Add planned foods
          </button>
        )}
        {!a.onDish && !!prev.length && (
          <button className="chip" onClick={() => setRows([...rows, ...clean(prev)])}>
            <Copy size={15} />
            Copy yesterday
          </button>
        )}
      </div>
      {!!rows.length && (
        <>
          <Rows items={rows} set={setRows} />
          <Mini n={total(s, rows)} />
          <More items={rows} />
          {!a.onDish && (
            <label className="check">
              <input type="checkbox" checked={combo} onChange={(e) => toggle(e.target.checked)} />
              Save this combination for later
            </label>
          )}
          {combo && (
            <input
              placeholder="Combination name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </>
      )}
      {!rows.length && existing > 0 && <p>Saving clears all foods in this meal.</p>}
      <Picker add={(p) => setRows([...rows, ...clean(p)])} />
    </Dialog>
  )
}
export function Library() {
  const { s, open, commit, pick, day } = useApp()
  const [q, set] = useState(''),
    [filter, choose] = useState(0)
  const list = (filter === 3 ? s.combos : s.foods).filter(
    (f) => lower(f.name).includes(lower(q)) && (filter === 1 ? f.parts : filter === 2 ? !f.parts : true),
  )
  return (
    <>
      <Header title="Foods & recipes">
        <button className="btn" onClick={() => open({ type: 'food' })}>
          <Plus />
          New food
        </button>
        <button className="primary" onClick={() => open({ type: 'food', recipe: true })}>
          <Plus />
          New recipe
        </button>
      </Header>
      <div className="row tools">
        <Tabs options={['All', 'Recipes', 'Foods', 'Combos']} value={filter} onChange={choose} />
        <Query value={q} set={set} />
      </div>
      <div className="library">
        {list.map((f) => {
          const combo = filter === 3
          return (
            <div className="card libitem" key={f.id}>
              <div className="flex">
                <span className="token">
                  {combo ? <Bookmark /> : f.parts ? <ChefHat /> : <Package />}
                </span>
                <div className="grow">
                  <h3>{f.name}</h3>
                  <small>
                    {combo
                      ? 'Saved combination'
                      : (f.parts ? 'Recipe' : 'Food') + ' · ' + portion(f.qty, f.unit)}
                  </small>
                </div>
                {combo ? (
                  <IconBtn
                    icon={Trash2}
                    label="Delete combo"
                    onClick={() => {
                      if (confirm('Delete this combination?'))
                        commit((d) => (d.combos = d.combos.filter((c) => c.id !== f.id)))
                    }}
                  />
                ) : (
                  <IconBtn
                    icon={Pencil}
                    label={'Edit ' + f.name}
                    onClick={() => open({ type: 'food', id: f.id, recipe: !!f.parts })}
                  />
                )}
              </div>
              {f.parts && (
                <p>
                  {f.parts
                    .map((p) => portion(p.q, lookup(s, p.id).unit) + ' ' + lookup(s, p.id).name)
                    .join(' · ')}
                </p>
              )}
              {!f.parts && f.note && <p>{f.note}</p>}
              <Mini n={combo ? total(s, f.parts) : nutrition(s, f)} />
              <More items={combo ? f.parts : null} data={combo ? null : forServing(s, f)} />
            </div>
          )
        })}
      </div>
      {!list.length && <Empty>No results. Create a food or change your search.</Empty>}
    </>
  )
}
export function FoodEditor() {
  const { s, modal: a, open, close, commit } = useApp(),
    recipe = a.recipe,
    old = lookup(s, a.id)
  const [f, update] = useState(() =>
    structuredClone(
      old || {
        name: '',
        unit: 'g',
        qty: 100,
        n: Array(6).fill(''),
        note: '',
        ...(recipe ? { parts: [], yield: 100 } : {}),
      },
    ),
  )
  const [selecting, select] = useState(false)
  const set = (v) => update({ ...f, ...v })
  const duplicate = s.foods.some((b) => b.id !== a.id && lower(b.name) === lower(f.name))
  const extra = f.more || blankMore()
  const sane =
    extra.every((v) => v == null || (Number.isFinite(v) && v >= 0 && v < 1e7)) &&
    (extra[0] == null || extra[1] == null || extra[1] <= extra[0])
  const ready =
    (recipe || sane) &&
    lower(f.name) &&
    !duplicate &&
    valid(f.qty) &&
    (recipe
      ? valid(f.yield) && f.parts.length && f.parts.every((p) => valid(p.q))
      : f.n.every((n) => Number.isFinite(n) && n >= 0 && n < 1e7))
  const used =
    old &&
    (s.foods.some((b) => b.parts?.some((p) => p.id === a.id)) ||
      s.combos.some((b) => b.parts.some((p) => p.id === a.id)) ||
      [s.plans, s.logs].some((map) =>
        Object.values(map).some((day) =>
          Object.values(day)
            .flat()
            .some((p) => p.id === a.id),
        ),
      ))
  function save() {
    const item = { ...f, name: f.name.trim(), id: a.id || uid() }
    if (recipe) delete item.n
    commit((d) => {
      if (old) d.foods[d.foods.findIndex((b) => b.id === a.id)] = item
      else d.foods.unshift(item)
    }, 'Library updated')
    close()
  }
  return (
    <Dialog
      title={(old ? 'Edit ' : 'New ') + (recipe ? 'recipe' : 'food')}
      actions={
        <>
          {old && !used && (
            <button
              className="danger"
              onClick={() => {
                if (confirm('Delete ' + old.name + '?')) {
                  commit((d) => (d.foods = d.foods.filter((b) => b.id !== a.id)))
                  close()
                }
              }}
            >
              Delete
            </button>
          )}
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button className="primary" onClick={save} disabled={!ready}>
            Save {recipe ? 'recipe' : 'food'}
          </button>
        </>
      }
    >
      <Field label="Name">
        <input
          value={f.name}
          placeholder={recipe ? 'e.g. Chicken curry' : 'e.g. Basmati rice, dry'}
          onChange={(e) => set({ name: e.target.value })}
        />
      </Field>
      {duplicate && <small>Choose a unique name.</small>}
      <div className="fields">
        <Field label="Serving size">
          <Qty value={f.qty} onChange={(qty) => set({ qty })} />
        </Field>
        <Field label="Unit">
          <select disabled={!!used} value={f.unit} onChange={(e) => set({ unit: e.target.value })}>
            {['g', 'ml', 'piece', 'cup', 'tsp', 'tbsp', 'egg', 'wrap', 'cube', 'serving'].map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </Field>
        {recipe && (
          <Field label="Finished batch">
            <Qty value={f.yield} onChange={(v) => set({ yield: v })} />
          </Field>
        )}
      </div>
      {recipe ? (
        <>
          <p>
            Enter the whole batch in {f.unit}, including any retained liquid. Add ingredients for the
            entire batch below.
          </p>
          <Rows items={f.parts} set={(parts) => set({ parts })} />
          {ready && (
            <>
              <b>Per {portion(f.qty, f.unit)}</b>
              <Mini n={nutrition(s, f)} />
              <More data={forServing(s, f)} />
            </>
          )}
          <button className="btn" onClick={() => select(!selecting)}>
            {selecting ? <Check /> : <Plus />}
            {selecting ? 'Done adding' : 'Add ingredients'}
          </button>
          {selecting && <Picker onlyFoods add={(parts) => set({ parts: [...f.parts, ...parts] })} />}
        </>
      ) : (
        <>
          <p>Enter the nutrition for one serving. Use 0 for nutrients that are absent.</p>
          <div className="fields">
            {labels.map((l, i) => (
              <Field key={l} label={l + ' (' + units[i] + ')'}>
                <Qty value={f.n[i]} onChange={(v) => set({ n: f.n.map((x, j) => (i === j ? v : x)) })} />
              </Field>
            ))}
          </div>
        </>
      )}
      {!recipe && (
        <details className="extraForm">
          <summary>More nutrients · optional</summary>
          <p>
            Use amounts for the serving above. Leave missing values blank. Enter 0 only for known zeros.
          </p>
          {fdcIds[f.id] && (
            <small>
              Original estimates use your label where available and{' '}
              <a
                href={'https://fdc.nal.usda.gov/food-details/' + fdcIds[f.id] + '/nutrients'}
                target="_blank"
                rel="noreferrer"
              >
                USDA data
              </a>
              .
            </small>
          )}
          <div className="fields two">
            {nutrients.map(([name, unit], i) => (
              <Field key={name} label={name + ' (' + unit + ')'}>
                <Qty
                  value={extra[i] ?? ''}
                  onChange={(v) =>
                    set({ more: extra.map((x, j) => (i === j ? (v === '' ? null : v) : x)) })
                  }
                />
              </Field>
            ))}
          </div>
          {!sane && (
            <p className="warn">Use nonnegative values. Added sugars cannot exceed total sugars.</p>
          )}
        </details>
      )}
      <Field label={recipe ? 'Recipe notes' : 'Notes or label source'}>
        <textarea value={f.note} onChange={(e) => set({ note: e.target.value })} />
      </Field>
      {used && (
        <small>
          Used in a meal, plan, recipe or combo. Units and deletion are locked. Edits update plans but
          preserve logged nutrition.
        </small>
      )}
    </Dialog>
  )
}
