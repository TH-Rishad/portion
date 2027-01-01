// Only encrypted snapshots cross this boundary. Revisions are immutable so
// concurrent devices cannot silently overwrite one another.
const scope = 'https://www.googleapis.com/auth/drive.appdata'
const api = 'https://www.googleapis.com/drive/v3/files'
const upload = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id'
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
export async function authorize(clientId) {
  if (!clientId.endsWith('.apps.googleusercontent.com'))
    throw Error('Set the public Google web client ID first.')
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
    client.requestAccessToken({ prompt: 'select_account' })
  })
}
async function request(url, opts = {}) {
  if (!connected()) throw Error('Connect Google Drive to resume sync.')
  const res = await fetch(url, {
    ...opts,
    signal: AbortSignal.timeout(25000),
    headers: { ...opts.headers, Authorization: 'Bearer ' + token },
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
  if (tips.length > 1) return 'split'
  if (!tips.length) return r.base ? 'missing' : 'push'
  const tip = tips[0].appProperties.rev
  if (tip === r.rev) return 'equal'
  if (tip === r.base) return 'push'
  if (r.rev === r.base && group.some((f) => f.appProperties.rev === r.base)) return 'pull'
  return 'split'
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
