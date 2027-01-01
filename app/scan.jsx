import { useState, useRef, useEffect } from 'react'
import { Camera, RotateCw } from 'lucide-react'
import { Dialog } from './ui'
import { readLabel } from './ocr'
const limit = 2400
async function load(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const k = Math.min(1, limit / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * k)
    canvas.height = Math.round(img.naturalHeight * k)
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas
  } finally {
    URL.revokeObjectURL(url)
  }
}
function turn(source) {
  const canvas = document.createElement('canvas')
  canvas.width = source.height
  canvas.height = source.width
  const g = canvas.getContext('2d')
  g.translate(canvas.width, 0)
  g.rotate(Math.PI / 2)
  g.drawImage(source, 0, 0)
  return canvas
}
function cut(source, [x1, y1, x2, y2]) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round((x2 - x1) * source.width))
  canvas.height = Math.max(1, Math.round((y2 - y1) * source.height))
  canvas.getContext('2d').drawImage(source, -x1 * source.width, -y1 * source.height)
  return canvas
}
const full = [0.03, 0.03, 0.97, 0.97]
export function LabelScanner({ onRead, onManual, onClose }) {
  const [photo, setPhoto] = useState(null),
    [box, setBox] = useState(full),
    [status, setStatus] = useState(''),
    [error, setError] = useState('')
  const frame = useRef(),
    drag = useRef(null),
    open = useRef(true)
  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
    }
  }, [])
  function show(canvas) {
    setPhoto({ canvas, url: canvas.toDataURL('image/jpeg', 0.85) })
    setBox(full)
    setError('')
  }
  async function choose(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      const canvas = await load(file)
      if (open.current) show(canvas)
    } catch {
      setError('This photo could not be opened. Try a JPEG or PNG.')
    }
  }
  function move(e) {
    if (!drag.current) return
    const r = frame.current.getBoundingClientRect(),
      [ix, iy] = drag.current
    const at = (v) => Math.min(1, Math.max(0, v))
    const x = at((e.clientX - r.left) / r.width),
      y = at((e.clientY - r.top) / r.height)
    setBox((b) => {
      const next = [...b]
      next[ix] = ix === 0 ? Math.min(x, b[2] - 0.1) : Math.max(x, b[0] + 0.1)
      next[iy] = iy === 1 ? Math.min(y, b[3] - 0.1) : Math.max(y, b[1] + 0.1)
      return next
    })
  }
  async function read() {
    setError('')
    setStatus('Getting the label reader ready…')
    // An untouched box means the whole photo, including its edges.
    const label = box === full ? photo.canvas : cut(photo.canvas, box)
    try {
      const result = await readLabel(label, (text) => open.current && setStatus(text))
      if (!open.current) return
      if (result.n.filter((v) => v !== '').length < 2)
        setError(
          'Not enough could be read. Hold the camera straight and close, avoid glare, then drag the corners around the nutrition table only.',
        )
      else onRead({ ...result, photo: label.toDataURL('image/jpeg', 0.85) })
    } catch {
      if (open.current)
        setError('The label reader could not load. Connect to the internet for the first scan and retry.')
    }
    if (open.current) setStatus('')
  }
  const style = {
    left: box[0] * 100 + '%',
    top: box[1] * 100 + '%',
    width: (box[2] - box[0]) * 100 + '%',
    height: (box[3] - box[1]) * 100 + '%',
  }
  return (
    <Dialog
      title="Scan nutrition label"
      onClose={onClose}
      actions={
        <>
          <button className="btn" onClick={onManual}>
            Type it in
          </button>
          <button className="primary" disabled={!photo || !!status} onClick={read}>
            Read label
          </button>
        </>
      }
    >
      <p>
        {photo
          ? 'Drag the corners so the box holds only the nutrition table.'
          : 'Take a straight, close photo of the nutrition table. It is read on this device and is not uploaded or kept.'}
      </p>
      <div className="flex wrap">
        <label className="btn filePick">
          <Camera />
          {photo ? 'Another photo' : 'Take or choose a photo'}
          <input type="file" accept="image/*" disabled={!!status} onChange={choose} />
        </label>
        {photo && (
          <button className="btn" disabled={!!status} onClick={() => show(turn(photo.canvas))}>
            <RotateCw />
            Rotate
          </button>
        )}
      </div>
      {photo && (
        <div
          className="cropper"
          ref={frame}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <img src={photo.url} alt="Label to read" draggable="false" />
          <div className="cropBox" style={style}>
            {[
              [0, 1],
              [2, 1],
              [0, 3],
              [2, 3],
            ].map(([x, y]) => (
              <i
                key={x + '-' + y}
                style={{ left: x ? '100%' : 0, top: y === 3 ? '100%' : 0 }}
                onPointerDown={(e) => {
                  if (status) return
                  e.preventDefault()
                  frame.current.setPointerCapture(e.pointerId)
                  drag.current = [x, y]
                }}
              />
            ))}
          </div>
        </div>
      )}
      <div role="status">{status}</div>
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
    </Dialog>
  )
}
