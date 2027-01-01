import test from 'node:test'
import assert from 'node:assert/strict'
import 'fake-indexeddb/auto'
import { allProfiles, makeProfile, seal, unseal, unlockKey, put, validate } from '../app/storage.js'
import { initial, snapshot } from '../app/model.js'
import { diarySession } from '../app/session.js'
import { monthRows } from '../app/summary.js'
import { decide, heads } from '../app/drive.js'
const make = () => makeProfile('Example', crypto.randomUUID(), false, structuredClone(initial()))
const file = (r, parent = r.base) => ({
  id: r.rev,
  appProperties: { profile: r.id, rev: r.rev, parent: parent || '-' },
  createdTime: new Date().toISOString(),
})
test('local storage encrypts each profile, rejects a wrong key and stale write', async () => {
  const a = await make(),
    b = await make()
  await put(a.record)
  await put(b.record)
  const rows = await allProfiles()
  assert.equal(rows.length, 2)
  assert(!JSON.stringify(rows).includes('Whole egg'))
  assert.deepEqual(await unseal(a.key, a.record), a.state)
  const wrong = await unlockKey(crypto.randomUUID(), a.record.salt)
  await assert.rejects(unseal(wrong, a.record), /unlock/)
  const next = await seal(a.key, a.record, a.state)
  await put(next, a.record.stamp)
  await assert.rejects(put({ ...next }, a.record.stamp), /another tab/)
  await assert.rejects(unseal(b.key, a.record))
})
test('cloud history never silently overwrites a fork or switches accounts', async () => {
  const { record: r } = await make()
  assert.equal(decide(r, []), 'push')
  const base = file(r),
    local = { ...r, base: r.rev }
  assert.equal(decide(local, []), 'missing')
  assert.equal(decide(local, [base]), 'equal')
  const fork = file({ ...local, rev: 'device2' })
  assert.equal(decide(local, [base, fork]), 'pull')
  assert.equal(decide({ ...local, rev: 'local' }, [base, fork]), 'split')
  const other = file({ ...local, rev: 'device3' })
  assert.equal(heads([base, fork, other]).length, 2)
  assert.equal(decide(local, [base, fork, other]), 'split')
})
test('simulated Drive upload, remote edit, download, lock and local reopen', async () => {
  const profile = await make(),
    cloud = []
  const provider = {
    connected: () => true,
    disconnect: () => {},
    decide,
    heads,
    listFiles: async () => cloud.map((r) => file(r)),
    sendRevision: async (r) => cloud.push(structuredClone(r)),
    fetchRevision: async (f) => ({ ...cloud.find((r) => r.rev === f.id), base: f.id }),
  }
  await put(profile.record)
  let view
  const session = diarySession(profile, (x) => (view = x), provider)
  await session.sync(true)
  await Promise.all([
    session.change((d) => (d.steps = { day: 112 })),
    session.change((d) => (d.steps.day += 5)),
  ])
  await session.sync()
  assert.equal(cloud.length, 2)
  const state = await unseal(profile.key, cloud[1])
  assert.equal(state.steps.day, 117)
  state.steps.day = 198
  cloud.push(await seal(profile.key, view.record, state))
  await session.sync()
  assert.equal(view.state.steps.day, 198)
  assert.equal(view.status, 'Synced with Drive')
  await session.stop()
  const saved = (await allProfiles()).find((p) => p.id === profile.record.id)
  assert.equal((await unseal(profile.key, saved)).steps.day, 198)
})
test('month uses logged days and historical targets only, distinguishes zero steps', () => {
  const s = initial(),
    days = ['2026-02-01', '2026-02-02', '2026-02-03']
  s.logs[days[0]] = { 0: [snapshot(s, { id: 'egg', q: 1 })] }
  s.logs[days[2]] = { 1: [snapshot(s, { id: 'egg', q: 2 })] }
  s.steps = { [days[1]]: 0 }
  s.targets[days[2]] = { n: [2400, 150, 220, 70, 30, 2000] }
  const rows = monthRows(s, days)
  assert.deepEqual(rows.find((r) => r[0] === 'Calories').slice(2, 6), [248.82, 124.41, 4400, 2200])
  assert.equal(rows.find((r) => r[0] === days[1])[1], 0)
  assert.equal(rows.find((r) => r[0] === days[1])[3], '')
  assert.equal(rows.find((r) => r[0] === 'Added sugars')[2], 0)
  assert.equal(monthRows(initial(), days).find((r) => r[0] === 'Calories')[3], '')
  assert.throws(() => validate({ foods: [] }))
  assert.equal(validate(s), s)
})

