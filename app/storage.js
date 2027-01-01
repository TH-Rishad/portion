// Local keys are derived in memory. No passphrase, plaintext diary or OAuth
// access token is written to the profile database.
import { validateTraining } from './training.js'
import { validateBody } from './body.js'
const codec = new TextEncoder()
const b64 = (bytes) => {
  let out = ''
  for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(out)
}
const bytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
const nonce = (n) => crypto.getRandomValues(new Uint8Array(n))
export async function unlockKey(pass, salt) {
  const input = await crypto.subtle.importKey('raw', codec.encode(pass), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: bytes(salt), iterations: 600000, hash: 'SHA-256' },
    input,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
function params(r) {
  return {
    name: 'AES-GCM',
    iv: bytes(r.iv),
    additionalData: codec.encode([r.id, r.rev, r.salt, r.format].join('|')),
  }
}
export async function seal(key, record, state) {
  const r = { ...record, rev: crypto.randomUUID(), time: Date.now(), iv: b64(nonce(12)), format: 1 }
  const body = codec.encode(JSON.stringify(state))
  const packed = await new Response(
    new Blob([body]).stream().pipeThrough(new CompressionStream('gzip')),
  ).arrayBuffer()
  r.data = b64(new Uint8Array(await crypto.subtle.encrypt(params(r), key, packed)))
  return r
}
export async function unseal(key, r) {
  if (r.format !== 1) throw Error('Unsupported backup format.')
  try {
    const packed = await crypto.subtle.decrypt(params(r), key, bytes(r.data))
    const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
    return await new Response(stream).json()
  } catch {
    throw Error('Cannot unlock this profile. Check your passphrase and backup.')
  }
}
export async function makeProfile(name, pass, cloud, state) {
  const salt = b64(nonce(16)),
    key = await unlockKey(pass, salt)
  const record = await seal(key, { name, id: crypto.randomUUID(), salt, cloud, base: null }, state)
  return { key, record, state }
}
let connection
function database() {
  if (!connection)
    connection = new Promise((resolve, reject) => {
      const req = indexedDB.open('portion-private-v1', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('profiles', { keyPath: 'id' })
      req.onerror = () => reject(Error('Local storage unavailable. Allow site storage and retry.'))
      req.onsuccess = () => resolve(req.result)
    })
  return connection
}
export async function allProfiles() {
  const db = await database()
  return new Promise((resolve, reject) => {
    const req = db.transaction('profiles').objectStore('profiles').getAll()
    req.onsuccess = () => resolve(req.result.sort((a, b) => b.time - a.time))
    req.onerror = () => reject(req.error)
  })
}
export async function put(record, prior = null, remove = false) {
  const db = await database()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('profiles', 'readwrite'),
      store = tx.objectStore('profiles')
    const get = store.get(record.id)
    let stale = false
    get.onsuccess = () => {
      if ((get.result?.stamp ?? null) !== prior) {
        stale = true
        tx.abort()
        return
      }
      record.stamp = crypto.randomUUID()
      if (remove) store.delete(record.id)
      else store.put(record)
    }
    tx.oncomplete = () => resolve(record)
    tx.onabort = () =>
      reject(
        Error(
          stale
            ? 'This profile changed in another tab. Export your copy and reopen it.'
            : 'Save failed. Check free storage and export a copy.',
        ),
      )
  })
}
export function validate(s) {
  if (
    !s ||
    !Array.isArray(s.foods) ||
    !Array.isArray(s.combos) ||
    !['logs', 'plans', 'inventory', 'targets'].every(
      (k) => s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]),
    )
  )
    throw Error('Choose a Portion diary JSON export.')
  validateTraining(s.workouts)
  validateBody(s)
  const ids = new Map(s.foods.map((f) => [f.id, f]))
  const vector = (n) =>
    Array.isArray(n) && n.length === 6 && n.every((v) => Number.isFinite(v) && v >= 0)
  const amount = (x) => Number.isFinite(x) && x > 0
  const parts = (items, base = false) =>
    Array.isArray(items) &&
    items.every((p) => ids.has(p.id) && amount(p.q) && (!base || !ids.get(p.id).parts))
  if (
    ids.size !== s.foods.length ||
    !s.foods.every(
      (f) =>
        typeof f.id === 'string' &&
        !Object.hasOwn(Object.prototype, f.id) &&
        typeof f.name === 'string' &&
        typeof f.unit === 'string' &&
        amount(f.qty) &&
        (f.parts ? amount(f.yield) && parts(f.parts, true) : vector(f.n)),
    ) ||
    !s.combos.every((c) => parts(c.parts))
  )
    throw Error('Check the foods and recipes in the export.')
  for (const map of [s.logs, s.plans])
    for (const [d, day] of Object.entries(map)) {
      if (
        !/^\d{4}-\d\d-\d\d$/.test(d) ||
        !Object.values(day).every(
          (list) => parts(list) && (map !== s.logs || list.every((p) => vector(p.n))),
        )
      )
        throw Error('Invalid diary entry in backup.')
    }
  if (!Object.values(s.targets).every((t) => vector(t.n) && t.n.every(amount)))
    throw Error('Invalid targets in backup.')
  return s
}
