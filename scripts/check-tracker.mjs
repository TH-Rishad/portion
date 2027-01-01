import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import {
  initial,
  lookup,
  dayTotal,
  snapshot,
  total,
  nutrition,
  week,
  plus,
  shoppingRows,
  estimate,
  report,
  target,
  defaults,
} from '../app/model.js'
const s = structuredClone(initial())
const d = '2026-12-31',
  days = week(d)
assert.equal(days[6], '2027-01-03')
const round = (n) => n.map((k) => +k.toFixed(2))
const get = (id, q) => round(nutrition(s, lookup(s, id), q))
assert.deepEqual(get('daal', 630), [819.74, 50.4, 126.6, 13.37, 18.8, 5154.5])
assert.deepEqual(get('latte'), [81.83, 6.82, 12.67, 0.14, 0, 104.68])
assert.deepEqual(get('chai'), [113.2, 7.47, 18.22, 0.97, 0, 124.31])
const breakfast = s.combos[0].parts
s.plans[d] = { 0: breakfast }
assert.equal(dayTotal(s, d)[0], 0)
s.logs[d] = { 0: breakfast.map((p) => snapshot(s, p)) }
assert.deepEqual(round(dayTotal(s, d)), round(total(s, breakfast)))
const saved = round(dayTotal(s, d))
console.log('Breakfast kcal, protein, carbs, fat, fiber, sodium:', saved)
assert.equal(saved[0], 700.77)
assert.equal(saved[1], 43.68)
s.plans[plus(d, 1)] = {
  1: [
    { id: 'daal', q: 200 },
    { id: 'milk', q: 2 },
  ],
}
const wanted = (id) => shoppingRows(s, days).find((f) => f.id === id)
assert.equal(wanted('milk').need, 21)
assert.equal(wanted('egg').need, 3)
assert(Math.abs(wanted('mung').need - 30000 / 630) < 0.001)
const inv = (s.inventory[days[0]] = {
  batches: true,
  stock: { mung: { have: 35, buy: true }, egg: { have: 3 } },
})
assert.equal(wanted('mung').left, 65)
assert.equal(wanted('egg').left, 0)
assert.equal(wanted('knorr').need, 2)
assert.equal(wanted('oil').need, 6)
assert.deepEqual(
  shoppingRows(s, days)
    .filter((f) => f.left && f.buy)
    .map((f) => f.id),
  ['mung'],
)
inv.stock.mung.purchased = 65
assert(wanted('mung').bought)
lookup(s, 'daal').yield = 500
assert.deepEqual(round(dayTotal(s, d)), saved)
assert.equal(get('daal', 100)[1], 10.08)
const profile = { age: 30, height: 175, weight: 70, activity: 1, sex: 'm', lifts: 3, goal: 0 }
const t = estimate(profile)
assert(estimate({ ...profile, goal: 1 })[0] < t[0] && estimate({ ...profile, goal: 2 })[0] > t[0])
assert(estimate({ ...profile, lifts: 0 })[0] < t[0] && estimate({ ...profile, lifts: 6 })[0] > t[0])
s.targets[d] = { n: t, name: 'Maintenance' }
assert(!target(s, days[0]))
s.logs[days[0]] = { 1: [snapshot(s, { id: 'egg', q: 1 })] }
assert.equal(report(s, days).logged.length, 2)
assert.equal(report(s, days).goal[0], t[0] + defaults[0])
console.log('Recipes, inventory, checkout, logged snapshots, targets and reporting passed')
const render = await build({
  stdin: {
    contents: `import React from "react";import {renderToStaticMarkup} from "react-dom/server";import {C} from "./app/ui";import {MealEditor,FoodEditor,Library} from "./app/foods";import {Planner,Shopping} from "./app/planning";import {Reports,Goals} from "./app/analysis";import {Diary} from "./app/page";import {Today} from "./app/today";import {Exercise, WorkoutEditor} from "./app/exercise";import {ImportDay} from "./app/importer";export default (s,day)=>[Diary,Library,Planner,Shopping,Reports,Goals,MealEditor,FoodEditor,Exercise,WorkoutEditor,ImportDay,Today].map(Component=>renderToStaticMarkup(<C.Provider value={{s,day,modal:{day,m:0,kind:'logs',id:'daal',recipe:true}}}><Component/></C.Provider>))`,
    loader: 'jsx',
    resolveDir: process.cwd(),
  },
  plugins: [
    {
      name: 'diary-test',
      setup(b) {
        b.onLoad({ filter: /page\.jsx$/ }, (a) => ({
          loader: 'jsx',
          contents: readFileSync(a.path, 'utf8').replace('function Diary()', 'export function Diary()'),
        }))
      },
    },
  ],
  bundle: true,
  jsx: 'automatic',
  platform: 'node',
  format: 'cjs',
  write: false,
})
const { createRequire } = await import('node:module')
const comp = { exports: {} }
new Function('module', 'require', 'exports', render.outputFiles[0].text)(
  comp,
  createRequire(import.meta.url),
  comp.exports,
)
const screens = comp.exports.default(s, d)
assert(screens.at(-1).includes('Open full diary'))
assert(screens[0].includes('701') && screens[0].includes('Paratha'))
assert(screens[3].includes('Yellow split mung'))
console.log(
  'Rendered all views and editors with a populated week:',
  screens.map((x) => x.length),
)
const { energy, tapeFat, training, weighTrend, levels } = await import('../app/model.js')
const testP = {
  age: 34,
  sex: 'm',
  weight: 80,
  height: 180,
  goal: 1,
  goalKg: 74,
  level: 4,
  pace: 500,
  minutes: 45,
  lifts: 6,
  sets: 15,
  formula: 2,
}
assert.equal(energy(testP), null)
assert.equal(estimate({ ...testP, fatPct: 0 }), null)
assert.deepEqual(
  levels.map((l) => l[0]),
  [1, 1.2, 1.375, 1.465, 1.55, 1.725, 1.9],
)
assert.equal(estimate({ ...testP, formula: 0 })[0], 2228)
assert.equal(estimate({ ...testP, formula: 0, pace: 250 })[0], 2478)
assert.equal(
  estimate({ ...testP, age: 26, weight: 90, height: 170, goal: 0, level: 1, formula: 0 })[0],
  2205,
)
assert.equal(energy({ ...testP, formula: 1 }).bmr, 13.397 * 80 + 4.799 * 180 - 5.677 * 34 + 88.362)
assert.deepEqual(
  [15, 20, 25].map((fatPct) => estimate({ ...testP, fatPct })[0]),
  [2350, 2216, 2082],
)
assert.equal(tapeFat({ ...testP, waist: 89, neck: 38 }), 19.1)
assert.equal(tapeFat({ ...testP, waist: 35, neck: 38 }), null)
assert.equal(
  estimate({ ...testP, tape: 1, waist: 89, neck: 38 })[0],
  estimate({ ...testP, fatPct: 19.1 })[0],
)
assert.deepEqual(training(testP), { minutes: 270, sets: 90, perSession: 15 })
assert.deepEqual(training({ ...testP, setsMode: 1, exercises: 5, perExercise: 3 }), training(testP))
assert.equal(estimate({ ...testP, fatPct: 20, minutes: 60, sets: 24 })[0], 2216)
const track = { weights: {} }
assert.equal(weighTrend(track, d).change, null)
for (let i = 0; i < 14; i++) track.weights[plus(d, -i)] = i >= 7 ? 78 : 77.5
assert.deepEqual(weighTrend(track, d), {
  now: { avg: 77.5, count: 7 },
  last: { avg: 78, count: 7 },
  change: -0.5,
})
s.profile = { ...testP, fatPct: 20, n: estimate({ ...testP, fatPct: 20 }), mode: 0 }
const content = comp.exports.default(s, d)
assert(
  content[5].includes('2,216 kcal') &&
    content[5].includes('12 weeks') &&
    content[5].includes('90 sets per week'),
)
assert(content[0].includes('Weight trend'))
console.log('Formulas, example results, duration, sets, trend and preview passed')
const { stepStats, buildRotation, writeRotation } = await import('../app/routine.js')
const { loadDiary, groceries } = await import('../app/model.js')
const { forServing, combineExtra, nutrients, extraSeed } = await import('../app/nutrients.js')
const trial = structuredClone(initial())
for (const f of trial.foods.filter((x) => !x.parts))
  assert.equal(extraSeed[f.id].length, nutrients.length)
