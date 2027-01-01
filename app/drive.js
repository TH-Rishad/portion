// Only encrypted snapshots cross this boundary. Revisions are immutable so
// concurrent devices cannot silently overwrite one another.
const scope = 'https://www.googleapis.com/auth/drive.appdata'
const api = 'https://www.googleapis.com/drive/v3/files'
const upload = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id'
const pendingKey = 'portion.signin'
let script,
  token = '',
  expiry = 0
export const connected = () => Boolean(token) && Date.now() < expiry
export function disconnect() {
  token = ''
  expiry = 0
}
export function prepareGoogle() {
  if (!script)
    script = new Promise((resolve, reject) => {
      const el = document.createElement('script')
      el.src = 'https://accounts.google.com/gsi/client'
      el.onload = resolve
      el.onerror = () => {
        script = null
        reject(Error('Google sign-in could not load. Check your connection.'))
      }
      document.head.append(el)
    })
  return script
}
// An app opened from the iPhone Home Screen cannot get an answer back from a
// Google popup, so there the whole page goes to Google and returns.
export const redirects = () => navigator.standalone === true
export const returnAddress = () => new URL('./', location.href.split(/[?#]/)[0]).href
const checkClient = (clientId) => {
  if (!clientId.endsWith('.apps.googleusercontent.com'))
    throw Error('Set the public Google web client ID first.')
}
export function leaveForGoogle(clientId, intent, choose = false) {
  checkClient(clientId)
  if (!navigator.onLine) throw Error('You are offline. Connect to the internet and try again.')
  const state = crypto.randomUUID()
  localStorage.setItem(pendingKey, JSON.stringify({ ...intent, state, time: Date.now() }))
  const qs = new URLSearchParams({
    client_id: clientId,
    redirect_uri: returnAddress(),
    response_type: 'token',
    scope,
    state,
    include_granted_scopes: 'false',
  })
  if (choose) qs.set('prompt', 'select_account')
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + qs)
}
// Runs before the app draws. Takes the token out of the address at once and
// accepts it only if this app asked for it in the last ten minutes.
export function returnFromGoogle() {
  if (typeof location === 'undefined') return null
  const answer = new URLSearchParams(location.hash.slice(1))
  if (!answer.has('state') || !(answer.has('access_token') || answer.has('error'))) return null
  history.replaceState(null, '', location.pathname)
  let intent = null
  try {
    intent = JSON.parse(localStorage.getItem(pendingKey))
  } catch {}
  localStorage.removeItem(pendingKey)
  if (!intent || intent.state !== answer.get('state') || Date.now() - intent.time > 600000)
    return { error: 'Google sign-in could not be confirmed. Try connecting again.' }
  const { mode, id, enable } = intent
  const granted = (answer.get('scope') || '').split(' ').includes(scope)
  if (!answer.get('access_token') || !granted)
    return { mode, id, error: 'Drive permission was not granted.' }
  token = answer.get('access_token')
  expiry = Date.now() + 1000 * ((Number(answer.get('expires_in')) || 3600) - 60)
  return { mode, id, enable }
}
export async function authorize(clientId, choose = true) {
  checkClient(clientId)
  await prepareGoogle()
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope,
      include_granted_scopes: false,
      callback: (r) => {
        if (!r.access_token || r.error) return reject(Error('Drive permission was not granted.'))
        token = r.access_token
        expiry = Date.now() + 1000 * (Number(r.expires_in) - 60)
        resolve()
      },
      error_callback: () => reject(Error('Sign-in closed. Allow pop-ups and try again.')),
    })
    client.requestAccessToken({ prompt: choose ? 'select_account' : '' })
  })
}
async function request(url, opts = {}) {
  if (!connected()) throw Error('Connect Google Drive to resume sync.')
  const res = await fetch(url, {
    ...opts,
    signal: AbortSignal.timeout(25000),
    headers: { ...opts.headers, Authorization: 'Bearer ' + token },
  }).catch(() => {
    throw Error('Google Drive could not be reached. Your changes are saved on this device.')
  })
  if (res.status === 401) {
    disconnect()
    throw Error('Google session expired. Reconnect to sync.')
  }
  if (!res.ok)
    throw Error('Drive request failed (' + res.status + '). Check Drive API access and connectivity.')
  return res.json()
}
export async function listFiles() {
  const rows = []
  let cursor = ''
  do {
    const qs = new URLSearchParams({
      spaces: 'appDataFolder',
      q: "trashed = false and appProperties has { key='portion' and value='v1' }",
      fields: 'nextPageToken,files(id,createdTime,appProperties)',
      pageSize: 1000,
    })
    if (cursor) qs.set('pageToken', cursor)
    const result = await request(api + '?' + qs)
    rows.push(...result.files)
    cursor = result.nextPageToken
  } while (cursor)
  return rows
}
export function heads(rows) {
  const parents = new Set(rows.flatMap((f) => [f.appProperties.parent, f.appProperties.merge]))
  const latest = new Map()
  for (const f of rows) if (!parents.has(f.appProperties.rev)) latest.set(f.appProperties.rev, f)
  return [...latest.values()].sort((a, b) => b.createdTime.localeCompare(a.createdTime))
}
export function decide(r, files) {
  const group = files.filter((f) => f.appProperties.profile === r.id),
    tips = heads(group)
  // A combined copy is uploaded first. It closes the two branches it came from.
  const stored = (rev) => group.some((f) => f.appProperties.rev === rev)
  if (r.merge && stored(r.base) && !stored(r.rev)) return 'push'
  if (tips.length > 1) return 'split'
  if (!tips.length) return r.base ? 'missing' : 'push'
  const tip = tips[0].appProperties.rev
  if (tip === r.rev) return 'equal'
  if (tip === r.base) return 'push'
  if (r.rev === r.base && group.some((f) => f.appProperties.rev === r.base)) return 'pull'
  return 'split'
}
// The newest versions that two revisions both grew from. There can be more than
// one when two devices combined the same pair of copies at the same moment.
export function sharedBy(a, b, group) {
  const byRev = new Map(group.map((f) => [f.appProperties.rev, f]))
  const history = (rev) => {
    const seen = new Set(),
      next = [rev]
    while (next.length) {
      const at = next.pop()
      if (seen.has(at) || !byRev.has(at)) continue
      seen.add(at)
      next.push(byRev.get(at).appProperties.parent, byRev.get(at).appProperties.merge)
    }
    return seen
  }
  const mine = history(a)
  const both = [...history(b)].filter((rev) => mine.has(rev))
  const older = new Set(both.flatMap((rev) => [...history(rev)].filter((x) => x !== rev)))
  return both.filter((rev) => !older.has(rev)).map((rev) => byRev.get(rev))
}
// The other device's copy, where this one last met Drive, and what they share.
export function fork(r, files) {
  const group = files.filter((f) => f.appProperties.profile === r.id)
  for (const tip of heads(group)) {
    const shared = sharedBy(r.base, tip.appProperties.rev, group)
    if (!shared.length) return null
    if (shared[0].appProperties.rev !== tip.appProperties.rev) return { tip, shared, group }
  }
  return null
}
export async function fetchRevision(file) {
  const raw = await request(api + '/' + encodeURIComponent(file.id) + '?alt=media')
  if (raw.id !== file.appProperties.profile || raw.rev !== file.appProperties.rev)
    throw Error('Invalid Drive snapshot.')
  return { ...raw, base: raw.rev, cloud: true }
}
export async function sendRevision(r) {
  const { id, rev, salt, iv, data, time, format } = r
  const meta = {
    name: 'portion-' + rev + '.json',
    parents: ['appDataFolder'],
    appProperties: { portion: 'v1', profile: id, rev, parent: r.base || '-' },
  }
  if (r.merge) meta.appProperties.merge = r.merge
  const boundary = 'portion_' + crypto.randomUUID()
  const body =
    [JSON.stringify(meta), JSON.stringify({ id, rev, salt, iv, data, time, format })]
      .map(
        (x) =>
          '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + x + '\r\n',
      )
      .join('') +
    '--' +
    boundary +
    '--\r\n'
  if (body.length > 4900000)
    throw Error('This diary exceeds the snapshot size limit. Export a local backup.')
  return request(upload, {
    method: 'POST',
    body,
    headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
  })
}
