// Evens out shadows and glare, and makes the text dark on a light background.
// gray is one byte per pixel.
export function enhance(gray, w, h, { spread = 1, lines = false } = {}) {
  const r = Math.max(8, Math.round(Math.max(w, h) / 36)),
    W = w + 1
  const sum = new Float64Array(W * (h + 1)),
    square = new Float64Array(W * (h + 1))
  for (let y = 0; y < h; y++)
    for (let x = 0, a = 0, b = 0; x < w; x++) {
      const v = gray[y * w + x]
      a += v
      b += v * v
      const i = (y + 1) * W + x + 1
      sum[i] = sum[i - W] + a
      square[i] = square[i - W] + b
    }
  const z = new Float32Array(w * h)
  let skew = 0
  for (let y = 0; y < h; y++) {
    const top = Math.max(0, y - r) * W,
      bottom = Math.min(h, y + r + 1) * W
    for (let x = 0; x < w; x++) {
      const left = Math.max(0, x - r),
        right = Math.min(w, x + r + 1),
        area = ((bottom - top) / W) * (right - left)
      const box = (t) => t[bottom + right] - t[bottom + left] - t[top + right] + t[top + left]
      const mean = box(sum) / area,
        dev = Math.sqrt(Math.max(0, box(square) / area - mean * mean))
      const v = (gray[y * w + x] - mean) / (dev + 16)
      z[y * w + x] = v
      skew += v * v * v
    }
  }
  const sign = skew > 0 ? -1 : 1
  const out = new Uint8ClampedArray(w * h)
  for (let i = 0; i < out.length; i++) out[i] = 190 + z[i] * sign * 70 * spread
  if (lines) erase(out, w, h)
  return out
}
// Table borders confuse the reader. Remove only runs far longer than a letter.
function erase(px, w, h) {
  const min = Math.round(Math.max(w, h) / 12),
    dark = (i) => px[i] < 140,
    hits = []
  const scan = (count, length, step, next) => {
    for (let a = 0; a < count; a++) {
      let start = -1
      for (let b = 0; b <= length; b++) {
        const on = b < length && dark(a * next + b * step)
        if (on && start < 0) start = b
        if (!on && start >= 0) {
          if (b - start >= min) for (let c = start; c < b; c++) hits.push(a * next + c * step)
          start = -1
        }
      }
    }
  }
  scan(h, w, 1, w)
  scan(w, h, w, 1)
  for (const i of hits) px[i] = 255
}
