// Turns the text read from a nutrition label into a food draft. Only values that
// were actually read are filled in. Everything else stays blank for review.
import { blankMore } from './nutrients.js'

const number = '(\\d+(?:[.,]\\d+)*)'
const parse = (x) => +(/^\d{1,3}(,\d{3})+$/.test(x) ? x.replaceAll(',', '') : x.replace(',', '.'))
const gram = { g: 1, mg: 0.001, mcg: 0.000001 }
// [field, pattern, unit]. Numbers index the main six, `m` the optional ones.
// More specific names come first because each part of a line is used once.
const rows = [
  [
    'skip',
    /calories from fat|(?:mono|poly)[\s-]*(?:un)?satur\w*(?:\s+fat)?|unsatur\w*(?:\s+fat)?|trans\b(?:\s+fat)?|sugar alcohols?|polyols|starch/g,
  ],
  ['m1', /(?:incl\w*\.?\s+)?added\s+sugars?/g, 'g'],
  ['m2', /satur\w*(?:\s+fat)?|\bsat\.?\s+fat/g, 'g'],
  ['m0', /sugars?\b/g, 'g'],
  [3, /\bfat\b/g, 'g'],
  [2, /carb(?:ohydrates?|s)?(?![a-z])/g, 'g'],
  [4, /fib(?:er|re)s?/g, 'g'],
  [1, /protein/g, 'g'],
  ['m3', /cholest\w*/g, 'mg'],
  [5, /sodium/g, 'mg'],
  ['salt', /\bsalt\b/g, 'mg'],
  ['m4', /potas\w*/g, 'mg'],
  ['m5', /calcium/g, 'mg'],
  ['m6', /\biron\b/g, 'mg'],
  ['m7', /magnesium/g, 'mg'],
  ['m8', /\bzinc\b/g, 'mg'],
  ['m9', /vit\w*\.?\s*b\s?12/g, 'mcg'],
  ['m10', /vit\w*\.?\s*d\b/g, 'mcg'],
  ['skip', /vit\w*\.?\s*[a-z]\b/g],
  ['m11', /caffeine/g, 'mg'],
]
export function tidy(text) {
  return text
    .toLowerCase()
    .replace(/[|[\]{}~*•]/g, ' ')
    .replace(/[µμ]g|\bug\b/g, 'mcg')
    .replace(/mecg|(?<=\d\s?|\bo)meg\b/g, 'mcg')
    .replace(/(^|[^a-z0-9.])o\s?(?=(?:g|mg|mcg)\b)/gm, '$10')
    .replace(/(?<=[a-z])0(?=(?:g|mg)\b)/g, ' 0')
    .replace(/(\d) 9(?=\s*(?:\)|$|\s\d+\s?%))/gm, '$1 g')
    .replace(/\bsa[il1]t\b/g, 'salt')
    .replace(/\bsod\w{0,2}um\b/g, 'sodium')
    .replace(/(100) ?(?:m|mi|m1)(?![a-z0-9])/g, '$1 ml')
    .split('\n')
    .map((x) => x.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}
// Amounts in one part of a line, one per column. Daily-value percentages are ignored.
function amounts(part, unit) {
  const out = []
  const found = part.matchAll(new RegExp(number + '\\s*(%|mcg|mg|g\\b|iu\\b)?', 'g'))
  for (const [, raw, mark] of found) {
    if (mark === '%') continue
    let value = parse(raw)
    if (!Number.isFinite(value)) continue
    if (mark === 'iu') value /= 40
    else if (mark) value = (value * gram[mark]) / gram[unit]
    // A "g" is often read as 9, so "5g" arrives as "59" and "4.6g" as "4.69".
    else if (unit === 'g' && /\d\.?\d*9$/.test(raw)) value = parse(raw.slice(0, -1))
    out.push({ value: +value.toFixed(4), unsure: !mark })
  }
  return out.some((x) => !x.unsure) ? out.filter((x) => !x.unsure) : out
}
const measures =
  /^(?:cups?|tsp|tbsp|tablespoons?|teaspoons?|oz|ounces?|fl|g|ml|grams?|servings?|container)\b/
