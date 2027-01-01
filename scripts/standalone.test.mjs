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
