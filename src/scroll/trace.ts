// The pattern maker's tracing: a picture (a photo, or a name drawn in a font) turned black-and-white, then its
// edges traced into cut lines. Outside edges become outside cuts; enclosed gaps (the middle of an O, the space
// between a cat's legs) become inside cuts. Everything is worked out on this computer.
import type { Loop, Pt, Shape } from './geometry'

/** Otsu's threshold: the grey level that best splits a picture into dark and light. */
export function otsu(gray: Uint8Array): number {
  const hist = new Array<number>(256).fill(0)
  for (const g of gray) hist[g]++
  const total = gray.length
  let sum = 0
  for (let i = 0; i < 256; i++) sum += i * hist[i]
  let sumB = 0, wB = 0, best = 0, at = 127
  for (let t = 0; t < 256; t++) {
    wB += hist[t]
    if (!wB) continue
    const wF = total - wB
    if (!wF) break
    sumB += t * hist[t]
    const mB = sumB / wB, mF = (sum - sumB) / wF
    const between = wB * wF * (mB - mF) * (mB - mF)
    if (between > best) { best = between; at = t }
  }
  return at
}

/** Which pixels are wood: dark ones (at or below the threshold), or light ones when `dark` is false. */
export function maskFrom(gray: Uint8Array, threshold: number, dark = true): Uint8Array {
  const m = new Uint8Array(gray.length)
  for (let i = 0; i < gray.length; i++) m[i] = (dark ? gray[i] <= threshold : gray[i] > threshold) ? 1 : 0
  return m
}

/** A loop's signed area: positive when it runs counter-clockwise (y up). */
export function area(l: Pt[]): number {
  let a = 0
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) a += (l[j].x - l[i].x) * (l[j].y + l[i].y)
  return a / 2
}

/**
 * The edges of the wood pixels as closed loops, in pixel units with y up. Each edge runs with wood on its left,
 * so outside edges run counter-clockwise and the edges of gaps clockwise. Pixels touching only at a corner are
 * kept apart (a corner is no wood to hold anything).
 */
export function edgeLoops(mask: Uint8Array, w: number, h: number): Loop[] {
  const at = (i: number, j: number) => i >= 0 && j >= 0 && i < w && j < h && mask[j * w + i] === 1
  const W = w + 1
  const key = (x: number, y: number) => y * W + x
  // Edges as start → end vertex; several may leave one vertex where pixels meet at a corner.
  const from = new Map<number, number[]>()
  const ex: number[] = [], ey: number[] = [], tx: number[] = [], ty: number[] = []
  const add = (x0: number, y0: number, x1: number, y1: number) => {
    const n = ex.length
    ex.push(x0); ey.push(y0); tx.push(x1); ty.push(y1)
    const k = key(x0, y0)
    const list = from.get(k)
    if (list) list.push(n); else from.set(k, [n])
  }
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (!at(i, j)) continue
      const y0 = h - j - 1
      if (!at(i, j + 1)) add(i, y0, i + 1, y0)
      if (!at(i + 1, j)) add(i + 1, y0, i + 1, y0 + 1)
      if (!at(i, j - 1)) add(i + 1, y0 + 1, i, y0 + 1)
      if (!at(i - 1, j)) add(i, y0 + 1, i, y0)
    }
  }
  const used = new Uint8Array(ex.length)
  const loops: Loop[] = []
  for (let s = 0; s < ex.length; s++) {
    if (used[s]) continue
    const loop: Loop = []
    let e = s
    for (;;) {
      used[e] = 1
      loop.push({ x: ex[e], y: ey[e] })
      const dx = tx[e] - ex[e], dy = ty[e] - ey[e]
      // The loop's own first edge counts as a way on, so a loop closes where it began.
      const next = from.get(key(tx[e], ty[e]))?.filter(n => !used[n] || n === s) ?? []
      if (!next.length) break
      // Turn left first, then straight, then right: keeps corner-touching pixels as separate pieces.
      const turn = (n: number) => { const ndx = tx[n] - ex[n], ndy = ty[n] - ey[n]; return ndx === -dy && ndy === dx ? 0 : ndx === dx && ndy === dy ? 1 : 2 }
      const pick = next.reduce((a, b) => (turn(b) < turn(a) ? b : a))
      if (pick === s) break
      e = pick
    }
    // Drop the points in the middle of straight runs.
    const pts = loop.filter((p, i) => {
      const a = loop[(i - 1 + loop.length) % loop.length], b = loop[(i + 1) % loop.length]
      return (p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x) !== 0
    })
    if (pts.length >= 3) loops.push(pts)
  }
  return loops
}