function basis(lines) {
  const first = lines.findIndex((l) => /\b(?:fat|protein|energy)\b/.test(l) && /\d/.test(l))
  const head = (first < 0 ? lines : lines.slice(0, first + 1)).join('\n')
  const all = lines.join('\n')
  const inHead = /(?:per|\/|^)\s*100\s?(g|ml)\b/m.exec(head)
  const hundred = inHead || /per\s*100\s?(g|ml)\b/.exec(all)
  const serving = /(?:per|\/)\s*(?:serving|portion|(?!100\b)\d+\s?(?:g|ml)\b)/.exec(head)
  const out = { qty: '', unit: 'g', piece: null, column: 0 }
  const counted =
    /(\d+(?:\/\d+)?)\s+([a-z][a-z ]*?)\s*\((?:about |approx\.? )?(\d+(?:[.,]\d+)?)\s?(g|ml)\b/.exec(all)
  if (counted && !measures.test(counted[2])) {
    const [a, b = 1] = counted[1].split('/').map(Number)
    if (a > 0 && b > 0) out.piece = +((parse(counted[3]) * b) / a).toFixed(2)
  }
  if (hundred) {
    out.qty = 100
    out.unit = hundred[1]
    if (inHead && serving && serving.index < inHead.index) out.column = 1
    return out
  }
  const size =
    /serv\w*\.? size[^\n]*?(\d+(?:[.,]\d+)?)\s?(g|ml)\b/.exec(all) ||
    /per [^\n]*?\((\d+(?:[.,]\d+)?)\s?(g|ml)\b/.exec(all) ||
    /per (?:serving|portion)[^\n]*?(\d+(?:[.,]\d+)?)\s?(g|ml)\b/.exec(all) ||
    /per (\d+(?:[.,]\d+)?)\s?(g|ml)\b/.exec(all)
  if (size) {
    out.qty = parse(size[1])
    out.unit = size[2]
  }
  return out
}
function calories(lines, column) {
  const kcal = [],
    kj = []
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    if (
      /reference intake|average adult|daily diet|calorie diet|calories a day|2[,. ]?000\s*k?cal|8[,. ]?400\s*kj|from fat/.test(l)
    )
      continue
    const direct = [...l.matchAll(/(\d+(?:[.,]\d+)?)\s*\(?kcal/g)].map((x) => parse(x[1]))
    kcal.push(...direct)
    for (const x of l.matchAll(/(\d+(?:[.,]\d+)?)\s*\(?kj/g)) kj.push(parse(x[1]))
    if (direct.length) continue
    const named =
      /(?:calories|\bkcal\b)(?:\s*\/\s*calories)?[\s:)]*(\d+(?:[.,]\d+)?)(?![\d.,]|\s*(?:%(?! ?(?:val|dai))|kj))(?:\s+(\d+)(?![\d.,]|\s*%))?/.exec(
        l,
      )
    if (named) kcal.push(...named.slice(1).filter(Boolean).map(parse))
    else if (/^(?:amount per serving )?calories$/.test(l) && /^\d+$/.test(lines[i + 1] || ''))
      kcal.push(+lines[i + 1])
  }
  const pick = (list) => list.filter(Number.isFinite)[column]
  return pick(kcal) ?? (pick(kj) == null ? null : Math.round(pick(kj) / 4.184))
}
export function parseLabel(text) {
  const lines = tidy(text),
    { column, ...serving } = basis(lines)
  const found = {},
    unsure = new Set()
  for (const line of lines) {
    if (/daily value|daily diet|calorie diet|reference intake|significant source/.test(line)) continue
    let rest = line
    const names = []
    for (const [field, pattern, unit] of rows)
      rest = rest.replace(pattern, (match, offset) => {
        names.push({ field, unit, start: offset, end: offset + match.length })
        return '#'.repeat(match.length)
      })
    names.sort((a, b) => a.start - b.start)
    names.forEach((name, i) => {
      if (name.field === 'skip' || found[name.field]) return
      let part = rest.slice(name.end, names[i + 1]?.start)
      // "Includes 5g Added Sugars" puts the amount before its name.
      const before = name.field === 'm1' && /incl\w*\.?\s+(.*)$/.exec(rest.slice(0, name.start))
      if (before && /\d/.test(before[1])) part = before[1]
      const hit = amounts(part, name.unit)[column]
      if (hit) found[name.field] = hit
    })
  }
  const n = Array(6).fill(''),
    more = blankMore()
  // Labels outside North America often list salt. Sodium is salt divided by 2.5.
  if (!found[5] && found.salt) found[5] = { ...found.salt, value: +(found.salt.value / 2.5).toFixed(1) }
  for (const [key, { value, unsure: doubt }] of Object.entries(found)) {
    if (key === 'salt') continue
    if (key[0] === 'm') more[key.slice(1)] = value
    else n[key] = value
    if (doubt) unsure.add(key)
  }
  n[0] = calories(lines, column) ?? ''
  return { ...serving, n, more, unsure: [...unsure] }
}
// A weight above the serving it came from is a misread, so leave it blank.
function plausible(r) {
  const limit = (r.qty || 1000) + 0.5
  for (const i of [1, 2, 3, 4]) if (r.n[i] > limit) r.n[i] = ''
  for (const i of [0, 1, 2]) if (r.more[i] > limit) r.more[i] = null
  return r
}
// Combines separate readings of one photo by majority. A value that fewer than
// two readings agree on is marked for a look.
export function mergeLabels(list) {
  const score = (r) => r.n.filter((x) => x !== '').length + (r.qty !== '' ? 1 : 0)
  const order = list.map((r) => plausible(structuredClone(r))).sort((a, b) => score(b) - score(a))
  const unsure = new Set()
  const vote = (key, options) => {
    const tally = new Map()
    for (const { value, doubt } of options) {
      if (value === '' || value == null) continue
      const t = tally.get(value) || { votes: 0, firm: 0 }
      tally.set(value, { votes: t.votes + 1, firm: t.firm + !doubt })
    }
    const [best] = [...tally].sort(([, a], [, b]) => b.votes - a.votes || b.firm - a.firm)
    if (!best) return null
    if (best[1].votes < 2 || !best[1].firm) unsure.add(key)
    return best[0]
  }
  const size = vote(
    'qty',
    order.map((r) => ({ value: r.qty === '' ? '' : r.qty + ' ' + r.unit })),
  )
  const [qty, unit] = size ? size.split(' ') : ['', 'g']
  // Amounts for a different serving cannot be mixed.
  const same = order.filter((r) => r.qty === '' || r.qty + ' ' + r.unit === size)
  const pick = (key, get) =>
    vote(
      key,
      same.map((r) => ({ value: get(r), doubt: r.unsure.includes(key) })),
    )
  const out = {
    qty: qty === '' ? '' : +qty,
    unit,
    piece: same.find((r) => r.piece)?.piece ?? null,
    n: order[0].n.map((_, i) => pick(String(i), (r) => r.n[i]) ?? ''),
    more: order[0].more.map((_, i) => pick('m' + i, (r) => r.more[i])),
  }
  return plausible({ ...out, unsure: [...unsure] })
}
// Plain checks that catch most misread digits.
export function labelWarnings({ n, more = [] }) {
  const [kcal, protein, carbs, fat] = n,
    out = []
  if (n.slice(0, 4).every(Number.isFinite)) {
    const expected = protein * 4 + carbs * 4 + fat * 9
    if (Math.abs(kcal - expected) > Math.max(25, expected * 0.2))
      out.push(
        `Protein, carbs and fat add up to about ${Math.round(expected)} kcal, not ${Math.round(kcal)}. Check these four against the label.`,
      )
  }
  if (Number.isFinite(more[0]) && Number.isFinite(carbs) && more[0] > carbs)
    out.push('Total sugars are higher than carbs.')
  if (Number.isFinite(more[2]) && Number.isFinite(fat) && more[2] > fat)
    out.push('Saturated fat is higher than total fat.')
  return out
}
