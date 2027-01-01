import { useState, useEffect } from 'react'
import { HardDrive, Cloud, LockKeyhole, UserRound, ArrowRight, Download, RefreshCw } from 'lucide-react'
import { allProfiles, makeProfile, unseal, unlockKey, validate, put } from './storage'
import { initial, loadDiary } from './model'
import * as google from './drive'
import Dish from './art'
import { Dialog, useApp } from './ui'
import { appleTouch, installed } from './device'
import { UpdateNotice } from './update'
export const client = () => window.PORTION_CLIENT_ID || localStorage.getItem('portion.webClient') || ''
function Config() {
  const [id, set] = useState(client())
  if (window.PORTION_CLIENT_ID) return null
  return (
    <details className="setup" open={!client()}>
      <summary>Configure Google Drive</summary>
      <p>The site needs a public Google OAuth web client ID. Add this exact origin in Google Cloud.</p>
      <code>{location.origin}</code>
      <p>For iPhone Home Screen use, also add this as an authorized redirect URI.</p>
      <code>{google.returnAddress()}</code>
      <label className="field">
        Public client ID
        <input
          value={id}
          placeholder="…apps.googleusercontent.com"
          onChange={(e) => set(e.target.value.trim())}
        />
      </label>
      <p>Never enter a client secret. Use the same Google Cloud project on each device.</p>
      <button
        className="btn"
        type="button"
        disabled={!/^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/.test(id)}
        onClick={(e) => {
          localStorage.setItem('portion.webClient', id)
          e.currentTarget.closest('details').open = false
        }}
      >
        Save client ID
      </button>
      <a href="./setup.html" target="_blank" rel="noreferrer">
        Setup guide
      </a>
    </details>
  )
}
// One tap to sign in again. On an iPhone Home Screen app the page leaves for
// Google, so the diary is saved and locked first.
function useConnect() {
  const { account, error, sync, lock } = useApp()
  return async () => {
    if (google.connected()) return sync(true)
    const pickAccount = !account.cloud || !!error
    if (google.redirects()) {
      if (!client()) throw Error('Set the public Google web client ID first.')
      if (!navigator.onLine) throw Error('You are offline. Connect to the internet and try again.')
      await lock()
      google.leaveForGoogle(
        client(),
        { mode: 'open', id: account.id, enable: !account.cloud },
        pickAccount,
      )
      return
    }
    await google.authorize(client(), pickAccount)
    await sync(true)
  }
}
export function Reconnect() {
  const connect = useConnect()
  const { open } = useApp()
  const [busy, set] = useState(false),
    [msg, display] = useState('')
  useEffect(() => {
    if (client() && !google.redirects()) google.prepareGoogle().catch(() => {})
  }, [])
  return (
    <div className="reconnect" role="status">
      <span>{msg || 'Changes stay on this device until you connect Google Drive.'}</span>
      <button
        className="btn"
        disabled={busy}
        onClick={async () => {
          if (!client()) return open({ type: 'account' })
          set(true)
          display('')
          try {
            await connect()
          } catch (e) {
            display(e.message)
          }
          set(false)
        }}
      >
        <RefreshCw size={16} /> Connect Drive
      </button>
    </div>
  )
}
// What this page was doing if it has just come back from Google sign-in.
let arrival = google.returnFromGoogle()
export function Profiles({ enter: open }) {
  const [returned] = useState(arrival)
  const enter = (user) => {
    arrival = null
    open(user)
  }
  const [profiles, list] = useState([]),
    [mode, choose] = useState(''),
    [id, select] = useState(''),
    [name, label] = useState(''),
    [pass, password] = useState(''),
    [confirm, repeat] = useState('')
  const [cloud, storage] = useState(returned?.mode === 'create'),
    [file, pick] = useState(),
    [error, warn] = useState(returned?.error || ''),
    [busy, wait] = useState(false),
    [files, show] = useState(null),
    [which, setWhich] = useState('')
  const found = profiles.find((p) => p.id === id)
  const restore = mode === 'drive',
    create = mode === 'create'
  useEffect(() => {
    allProfiles()
      .then((rows) => {
        list(rows)
        select((rows.find((r) => r.id === returned?.id) || rows[0])?.id || '')
        const mode = returned?.mode === 'open' && !rows.length ? '' : returned?.mode
        choose(mode || (rows.length ? 'open' : 'create'))
        if (mode === 'drive' && google.connected()) return run(look)
      })
      .catch((e) => warn(e.message))
  }, [])
  useEffect(() => {
    if ((cloud || restore || found?.cloud) && client() && !google.redirects())
      google.prepareGoogle().catch(() => {})
  }, [cloud, restore, found])
  async function run(fn) {
    wait(true)
    warn('')
    try {
      await fn()
    } catch (e) {
      warn(e.message)
    } finally {
      wait(false)
    }
  }
  function change(m) {
    choose(m)
    warn('')
    password('')
    repeat('')
    show(null)
    google.disconnect()
  }
  const leave = (intent, pickAccount) =>
    run(async () => google.leaveForGoogle(client(), intent, pickAccount))
  const mustLeave = google.redirects() && !google.connected()
  async function browse() {
    if (google.redirects()) return google.leaveForGoogle(client(), { mode: 'drive' }, true)
    await google.authorize(client())
    await look()
  }
  async function look() {
    const options = google.heads(await google.listFiles())
    show(options)
    setWhich(options[0]?.id || '')
  }
  async function start() {
    if (!crypto.subtle) throw Error('Use HTTPS or localhost to open this app.')
    if (create) {
      if (pass !== confirm) throw Error('The two passphrases differ.')
      if (cloud && !google.connected()) await google.authorize(client())
      const state = file ? loadDiary(validate(JSON.parse(await file.text()))) : initial()
      const session = await makeProfile(name.trim(), pass, cloud, state)
      await put(session.record)
      enter({ ...session, fresh: !state.profile })
      return
    }
    let record = restore ? await google.fetchRevision(files.find((f) => f.id === which)) : found
    if (!record) throw Error('Select a profile.')
    const key = await unlockKey(pass, record.salt),
      state = validate(await unseal(key, record))
    if (restore) {
      if (profiles.some((p) => p.id === record.id)) {
        const fork = await makeProfile(name.trim(), pass, false, state)
        await put(fork.record)
        google.disconnect()
        enter(fork)
        return
      }
      record.name = name.trim()
      await put(record)
    }
    enter({ key, record, state, enable: returned?.enable && returned.id === record.id })
  }
  const ready =
    mode &&
    pass.length >= (create ? 10 : 1) &&
    (mode === 'open' ? !!found : !!name.trim()) &&
    (!restore || which) &&
    !(create && cloud && mustLeave)
  return (
    <main className="welcome">
      <div className="intro">
        <div className="brand">
          <img src="./favicon.svg" alt="" />
          Portion
        </div>
        <div className="foodArt">
          {[0, 1, 2].map((i) => (
            <Dish key={i} i={i} />
          ))}
        </div>
        <h1>
          Your meals,
          <br />
          your diary.
        </h1>
        <p>Build your recipes, plan the week and see how each meal adds up.</p>
        <div className="lockNote">
          <LockKeyhole />
          Encrypted on your device
        </div>
      </div>
      <form
        className="card access"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready && !busy) run(start)
        }}
      >
        <UpdateNotice />
        <div className="tabs">
          {[
            ['open', 'Unlock'],
            ['create', 'New profile'],
            ['drive', 'Restore Drive'],
          ]
            .filter(([m]) => m !== 'open' || profiles.length)
            .map(([m, t]) => (
              <button
                disabled={busy}
                key={m}
                type="button"
                className={mode === m ? 'on' : ''}
                onClick={() => change(m)}
              >
                {t}
              </button>
            ))}
        </div>
        <h2>{create ? 'Create your profile' : restore ? 'From Google Drive' : 'Welcome back'}</h2>
        {mode === 'open' && (
          <label className="field">
            Profile
            <select value={id} onChange={(e) => select(e.target.value)}>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.cloud ? 'Drive' : 'Device'} · {p.id.slice(0, 6)}
                </option>
              ))}
            </select>
          </label>
        )}
        {create && (
          <div className="storage">
            {[
              [false, HardDrive, 'This device'],
              [true, Cloud, 'Device + Drive'],
            ].map(([v, I, t]) => (
              <button type="button" key={t} aria-pressed={cloud === v} onClick={() => storage(v)}>
                <I />
                {t}
              </button>
            ))}
          </div>
        )}
        {create && (
          <small>
            {cloud
              ? 'Keep an encrypted local copy and sync encrypted revisions to the Google account you select.'
              : 'This browser stores your diary. Clearing site data removes it. Export regularly or enable Drive later.'}
          </small>
        )}
        {create && !profiles.length && appleTouch() && (
          <p className="homeHint">
            {installed()
              ? 'This app keeps its own diary, separate from Safari. To bring one over, export it in Safari under My targets, then import it below.'
              : 'Using an iPhone or iPad? In Safari, tap Share, then Add to Home Screen, and create your profile in the app that appears. Safari and the Home Screen app do not share a diary.'}
          </p>
        )}
        {(restore || (create && cloud)) && <Config />}
        {create && cloud && mustLeave && (
          <button
            disabled={busy}
            className="btn"
            type="button"
            onClick={() => leave({ mode: 'create' }, true)}
          >
            <Cloud /> Connect Google Drive first
          </button>
        )}
        {mode === 'open' && found?.cloud && google.redirects() && (
          <button
            disabled={busy || google.connected()}
            className="btn"
            type="button"
            onClick={() => leave({ mode: 'open', id: found.id })}
          >
            <Cloud />{' '}
            {google.connected() ? 'Google Drive connected' : 'Connect Google Drive, then unlock'}
          </button>
        )}
        {restore && (
          <>
            <button disabled={busy} className="btn" type="button" onClick={() => run(browse)}>
              <Cloud /> Choose Google account
            </button>
            {files?.length > 0 ? (
              <>
                <label className="field">
                  Profile code and last update
                  <select value={which} onChange={(e) => setWhich(e.target.value)}>
                    {files.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.appProperties.profile.slice(0, 6)} ·{' '}
                        {new Date(f.createdTime).toLocaleString()}
                      </option>
                    ))}
                  </select>
                </label>
                <small>If the profile is already here, this opens a separate local copy.</small>
              </>
            ) : (
              files && <p>No Portion snapshots in this Drive.</p>
            )}
          </>
        )}
        {mode !== 'open' && (
          <label className="field">
            Display name on this device
            <input
              required
              maxLength={38}
              placeholder="Your name or nickname"
              value={name}
              onChange={(e) => label(e.target.value)}
            />
          </label>
        )}
        <label className="field">
          Profile passphrase
          <input
            type="password"
            required
            minLength={create ? 10 : 1}
            placeholder={create ? 'At least 10 characters' : 'Enter your passphrase'}
            autoComplete={create ? 'new-password' : 'current-password'}
            value={pass}
            onChange={(e) => password(e.target.value)}
          />
        </label>
        {create && (
          <>
            <label className="field">
              Repeat passphrase
              <input
                required
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => repeat(e.target.value)}
              />
            </label>
            <small>
              Keep this passphrase safe. It cannot be reset. Profile names are visible on this device.
            </small>
            <details>
              <summary>Import an existing Portion diary</summary>
              <label className="field">
                JSON backup
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => pick(e.target.files?.[0])}
                />
              </label>
              <small>Choose a trusted export from My targets. It will become a new profile.</small>
            </details>
          </>
        )}
        {error && (
          <p role="alert" className="warn">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy || !ready}>
          {busy ? 'Working…' : create ? 'Create and open' : restore ? 'Restore diary' : 'Unlock diary'}
          <ArrowRight size={18} />
        </button>
        {!installed() && (
          <a className="help" href="./install.html">
            Install on iPhone or Android
          </a>
        )}
        <a className="help" target="_blank" href="./setup.html" rel="noreferrer">
          Storage, privacy and setup
        </a>
      </form>
    </main>
  )
}
export function Account() {
  const { open, account, status, backup, lock, disableCloud, error } = useApp()
  const connect = useConnect()
  const [busy, set] = useState(false),
    [msg, display] = useState('')
  const run = async (fn) => {
    set(true)
    display('')
    try {
      await fn()
    } catch (e) {
      display(e.message)
    } finally {
      set(false)
    }
  }
  useEffect(() => {
    if (client() && !google.redirects()) google.prepareGoogle().catch(() => {})
  }, [])
  return (
    <Dialog title="Profile & storage">
      <div className="row">
        <h3>
          <UserRound size={18} /> {account.name}
        </h3>
        <small>Code · {account.id.slice(0, 6)}</small>
      </div>
      <div className="goalbox">
        <strong>{account.cloud ? 'Device + Google Drive' : 'This device'}</strong>
        <span>{status}</span>
        <small>
          Local changes are saved in this browser. Connect Drive after unlocking to sync while the diary
          is open. Choose the same Google account on each device.
        </small>
      </div>
      {(msg || error) && <p className="warn">{msg || error}</p>}
      <Config />
      <button disabled={busy} className="primary" onClick={() => run(connect)}>
        <RefreshCw size={17} />
        {google.connected() ? 'Sync now' : account.cloud ? 'Reconnect and sync' : 'Enable Google Drive'}
      </button>
      {account.cloud && (
        <button disabled={busy} className="btn" onClick={() => run(disableCloud)}>
          Use this device only
        </button>
      )}
      <small>
        Disconnecting leaves past encrypted snapshots in Drive. The profile code identifies them on other
        devices.
      </small>
      <button className="btn" onClick={() => open({ type: 'import' })}>
        Import a day
      </button>
      <button className="btn" onClick={backup}>
        <Download size={17} />
        Export unencrypted JSON
      </button>
      <button disabled={busy} className="btn" onClick={() => run(lock)}>
        <LockKeyhole size={17} />
        Lock and switch profiles
      </button>
      <a href="./install.html" target="_blank" rel="noreferrer">
        Install on iPhone or Android
      </a>
      <a href="./setup.html" target="_blank" rel="noreferrer">
        Storage, privacy and setup
      </a>
    </Dialog>
  )
}
