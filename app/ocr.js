import { enhance } from './label-image'
import { parseLabel, mergeLabels } from './label'
// Everything runs on this device. The photo is never uploaded.
const local = (name) => new URL(name, document.baseURI).href
let current
async function start(onProgress) {
  const { createWorker } = await import('tesseract.js')
  return createWorker('ocr-eng', 1, {
    workerPath: local('ocr-worker.js'),
    corePath: local('ocr-core.js'),
    langPath: local('.').replace(/\/$/, ''),
    workerBlobURL: false,
    cacheMethod: 'none',
    logger: onProgress,
    errorHandler: () => {},
  })
}
function reader(onProgress) {
  current ??= start(onProgress).catch((e) => {
    current = null
    throw e
  })
  return current
}
function view(source, size, process) {
  const k = Math.min(3, size / Math.max(source.width, source.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(source.width * k))
  canvas.height = Math.max(1, Math.round(source.height * k))
  const g = canvas.getContext('2d', { willReadFrequently: true })
  g.imageSmoothingQuality = 'high'
  g.drawImage(source, 0, 0, canvas.width, canvas.height)
  const image = g.getImageData(0, 0, canvas.width, canvas.height),
    px = image.data
  let gray = new Uint8ClampedArray(canvas.width * canvas.height)
  for (let i = 0; i < gray.length; i++)
    gray[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]
  if (process) gray = enhance(gray, canvas.width, canvas.height, { lines: true })
  for (let i = 0; i < gray.length; i++) px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = gray[i]
  g.putImageData(image, 0, 0)
  return canvas
}
// Size, even out lighting, page layout mode, threshold method. The mix was chosen
// by reading real label photos. The last pass runs only if something is missing.
const passes = [
  [900, true, '6', '0'],
  [900, false, '6', '2'],
  [1600, false, '4', '2'],
]
export async function readLabel(canvas, onStatus) {
  const worker = await reader((m) => {
    if (m.status.startsWith('loading')) onStatus('Getting the label reader ready…')
  })
  const results = []
  for (const [size, process, psm, threshold] of passes) {
    const done = results.length && mergeLabels(results)
    if (results.length === 2 && done.qty !== '' && done.n.every((v) => v !== '')) break
    onStatus('Reading the label, step ' + (results.length + 1) + '…')
    await worker.setParameters({ tessedit_pageseg_mode: psm, thresholding_method: threshold })
    const { data } = await worker.recognize(view(canvas, size, process))
    results.push(parseLabel(data.text))
  }
  return mergeLabels(results)
}
