import { put as save, seal, unseal, validate } from './storage.js'
import * as google from './drive.js'
import { mergeDiaries } from './merge.js'

const stuck =
  'Another device changed this profile and the two copies could not be combined. Local changes are safe. Export a backup, then use Restore Drive to open the other copy separately.'
export function diarySession(initial, notify, drive = google, put = save) {
  let { record, key, state } = initial
  let tail = Promise.resolve(),
    pending = 0,
    problem = '',
    remote = false,
    closed = false,
    timer,
    localFailure = '',
    editing = false,
    combined = 0
  function broadcast() {
    if (closed) return
    const status = pending
      ? 'Saving locally…'
      : localFailure
        ? 'Changes unsaved'
        : remote
          ? 'Syncing…'
          : !record.cloud
            ? 'Saved on device'
            : problem
              ? 'Drive paused'
              : !drive.connected()
                ? 'Drive disconnected'
                : record.rev === record.base
                  ? 'Synced with Drive'
                  : 'Sync pending'
    notify({ record, state, status, error: localFailure || problem, combined })
  }
  const queue = (fn) => {
    const next = tail.then(fn)
    tail = next.catch(() => {})
    return next
  }
  function schedule() {
    clearTimeout(timer)
    if (record.cloud && drive.connected() && !closed)
      timer = setTimeout(() => sync().catch(() => {}), 1400)
  }
  function change(update) {
    const draft = structuredClone(state)
    update(draft)
    state = draft
    pending++
    broadcast()
    return queue(async () => {
      try {
        const next = await seal(key, record, draft)
        record = await put(next, record.stamp)
        localFailure = ''
        schedule()
      } catch (e) {
        localFailure = e.message
      } finally {
        pending--
        broadcast()
      }
    })
  }
  async function sync(enable = false) {
    if (remote || closed || (!record.cloud && !enable)) return
    if (!drive.connected()) {
      broadcast()
      return
    }
    remote = true
    problem = ''
    broadcast()
    try {
      await tail
      if (localFailure) throw Error(localFailure)
      if (enable && !record.cloud)
        await queue(async () => {
          record = await put({ ...record, cloud: true }, record.stamp)
        })
      for (let round = 0; round < 8; round++) if (!(await exchange())) break
    } catch (e) {
      problem = e.message
      throw e
    } finally {
      remote = false
      broadcast()
      if (record.rev !== record.base && !problem && !editing) schedule()
    }
  }
  // One pass against Drive. Returns true when another pass is needed.
  async function exchange() {
    const files = await drive.listFiles()
    if (closed) return
    // An upload can arrive although its reply was lost, for example when the
    // phone is locked. Count it as sent, or its entries would be added twice.
    const arrived = (record.sent || []).findLast((rev) =>
      files.some((f) => f.appProperties.profile === record.id && f.appProperties.rev === rev),
    )
    if (arrived)
      await queue(async () => {
        record = await put({ ...record, base: arrived, merge: null, sent: [] }, record.stamp)
      })
    const before = record
    const action = drive.decide(before, files)
    if (action === 'missing')
      throw Error('Previous revision missing. Reconnect to the original Google account.')
    if (action === 'split') return combine(before, files)
    if (action === 'pull') {
      if (editing || pending) return
      const file = drive.heads(files.filter((f) => f.appProperties.profile === before.id))[0]
      const downloaded = await drive.fetchRevision(file)
      const decoded = validate(await unseal(key, downloaded))
      await queue(async () => {
        if (record.rev !== before.rev || pending || editing || closed) return
        record = await put({ ...downloaded, name: record.name }, record.stamp)
        state = decoded
      })
    } else {
      if (action === 'push') {
        await queue(async () => {
          const sent = [...(record.sent || []).filter((x) => x !== before.rev), before.rev]
          record = await put({ ...record, sent: sent.slice(-50) }, record.stamp)
        })
        await drive.sendRevision(before)
      }
      if (action === 'push' || before.base !== before.rev)
        await queue(async () => {
          record = await put({ ...record, base: before.rev, merge: null, sent: [] }, record.stamp)
        })
      return !!before.merge
    }
  }
  // Both devices changed the diary. Join the two copies and upload the result.
  async function combine(before, files) {
    if (editing || pending) return
    const found = drive.fork(before, files)
    if (!found) throw Error(stuck)
    const other = await drive.fetchRevision(found.tip)
    const theirs = validate(await unseal(key, other))
    const shared = await ancestor(found.shared, found.group)
    if (record.rev !== before.rev) return true
    let joined
    try {
      joined = validate(mergeDiaries(shared, state, theirs, before.time >= other.time))
    } catch {
      throw Error(stuck)
    }
    return queue(async () => {
      if (record.rev !== before.rev || pending || editing || closed) return
      const tip = found.tip.appProperties.rev
      const forward = found.shared[0].appProperties.rev === record.base
      const next = await seal(key, { ...record, base: forward ? tip : record.base }, joined)
      next.merge = forward ? null : tip
      record = await put(next, record.stamp)
      state = joined
      combined++
      return true
    })
  }
  async function ancestor([first, second], group) {
    const open = async (file) => validate(await unseal(key, await drive.fetchRevision(file)))
    const a = await open(first)
    if (!second) return a
    const older = drive.sharedBy(first.appProperties.rev, second.appProperties.rev, group)
    if (!older.length) throw Error(stuck)
    return mergeDiaries(await ancestor(older, group), a, await open(second), true)
  }
  async function stop() {
    await tail
    if (remote) throw Error('Wait for sync to finish.')
    if (localFailure) throw Error('Export unsaved changes before reloading.')
    clearTimeout(timer)
    closed = true
    drive.disconnect()
  }
  async function detach() {
    if (remote) throw Error('Wait for sync to finish.')
    await queue(async () => {
      record = await put({ ...record, cloud: false }, record.stamp)
    })
    problem = ''
    drive.disconnect()
    broadcast()
  }
  return {
    change,
    sync,
    stop,
    detach,
    broadcast,
    setEditing: (value) => {
      if (editing && !value) schedule()
      editing = value
    },
    unsafe: () => !!pending || !!localFailure,
  }
}
