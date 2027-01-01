import { put, seal, unseal, validate } from './storage.js'
import * as google from './drive.js'

export function diarySession(initial, notify, drive = google) {
  let { record, key, state } = initial
  let tail = Promise.resolve(),
    pending = 0,
    problem = '',
    remote = false,
    closed = false,
    timer,
    localFailure = '',
    editing = false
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
    notify({ record, state, status, error: localFailure || problem })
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
      const before = record,
        files = await drive.listFiles()
      if (closed) return
      const action = drive.decide(before, files)
      if (action === 'missing')
        throw Error('Previous revision missing. Reconnect to the original Google account.')
      if (action === 'split')
        throw Error(
          'Different devices edited this profile. Local changes are safe. Export a backup, then use Restore Drive to open the other copy separately.',
        )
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
        if (action === 'push') await drive.sendRevision(before)
        if (before.base !== before.rev)
          await queue(async () => {
            record = await put({ ...record, base: before.rev }, record.stamp)
          })
      }
    } catch (e) {
      problem = e.message
      throw e
    } finally {
      remote = false
      broadcast()
      if (record.rev !== record.base && !problem) schedule()
    }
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
      editing = value
    },
    unsafe: () => !!pending || !!localFailure,
  }
}
