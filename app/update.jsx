import { useState, useEffect } from 'react'
import { RefreshCw } from 'lucide-react'
import { connected } from './drive'

// A new service worker takes over as soon as it has downloaded a release, while
// this page keeps running the code it loaded. Reload by itself only on a screen
// nobody has used yet. Otherwise wait for the person to choose.
let ready = false,
  touched = false
const listeners = new Set()
const canReload = () => !touched && !connected()
function arrived() {
  ready = true
  for (const fn of listeners) fn()
}
export function watchUpdates() {
  const sw = navigator.serviceWorker
  if (!sw) return
  for (const type of ['pointerdown', 'keydown', 'input'])
    addEventListener(type, () => (touched = true), { capture: true, passive: true })
  // The first install also takes control, but that is not an update.
  let controlled = !!sw.controller
  sw.addEventListener('controllerchange', () => {
    if (!controlled) {
      controlled = true
      return
    }
    if (canReload()) location.reload()
    else arrived()
  })
  sw.register('./sw.js')
    .then((registration) => {
      // A Home Screen app can stay in memory for days without loading a page.
      const check = () => {
        if (!document.hidden && navigator.onLine) registration.update().catch(() => {})
      }
      // Browsers can put off their own check after a page load.
      check()
      document.addEventListener('visibilitychange', check)
      addEventListener('online', check)
      setInterval(check, 30 * 60000)
    })
    .catch(() => console.warn('Offline cache unavailable'))
}
// Call once the diary is saved and locked, when nothing on screen can be lost.
export function reloadIfReady() {
  if (ready) location.reload()
  return ready
}
export function UpdateNotice({ before }) {
  const [shown, show] = useState(ready),
    [problem, explain] = useState('')
  useEffect(() => {
    const fn = () => show(true)
    listeners.add(fn)
    return () => listeners.delete(fn)
  }, [])
  if (!shown) return null
  return (
    <div role="status" className="updateNotice row">
      <span>{problem || 'A new version of Portion is ready.' + (before ? ' You will need to unlock again.' : '')}</span>
      <button
        type="button"
        className="btn"
        onClick={async () => {
          try {
            await before?.()
            location.reload()
          } catch (e) {
            explain(e.message)
          }
        }}
      >
        <RefreshCw size={17} />
        Update
      </button>
    </div>
  )
}