/** Fewer points along a closed loop, staying within `tol` of the original (Ramer–Douglas–Peucker). */
export function simplify(loop: Loop, tol: number): Loop {
  if (loop.length < 4) return loop
  const rdp = (pts: Pt[]): Pt[] => {
    if (pts.length < 3) return pts
    const a = pts[0], b = pts[pts.length - 1]
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1
    let far = 0, at = 0
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.abs((pts[i].x - a.x) * dy - (pts[i].y - a.y) * dx) / len
      if (d > far) { far = d; at = i }
    }
    if (far <= tol) return [a, b]
    const left = rdp(pts.slice(0, at + 1)), right = rdp(pts.slice(at))
    return [...left.slice(0, -1), ...right]
  }
  // Split at the point farthest from the first, so both halves are open runs.
  let far = 0, at = 0
  for (let i = 1; i < loop.length; i++) { const d = Math.hypot(loop[i].x - loop[0].x, loop[i].y - loop[0].y); if (d > far) { far = d; at = i } }
  const a = rdp(loop.slice(0, at + 1)), b = rdp([...loop.slice(at), loop[0]])
  const out = [...a.slice(0, -1), ...b.slice(0, -1)]
  return out.length >= 3 ? out : loop
}

/** Rounds the pixel steps off a loop (Chaikin's corner cutting), `times` over. */
export function soften(loop: Loop, times = 1): Loop {
  let l = loop
  for (let k = 0; k < times; k++) {
    const out: Loop = []
    for (let i = 0; i < l.length; i++) {
      const p = l[i], q = l[(i + 1) % l.length]
      out.push({ x: p.x * 0.75 + q.x * 0.25, y: p.y * 0.75 + q.y * 0.25 }, { x: p.x * 0.25 + q.x * 0.75, y: p.y * 0.25 + q.y * 0.75 })
    }
    l = out
  }
  return l
}

/** Points every `step` along a closed loop (so smoothing treats long and short edges alike). */
export function resample(loop: Loop, step = 1): Loop {
  const out: Loop = []
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length]
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / step))
    for (let k = 0; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
  }
  return out
}

/** Each point moved toward the average of its neighbours, `times` over: pixel steps become smooth curves. */
export function relax(loop: Loop, times = 2, reach = 2): Loop {
  let l = loop
  const n = l.length
  if (n < reach * 2 + 3) return l
  for (let t = 0; t < times; t++) {
    l = l.map((_, i) => {
      let x = 0, y = 0
      for (let k = -reach; k <= reach; k++) { const q = l[(i + k + n) % n]; x += q.x; y += q.y }
      return { x: x / (reach * 2 + 1), y: y / (reach * 2 + 1) }
    })
  }
  return l
}

export type TraceOptions = {
  /** How wide the finished pattern is, inches. */
  width: number
  /** Leave out pieces and gaps smaller than this, square pixels (specks and dust in a photo). */
  minArea?: number
  /** How smooth: 0 keeps the pixel steps' shape closely, 2 rounds them more. */
  smooth?: number
}

/** The traced shape at `width` inches wide, its low corner at 0, 0: outside cuts, inside cuts, and nothing else. */
export function traceMask(mask: Uint8Array, w: number, h: number, o: TraceOptions): Shape {
  const minArea = o.minArea ?? 12
  const loops = edgeLoops(mask, w, h)
    .filter(l => Math.abs(area(l)) >= minArea)
    .map(l => simplify(relax(resample(l, 1), (o.smooth ?? 1) + 1), 0.2))
  const outline = loops.filter(l => area(l) > 0)
  if (!outline.length) return { outline: [], holes: [], lines: [], drills: [] }
  const xs = outline.flat().map(p => p.x), ys = outline.flat().map(p => p.y)
  const minX = Math.min(...xs), minY = Math.min(...ys), span = Math.max(...xs) - minX || 1
  const k = o.width / span
  const fit = (l: Loop) => l.map(p => ({ x: (p.x - minX) * k, y: (p.y - minY) * k }))
  return { outline: outline.map(fit), holes: loops.filter(l => area(l) < 0).map(fit), lines: [], drills: [] }
}
