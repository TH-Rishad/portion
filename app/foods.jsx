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
  ScanLine,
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
import {
  meals,
  labels,
  units,
  lookup,
  total,
  nutrition,
  scale,
  snapshot,
  plus,
  categories,
  categoryOf,
  pieceOf,
  recipeParts,
} from './model'
import { LabelScanner } from './scan'
import { labelWarnings } from './label'
const lower = (x) => x.trim().toLowerCase()
const clean = (rows) => rows.map(({ id, q }) => ({ id, q }))
const usual = (f) => pieceOf(f) || f.qty
const serving = (f) =>
  pieceOf(f) ? '1 piece (' + portion(f.piece, f.unit) + ')' : portion(f.qty, f.unit)
function Categories({ foods, value, set }) {
  const present = categories.filter((c) => foods.some((f) => !f.parts && categoryOf(f) === c))
  return (
    <div className="cats" role="group" aria-label="Food category">
      {['', ...present].map((c) => (
        <button key={c} className="chip" aria-pressed={value === c} onClick={() => set(c)}>
          {c || 'All categories'}
        </button>
      ))}
    </div>
  )
}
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
  const [modes, setModes] = useState({})
  const [starts] = useState({})
  return (
    <div className="selected">
      {items.map((item, i) => {
        const f = lookup(s, item.id),
          unit = item.unit || f.unit,
          piece = unit === f.unit ? pieceOf(f) : null
        // Start in pieces when the amount is a whole number of them. Amounts are saved by weight.
        starts[item.id] ??= !!piece && Math.abs((item.q / piece) % 1) < 1e-6
        const byPiece = !!piece && (modes[item.id] ?? starts[item.id])
        return (
          <div key={i} className="part">
            <div className="grow">
              {item.name || f.name}
              <small>
                {num(total(s, [item])[0], 0)} kcal
                {byPiece && item.q > 0 ? ' · ' + portion(item.q, unit) : ''}
              </small>
            </div>
            <Qty
              label={'Quantity of ' + f.name}
              value={byPiece && item.q !== '' ? +(item.q / piece).toFixed(3) : item.q}
              onChange={(typed) => {
                const q = byPiece && typed !== '' ? +(typed * piece).toFixed(4) : typed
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
              }}
            />
            {piece ? (
              <select
                aria-label={'Measure ' + f.name + ' by'}
                value={byPiece ? 'piece' : unit}
                onChange={(e) => setModes({ ...modes, [item.id]: e.target.value === 'piece' })}
              >
                <option value="piece">pcs</option>
                <option value={unit}>{unit}</option>
              </select>
            ) : (
              <small>{unit}</small>
            )}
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
    [filter, choose] = useState(0),
    [cat, setCat] = useState('')
  const list = s.foods.filter(
    (f) =>
      (onlyFoods ? !f.parts : filter === 1 ? !!f.parts : true) &&
      (filter !== 0 || !cat || (!f.parts && categoryOf(f) === cat)) &&
      lower(f.name).includes(lower(q)),
  )
  return (
    <>
      <Query value={q} set={set} />
      {!onlyFoods && (
        <Tabs options={['All foods', 'Recipes', 'Combos']} value={filter} onChange={choose} />
      )}
      {filter === 0 && <Categories foods={s.foods} value={cat} set={setCat} />}
      <div className="picklist">
        {(filter === 2 ? s.combos.filter((f) => lower(f.name).includes(lower(q))) : list).map((f) => (
          <button
            key={f.id}
            className="flex choice"
            onClick={() => add(filter === 2 ? f.parts : [{ id: f.id, q: usual(f) }])}
          >
            <span className="token">
              {filter === 2 ? <Bookmark /> : f.parts ? <ChefHat /> : <Package />}
            </span>
            <span className="grow">
              {f.name}
              <small>
                {filter === 2
                  ? f.parts.map((p) => lookup(s, p.id).name).join(' · ')
                  : serving(f)}{' '}
                · {num(filter === 2 ? total(s, f.parts)[0] : nutrition(s, f, usual(f))[0], 0)} kcal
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
    [combo, toggle] = useState(false),
    [kind, setKind] = useState(0),
    [scanning, scan] = useState(false)
  const taken = kind === 0 && s.foods.some((f) => lower(f.name) === lower(name))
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
        if (combo && kind === 0)
          d.foods.unshift({
            name: name.trim(),
            id: uid(),
            unit: 'serving',
            qty: 1,
            yield: 1,
            parts: recipeParts(s, rows),
            note: '',
          })
        else if (combo) d.combos.unshift({ name: name.trim(), id: uid(), parts: clean(rows) })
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
              (combo && (!lower(name) || !rows.length || taken))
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
            <>
              <Tabs options={['Recipe', 'Combo']} value={kind} onChange={setKind} />
              <small>
                {kind === 0
                  ? 'These amounts become one serving of a recipe that you log as a single item.'
                  : 'A combo adds the same separate items to another meal.'}
              </small>
              <input
                aria-label="Name"
                placeholder={kind === 0 ? 'Recipe name' : 'Combination name'}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              {taken && <small>Choose a name that is not in your library yet.</small>}
            </>
          )}
        </>
      )}
      {!rows.length && existing > 0 && <p>Saving clears all foods in this meal.</p>}
      <button className="btn" onClick={() => scan(true)}>
        <ScanLine />
        Scan a new item
      </button>
      {scanning && (
        <FoodEditor
          request={{ scan: true }}
          onDone={(f) => {
            scan(false)
            if (f) setRows([...rows, { id: f.id, q: usual(f) }])
          }}
        />
      )}
      <Picker add={(p) => setRows([...rows, ...clean(p)])} />
    </Dialog>
  )
}
export function Library() {
  const { s, open, commit } = useApp()
  const [q, set] = useState(''),
    [filter, choose] = useState(0),
    [cat, setCat] = useState(''),
    [picked, pickItems] = useState(null)
  const list = (filter === 3 ? s.combos : s.foods).filter(
    (f) => lower(f.name).includes(lower(q)) && (filter === 1 ? f.parts : filter === 2 ? !f.parts : true) &&
      (!cat || filter === 1 || filter === 3 || (!f.parts && categoryOf(f) === cat)),
  )
  return (
    <>
      <Header title="Foods & recipes">
        <button className="btn" onClick={() => open({ type: 'food', scan: true })}>
          <ScanLine />
          Scan label
        </button>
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
      {(filter === 0 || filter === 2) && <Categories foods={s.foods} value={cat} set={setCat} />}
      {filter !== 3 && (
        <div className={'row pickbar' + (picked ? ' picking' : '')}>
          {picked ? (
            <>
              <span>
                {picked.length
                  ? picked.length + ' selected'
                  : 'Tick the oil, condiments, vegetables and protein in your dish.'}
              </span>
              <div className="flex wrap">
                <button className="btn" onClick={() => pickItems(null)}>
                  Cancel
                </button>
                <button
                  className="primary"
                  disabled={!picked.length}
                  onClick={() => {
                    const parts = recipeParts(
                      s,
                      picked.map((id) => ({ id, q: usual(lookup(s, id)) })),
                    )
                    open({ type: 'food', recipe: true, parts })
                    pickItems(null)
                  }}
                >
                  <ChefHat />
                  Make recipe
                </button>
              </div>
            </>
          ) : (
            <button className="btn" onClick={() => pickItems([])}>
              <ChefHat />
              Select items for a recipe
            </button>
          )}
        </div>
      )}
      <div className="library">
        {list.map((f) => {
          const combo = filter === 3
          return (
            <div className="card libitem" key={f.id}>
              <div className="flex">
                {picked && !combo && (
                  <input
                    type="checkbox"
                    aria-label={'Select ' + f.name}
                    checked={picked.includes(f.id)}
                    onChange={(e) =>
                      pickItems(
                        e.target.checked ? [...picked, f.id] : picked.filter((id) => id !== f.id),
                      )
                    }
                  />
                )}
                <span className="token">
                  {combo ? <Bookmark /> : f.parts ? <ChefHat /> : <Package />}
                </span>
                <div className="grow">
                  <h3>{f.name}</h3>
                  <small>
                    {combo
                      ? 'Saved combination'
                      : (f.parts ? 'Recipe' : categoryOf(f)) +
                        ' · ' +
                        portion(f.qty, f.unit) +
                        (pieceOf(f) ? ' · 1 piece is ' + portion(f.piece, f.unit) : '')}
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
// request and onDone let a meal open this editor without losing its own changes.
export function FoodEditor({ request, onDone }) {
  const { s, modal, close, commit } = useApp(),
    a = request || modal,
    finish = (item) => (onDone ? onDone(item) : close()),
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
        ...(recipe ? { parts: [], yield: 100 } : { category: 'Other', piece: null }),
        ...(a.parts ? { parts: a.parts, unit: 'serving', qty: 1, yield: 1 } : {}),
      },
    ),
  )
  const [selecting, select] = useState(false),
    [scanning, scan] = useState(!!a.scan),
    [read, setRead] = useState(null)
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
    (recipe || f.piece == null || valid(f.piece)) &&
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
    else if (!pieceOf(item)) delete item.piece
    commit((d) => {
      if (old) d.foods[d.foods.findIndex((b) => b.id === a.id)] = item
      else d.foods.unshift(item)
    }, 'Library updated')
    finish(item)
  }
  function useLabel(result) {
    const { qty, unit, n, more, piece } = result
    set({ qty, unit, n, more, piece })
    setRead(result)
    scan(false)
  }
  const blanks = recipe ? [] : labels.filter((_, i) => f.n[i] === '')
  const warnings = read ? labelWarnings({ n: f.n, more: extra }) : []
  const mark = (key, value) =>
    read && (value === '' ? ' · not found' : read.unsure.includes(key) ? ' · check' : '')
  const settle = (key) =>
    read?.unsure.includes(key) && setRead({ ...read, unsure: read.unsure.filter((k) => k !== key) })
  if (scanning)
    return <LabelScanner onRead={useLabel} onManual={() => scan(false)} onClose={() => finish()} />
  return (
    <Dialog
      onClose={() => finish()}
      title={(old ? 'Edit ' : 'New ') + (recipe ? 'recipe' : 'food')}
      actions={
        <>
          {old && !used && (
            <button
              className="danger"
              onClick={() => {
                if (confirm('Delete ' + old.name + '?')) {
                  commit((d) => (d.foods = d.foods.filter((b) => b.id !== a.id)))
                  finish()
                }
              }}
            >
              Delete
            </button>
          )}
          <button className="btn" onClick={() => finish()}>
            Cancel
          </button>
          <button className="primary" onClick={save} disabled={!ready}>
            Save {recipe ? 'recipe' : 'food'}
          </button>
        </>
      }
    >
      {!recipe && !used && (
        <button className="btn" onClick={() => scan(true)}>
          <ScanLine />
          {read ? 'Scan again' : 'Scan nutrition label'}
        </button>
      )}
      {read && (
        <>
          <img className="labelPhoto" src={read.photo} alt="Your label photo" />
          <p className="warn">
            Compare every value with the photo before saving. The reader can misread a digit.
            {blanks.length > 0 && ' Not found: ' + blanks.join(', ') + '.'}
          </p>
          {warnings.map((w) => (
            <p className="warn" key={w}>
              {w}
            </p>
          ))}
        </>
      )}
      <Field label="Name">
        <input
          value={f.name}
          placeholder={recipe ? 'e.g. Chicken curry' : 'e.g. Basmati rice, dry'}
          onChange={(e) => set({ name: e.target.value })}
        />
      </Field>
      {duplicate && <small>Choose a unique name.</small>}
      <div className="fields">
        <Field label={['Serving size', mark('qty', f.qty)]}>
          <Qty
            value={f.qty}
            onChange={(qty) => {
              set({ qty })
              settle('qty')
            }}
          />
        </Field>
        <Field label="Unit">
          <select disabled={!!used} value={f.unit} onChange={(e) => set({ unit: e.target.value })}>
            {['g', 'ml', 'piece', 'cup', 'tsp', 'tbsp', 'egg', 'wrap', 'cube', 'serving'].map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </Field>
        {!recipe && (
          <Field label="Category">
            <select value={categoryOf(f)} onChange={(e) => set({ category: e.target.value })}>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
        )}
        {!recipe && ['g', 'ml'].includes(f.unit) && (
          <Field label={'One piece (' + f.unit + ', optional)'}>
            <Qty value={f.piece ?? ''} onChange={(v) => set({ piece: v === '' ? null : v })} />
          </Field>
        )}
        {recipe && (
          <Field label="Finished batch">
            <Qty value={f.yield} onChange={(v) => set({ yield: v })} />
          </Field>
        )}
      </div>
      {recipe ? (
        <>
          <p>
            {f.unit === 'serving'
              ? 'Finished batch is the number of servings these ingredients make.'
              : 'Enter the whole batch in ' + f.unit + ', including any retained liquid.'}{' '}
            Add ingredients for the entire batch below.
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
              <Field key={l} label={[l + ' (' + units[i] + ')', mark(String(i), f.n[i])]}>
                <Qty
                  value={f.n[i]}
                  onChange={(v) => {
                    set({ n: f.n.map((x, j) => (i === j ? v : x)) })
                    settle(String(i))
                  }}
                />
              </Field>
            ))}
          </div>
          {read && blanks.length > 0 && (
            <button
              className="chip"
              onClick={() => set({ n: f.n.map((v) => (v === '' ? 0 : v)) })}
            >
              The label does not list them. Use 0
            </button>
          )}
        </>
      )}
      {!recipe && (
        <details className="extraForm" open={!!read || undefined}>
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
              <Field
                key={name}
                label={[name + ' (' + unit + ')', read?.unsure.includes('m' + i) && ' · check']}
              >
                <Qty
                  value={extra[i] ?? ''}
                  onChange={(v) => {
                    set({ more: extra.map((x, j) => (i === j ? (v === '' ? null : v) : x)) })
                    settle('m' + i)
                  }}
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
