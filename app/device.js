// Differences between a browser tab and the app opened from a Home Screen icon.
export const installed = () =>
  navigator.standalone === true || matchMedia('(display-mode: standalone)').matches
// iPadOS reports itself as a Mac, so check for touch as well.
export const appleTouch = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export function keepStorage() {
  navigator.storage?.persist?.().catch(() => {})
}
// A file download inside an iOS Home Screen app opens a preview with no way
// back, so hand the file to the share sheet there instead.
export async function saveFile(name, content, type) {
  if (installed() && appleTouch()) {
    const file = new File([content], name, { type })
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return
      } catch (e) {
        if (e.name === 'AbortError') return
      }
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