const extra = (id) => forServing(trial, lookup(trial, id))
assert.equal(extra('chai').values[1], 2)
assert.deepEqual(extra('chai').gaps[1], ['Nestlé Eagle condensed milk'])
assert.equal(extra('chai').values[11], 47.4)
assert.equal(extra('latte').values[11], 31.42)
assert.equal(extra('salt').values[4], null)
assert.equal(extra('daal').gaps[4].length, 2)
const savedEgg = snapshot(trial, { id: 'egg', q: 3 })
const testOld = structuredClone(trial)
delete testOld.moreVersion
testOld.foods.forEach((f) => delete f.more)
testOld.logs[d] = { 0: [{ ...savedEgg, trace: undefined }] }
const restored = loadDiary(testOld)
assert.equal(restored.logs[d][0][0].trace.values[3], 215.76)
assert.equal(lookup(restored, 'egg').more[3], 215.76)
lookup(trial, 'egg').more[3] = 0
assert.equal(combineExtra(trial, [savedEgg]).values[3], 215.76 * 3)
assert.equal(combineExtra(trial, [{ ...savedEgg, q: 1 }]).values[3], 215.76)
trial.steps = { [days[0]]: 0, [days[1]]: 4000, [days[2]]: 8000 }
assert.deepEqual(stepStats(trial, days), { count: 3, avg: 4000, total: 12000 })
const cfg = {
  dishes: [[{ id: 'daal', q: 100 }], [{ id: 'chick', q: 150 }], [{ id: 'salmon', q: 110 }]],
  count: 3,
  mode: 0,
  slots: [1, 2],
  enabled: days.map(() => true),
}
const previewRows = buildRotation(trial, days, cfg)
assert.deepEqual(
  previewRows.map((v) => v.ix),
  [0, 0, 1, 1, 2, 2, 0, 0, 1, 1, 2, 2, 0, 0],
)
assert.deepEqual(
  buildRotation(trial, days, { ...cfg, mode: 1 }).map((v) => v.ix),
  [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1],
)
trial.plans[days[0]] = { 0: [{ id: 'egg', q: 1 }], 1: [{ id: 'wrap', q: 2 }] }
writeRotation(trial, days, cfg)
assert.equal(trial.plans[days[0]][1][0].id, 'wrap')
assert.equal(trial.plans[days[0]][2][0].id, 'daal')
assert.equal(trial.plans[days[0]][0][0].id, 'egg')
assert.equal(trial.plans[days[1]][2][0].id, 'chick')
assert.equal(groceries(trial, days).find((f) => f.id === 'chick').need, 600)
assert(Math.abs(groceries(trial, days).find((f) => f.id === 'mung').need - 50000 / 630) < 0.001)
assert.equal(dayTotal(trial, days[0])[0], 0)
assert.equal(
  buildRotation(trial, days, { ...cfg, enabled: days.map((_, i) => i < 5), slots: [1] }).length,
  5,
)
writeRotation(trial, days, { ...cfg, count: 1, replace: true })
assert.equal(trial.plans[days[6]][2][0].id, 'daal')
assert.equal(trial.plans[days[0]][1][0].id, 'daal')
assert.equal(groceries(trial, days, true).find((f) => f.id === 'mung').need, 300)
assert.equal(estimate({ ...testP, level: 3, fatPct: 26 })[0], 1915)
assert.deepEqual(
  estimate({ ...testP, level: 3, fatPct: 26, useFixed: true, fixedKcal: 2000 }),
  [2000, 152, 209, 62, 28, 2300],
)
const screens2 = comp.exports.default(trial, d)
assert(
  screens2[0].includes('Log steps') &&
    screens2[2].includes('Reuse rotation') &&
    screens2[1].includes('Caffeine'),
)
console.log(
  'Verified nutrients, legacy diary, partial data, step averages, rotations, ingredient totals and calorie override',
)
assert(screens.at(-4).includes('Week of'))
assert(screens.at(-3).includes('Add exercise'))
assert(screens.at(-2).includes('Import selected'))
