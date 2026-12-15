// Offline photo ID, the arithmetic half: turn a photo's pixels into the model's input, and turn the model's
// answer into the Library woods it looks most like. No network and no model here (see onDevice.ts for that), so
// all of this is tested directly.
import { speciesById, type Species } from '../library/species'
import { rank, type Answers, type Mode } from './key'
import { WOOD_MODEL } from './model/info'
import rawLabels from './model/labels.json'

export type Labels = { model: string; dim: number; scale: number; woods: Record<string, string> }
export type PhotoGuess = { species: Species; chance: number; sure: 'likely' | 'maybe' | 'unsure'; misses: number }

export const LABELS = rawLabels as Labels

/** True once a model and its labels are built into this version of the app. */
export const photoIdBuilt = (l: Labels = LABELS) => !!l.model && l.model === WOOD_MODEL.name && l.dim > 0 && Object.keys(l.woods).length > 0

/** Decode one wood's stored vector (base64 of little-endian float32). */
export function vectorOf(b64: string): Float32Array {
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Float32Array(bytes.buffer)
}

/** Where to cut a w×h picture: scale its short side to `size`, then take the middle square (as CLIP does). */
export function cropBox(w: number, h: number, size: number) {
  const s = size / Math.min(w, h)
  const sw = size / s, sh = size / s
  return { sx: (w - sw) / 2, sy: (h - sh) / 2, sw, sh, scale: s }
}

/** RGBA pixels of a size×size square → the model's input: three colour planes, normalised. */
export function toInput(rgba: Uint8ClampedArray | Uint8Array, size: number, mean = WOOD_MODEL.mean, std = WOOD_MODEL.std): Float32Array {
  const n = size * size
  if (rgba.length !== n * 4) throw new Error(`Expected ${n * 4} values, got ${rgba.length}`)
  const out = new Float32Array(3 * n)
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) out[c * n + i] = (rgba[i * 4 + c] / 255 - mean[c]) / std[c]
  return out
}

const unit = (v: Float32Array) => {
  let s = 0
  for (const x of v) s += x * x
  const k = 1 / (Math.sqrt(s) || 1)
  return v.map(x => x * k)
}

/**
 * How much each wood looks like the photos, as chances adding up to 1. Each photo gives every wood a score
 * (how close its picture-vector is to the wood's vector); several photos of the same tree are taken together,
 * so a wood has to look right in all of them to stay on top.
 */
export function chances(embeddings: Float32Array[], ids: string[], labels: Labels = LABELS): Map<string, number> {
  const woods = ids.filter(id => labels.woods[id]).map(id => ({ id, v: vectorOf(labels.woods[id]) }))
  const total = new Map<string, number>(woods.map(w => [w.id, 0]))
  for (const e of embeddings) {
    const u = unit(e)
    const logits = woods.map(w => { let d = 0; for (let i = 0; i < u.length; i++) d += u[i] * w.v[i]; return labels.scale * d })
    const top = Math.max(...logits)
    const lse = top + Math.log(logits.reduce((s, x) => s + Math.exp(x - top), 0))
    woods.forEach((w, i) => total.set(w.id, total.get(w.id)! + logits[i] - lse))
  }
  return softmax(total, embeddings.length || 1)
}

function softmax(logp: Map<string, number>, photos: number): Map<string, number> {
  const vals = [...logp.values()].map(v => v / photos)
  const top = Math.max(...vals)
  const ex = vals.map(v => Math.exp(v - top))
  const sum = ex.reduce((a, b) => a + b, 0)
  return new Map([...logp.keys()].map((k, i) => [k, ex[i] / sum]))
}

/** Each answer a wood doesn't fit cuts its chance to a quarter: the answers count, but a clear photo can still win. */
export const MISS_PENALTY = 0.25

/** The best guesses for these photos, using the answers given too. */
export function guessFromPhotos(embeddings: Float32Array[], mode: Mode, answers: Answers, labels: Labels = LABELS, top = 3): PhotoGuess[] {
  const ranked = rank(mode, answers)
  const misses = new Map(ranked.map(m => [m.species.id, m.misses.length]))
  const raw = chances(embeddings, ranked.map(m => m.species.id), labels)
  const weighted = new Map([...raw].map(([id, p]) => [id, p * MISS_PENALTY ** (misses.get(id) ?? 0)]))
  const sum = [...weighted.values()].reduce((a, b) => a + b, 0) || 1
  return [...weighted]
    .map(([id, p]) => ({ species: speciesById(id)!, chance: p / sum, misses: misses.get(id) ?? 0 }))
    .filter(g => g.species)
    .sort((a, b) => b.chance - a.chance)
    .slice(0, top)
    .map(g => ({ ...g, sure: g.chance >= 0.6 ? 'likely' : g.chance >= 0.25 ? 'maybe' : 'unsure' }))
}
