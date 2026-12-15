// The calculator hub: every shop calculator as plain data — its inputs, and a function that works out the
// answer and says how. The hub's screen draws any of them the same way, and one search box finds them.
import { formatInches, parseInches } from '../../model/units'

export type Group =
  | 'Lumber and buying'
  | 'Logs and trees'
  | 'Wood movement and moisture'
  | 'Math and layout'
  | 'Saw and cut settings'
  | 'Machine speeds'
  | 'Joinery'
  | 'Furniture sizing'
  | 'Fasteners and glue'
  | 'Finishing'
  | 'Shop and business'

export const GROUPS: Group[] = [
  'Lumber and buying', 'Logs and trees', 'Wood movement and moisture', 'Math and layout', 'Saw and cut settings',
  'Machine speeds', 'Joinery', 'Furniture sizing', 'Fasteners and glue', 'Finishing', 'Shop and business'
]

/** One box to fill in. `inches` takes 3-1/2, 3 1/2, 2' 6 and so on; `number` takes plain numbers. */
export type Input =
  | { key: string; label: string; kind: 'inches'; value: string }
  | { key: string; label: string; kind: 'number'; value: string; unit?: string }
  | { key: string; label: string; kind: 'choice'; value: string; choices: { value: string; label: string }[] }

/** What a calculator gets: inches and numbers as numbers (NaN when the box can't be read), choices as text. */
export type Values = Record<string, number | string>

export type Line = { label: string; value: string }
export type Answer = { lines: Line[]; how: string; note?: string } | { error: string }

export type HubCalc = {
  id: string
  group: Group
  name: string
  /** Other words people search with ("stain", "how much finish"). */
  words: string[]
  inputs: Input[]
  run(v: Values): Answer
}

// ---- Helpers shared by the calculators ----

export const inches = (key: string, label: string, value: string): Input => ({ key, label, kind: 'inches', value })
export const num = (key: string, label: string, value: string, unit?: string): Input => ({ key, label, kind: 'number', value, ...(unit ? { unit } : {}) })
export const choice = (key: string, label: string, choices: [string, string][], value = choices[0][0]): Input =>
  ({ key, label, kind: 'choice', value, choices: choices.map(([v, l]) => ({ value: v, label: l })) })

/** Read every box. */
export function readValues(inputs: Input[], raw: Record<string, string>): Values {
  const out: Values = {}
  for (const i of inputs) {
    const t = raw[i.key] ?? i.value
    if (i.kind === 'choice') out[i.key] = t
    else if (i.kind === 'inches') { const r = parseInches(t, { allowZero: true }); out[i.key] = r.ok ? r.value : NaN }
    else out[i.key] = t.trim() === '' ? NaN : Number(t.replace(/[$,%]/g, ''))
  }
  return out
}

/** Run a calculator on its own starting values (or on these), catching unreadable boxes first. */
export function runCalc(c: HubCalc, raw: Record<string, string> = {}): Answer {
  const v = readValues(c.inputs, raw)
  const bad = c.inputs.find(i => i.kind !== 'choice' && !Number.isFinite(v[i.key] as number))
  if (bad) return { error: `"${bad.label}" needs a number${bad.kind === 'inches' ? ', like 3-1/2 or 2\' 6' : ''}.` }
  return c.run(v)
}

export const n = (v: Values, k: string) => v[k] as number
export const s = (v: Values, k: string) => v[k] as string
export const fail = (error: string): Answer => ({ error })

/** Inches to the nearest 1/64", as a tape reads. */
export const fmt = (x: number) => formatInches(x, { sixtyFourths: true })
/** A plain number, trimmed: 2.50 → 2.5. */
export const dec = (x: number, places = 2) => String(Number(x.toFixed(places)))
export const deg = (x: number) => `${x.toFixed(1)}°`
export const money = (x: number) => `$${x.toFixed(2)}`
export const ftIn = (x: number) => { const f = Math.floor(x / 12); const r = x - f * 12; return f ? `${f}' ${fmt(r)}` : fmt(r) }
export const toRad = (d: number) => (d * Math.PI) / 180
export const toDeg = (r: number) => (r * 180) / Math.PI