import { trainingStats, saveTraining, validSession } from '../app/training.js'
import { previewDay, addDay, readDays } from '../app/day-import.js'
test('workouts round trip, edits, deletions and reports stay independent from food and steps', async () => {
  const s = structuredClone(initial()),
    day = '2032-01-08',
    other = '2032-01-09',
    days = [day, other]
  const lift = {
    type: 'Strength',
    id: 'a',
    minutes: 50,
    title: 'Upper',
    exercises: [
      {
        name: 'Pull up',
        sets: [
          { kg: 0, reps: 10 },
          { kg: 10, reps: 8 },
        ],
      },
    ],
    note: '',
  }
  const second = {
    ...lift,
    id: 'b',
    title: 'Lower',
    minutes: 25,
    exercises: [
      {
        name: 'Leg press',
        sets: [
          { kg: 80, reps: 12, rest: 90 },
          { kg: 90, reps: 8, rest: 135 },
          { kg: 100, reps: 6 },
        ],
      },
    ],
  }
  assert(!validSession({ ...lift, minutes: 0 }))
  assert(!validSession({ ...lift, exercises: [{ name: 'Squat', sets: [{ kg: -1, reps: 5 }] }] }))
  assert(!validSession({ ...lift, type: 'Cardio' }))
  assert.throws(() => validate({ ...s, workouts: { [day]: [second, second] } }))
  saveTraining(s, day, 'a', lift)
  saveTraining(s, day, 'a', { ...lift, minutes: 40 })
  saveTraining(s, other, 'b', second)
  const { key, record } = await makeProfile('Test', crypto.randomUUID(), false, s)
  const loaded = validate(await unseal(key, record))
  assert.deepEqual(trainingStats(loaded, days), {
    days: 2,
    sessions: 2,
    minutes: 65,
    sets: 5,
    reps: 44,
    volume: 2360,
    rest: 225,
    intervals: 2,
  })
  const rows = monthRows(loaded, days)
  assert.equal(rows.find((r) => r[0] === 'Workout days')[1], 2)
  assert.deepEqual(rows.find((r) => r[0] === other).slice(-7), [1, 25, 3, 26, 2280, 225, 2])
  assert.deepEqual(loaded.workouts[other][0].exercises, second.exercises)
  assert.deepEqual(rows.find((r) => r[0] === day).slice(-7), [1, 40, 2, 18, 80, '', 0])
  assert.equal(rows.find((r) => r[0] === 'Food days logged')[1], 0)
  assert.equal(rows.find((r) => r[0] === 'Steps recorded')[1], '')
  saveTraining(loaded, day, 'a', null)
  assert.equal(trainingStats(loaded, days).minutes, 25)
  assert.equal(loaded.workouts[day], undefined)
})
test('one-day import keeps breakfast, step conflicts, recipe dependencies and existing targets intact', () => {
  const s = structuredClone(initial()),
    incoming = structuredClone(initial()),
    d = '2032-01-11'
  s.logs[d] = { 0: [snapshot(s, { id: 'egg', q: 2 })] }
  s.steps = { [d]: 500 }
  s.targets[d] = { n: [2100, 145, 235, 65, 28, 2200] }
  const before = structuredClone(s)
  incoming.logs[d] = {
    1: [snapshot(incoming, { id: 'daal', q: 70 })],
    3: [snapshot(incoming, { id: 'chai', q: 1 })],
  }
  incoming.steps = { [d]: 3050 }
  incoming.foods.find((x) => x.id === 'daal').name = 'Other recipe'
  const { source, days } = readDays(incoming)
  assert.deepEqual(days, [d])
  addDay(s, source, d, [0], false)
  assert.equal(s.steps[d], 500)
  assert.equal(s.logs[d][3], undefined)
  assert.notEqual(s.logs[d][1][0].id, 'daal')
  assert.deepEqual(
    previewDay(s, source, d).map((r) => r.duplicate),
    [true, false],
  )
  addDay(s, source, d, [0, 1], true)
  assert.equal(s.logs[d][1].length, 1)
  assert.equal(s.logs[d][3].length, 1)
  assert.equal(s.steps[d], 3050)
  assert.deepEqual(s.logs[d][0], before.logs[d][0])
  assert.deepEqual(s.targets, before.targets)
  assert.deepEqual(s.logs[d][1][0].n, incoming.logs[d][1][0].n)
  assert.equal(s.foods.length, before.foods.length + 1)
  assert.throws(() => readDays({ ...incoming, steps: { [d]: -10 } }))
  validate(s)
})
import { exerciseHistory } from '../app/training.js'
test('strength history groups exercise spellings and same-day sessions up to the selected day', () => {
  const s = initial()
  const lift = {
    type: 'Strength',
    id: 'x',
    minutes: 20,
    title: 'Strength',
    note: '',
    exercises: [
      {
        name: 'Pull up',
        sets: [
          { kg: 0, reps: 12 },
          { kg: 8, reps: 4 },
        ],
      },
    ],
  }
  saveTraining(s, '2030-03-01', 'x', lift)
  saveTraining(s, '2030-03-01', 'y', {
    ...lift,
    id: 'y',
    exercises: [{ name: ' pull  UP ', sets: [{ kg: 8, reps: 6 }] }],
  })
  saveTraining(s, '2030-03-02', 'x', lift)
  assert.deepEqual(exerciseHistory(s, '2030-03-01')[0].days, [
    { date: '2030-03-01', sets: 3, reps: 22, volume: 80, kg: 8, topReps: 6 },
  ])
  assert.equal(exerciseHistory(s, '2030-03-03')[0].days.length, 2)
})
import { movements, resizeSets, restTime } from '../app/training.js'
test('thirteen resistance presets, different rest intervals and set count changes', () => {
  assert.equal(new Set(Object.values(movements).flat()).size, 13)
  const sets = [
    { reps: 12, kg: null, rest: 75 },
    { reps: 10, kg: 18, rest: 120 },
    { reps: 8, kg: 20, rest: null },
  ]
  const entry = (rows) => ({
    type: 'Strength',
    title: 'Push',
    minutes: 35,
    id: 'first',
    note: '',
    exercises: [{ name: movements.Chest[0], sets: rows }],
  })
  assert(validSession(entry(sets)))
  assert.deepEqual(
    sets.map((x) => restTime(x.rest)),
    ['1:15', '2:00', '—'],
  )
  assert.deepEqual(resizeSets(sets, 2), [sets[0], { ...sets[1], rest: null }])
  assert.equal(resizeSets(sets, 4)[3].reps, '')
  assert.equal(resizeSets(sets, 4)[3].kg, 20)
  assert(!validSession(entry([{ kg: 10, reps: 5, rest: 5 }])))
  assert(!validSession(entry([{ kg: 10, reps: 5, rest: -1 }, sets[2]])))
  assert.throws(() => resizeSets([], 0))
})
