// Arcs between outline corners, stored the way DXF polylines store them: a "bulge" per edge.
// bulge = tan(sweep / 4): 0 is a straight edge, + is a counter-clockwise arc (it swings out to the right of a→b,
// round a centre on the left), − is clockwise (swings out to the left), ±1 is a half circle.
import { snap64 } from '../model/units'
import type { Pt } from '../sketch/types'

const EPS = 1e-9
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)

/** The bulge of the arc from `a` to `b` that passes through `m`, or null if the three points are in a line. */
export function bulgeThrough(a: Pt, m: Pt, b: Pt): number | null {
  const cross = (m.x - a.x) * (b.y - a.y) - (m.y - a.y) * (b.x - a.x)
  if (Math.abs(cross) < EPS || dist(a, b) < EPS) return null
  const c = circleThrough(a, m, b)
  if (!c) return null
  // Sweep from a to b going the way that passes m.
  const ang = (p: Pt) => Math.atan2(p.y - c.y, p.x - c.x)
  const norm = (t: number) => ((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
  const ccwToB = norm(ang(b) - ang(a)), ccwToM = norm(ang(m) - ang(a))
  const sweep = ccwToM < ccwToB ? ccwToB : -(2 * Math.PI - ccwToB)
  return Math.tan(sweep / 4)
}

/** The bulge of the shorter arc of radius `r` from `a` to `b`: counter-clockwise for + r, clockwise for − r. */
export function bulgeForRadius(a: Pt, b: Pt, r: number): number | null {
  const c = dist(a, b)
  if (c < EPS || Math.abs(r) < c / 2 - 1e-9) return null
  const half = Math.asin(Math.min(1, c / (2 * Math.abs(r))))
  return Math.sign(r) * Math.tan(half / 2)
}

/** The bulge of the arc from `a` to `b` that bows out as far as `q` is from the straight line between them. */
export function bulgeForDepth(a: Pt, b: Pt, q: Pt): number {
  const chord = dist(a, b)
  if (chord < EPS) return 0
  // Distance to the right of a→b, the side a positive bulge swings to.
  const depth = ((b.y - a.y) * (q.x - a.x) - (b.x - a.x) * (q.y - a.y)) / chord
  return (2 * snap64(depth)) / chord
}

function circleThrough(a: Pt, m: Pt, b: Pt): Pt | null {
  const d = 2 * (a.x * (m.y - b.y) + m.x * (b.y - a.y) + b.x * (a.y - m.y))
  if (Math.abs(d) < EPS) return null
  const s = (p: Pt) => p.x * p.x + p.y * p.y
  return {
    x: (s(a) * (m.y - b.y) + s(m) * (b.y - a.y) + s(b) * (a.y - m.y)) / d,
    y: (s(a) * (b.x - m.x) + s(m) * (a.x - b.x) + s(b) * (m.x - a.x)) / d
  }
}

/** The arc's centre and radius. */
export function arcCircle(a: Pt, b: Pt, bulge: number): { c: Pt; r: number; sweep: number } {
  const sweep = 4 * Math.atan(bulge)
  const chord = dist(a, b)
  const r = chord / (2 * Math.sin(Math.abs(sweep) / 2))
  // The centre sits on the chord's perpendicular: left of a→b for a counter-clockwise arc under a half turn.
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  const h = Math.sqrt(Math.max(0, r * r - (chord / 2) ** 2)) * (Math.abs(sweep) > Math.PI ? -1 : 1)
  const left = { x: -(b.y - a.y) / chord, y: (b.x - a.x) / chord }
  const s = Math.sign(sweep)
  return { c: { x: mid.x + s * h * left.x, y: mid.y + s * h * left.y }, r, sweep }
}

/** Points along the arc from `a` to `b` (not including `b`), no more than about 1/16" apart and at least 4. */
export function arcPoints(a: Pt, b: Pt, bulge: number, step = 1 / 16): Pt[] {
  if (Math.abs(bulge) < EPS) return [a]
  const { c, r, sweep } = arcCircle(a, b, bulge)
  const n = Math.max(4, Math.min(256, Math.ceil((Math.abs(sweep) * r) / step)))
  const a0 = Math.atan2(a.y - c.y, a.x - c.x)
  return Array.from({ length: n }, (_, i) => ({ x: c.x + r * Math.cos(a0 + (sweep * i) / n), y: c.y + r * Math.sin(a0 + (sweep * i) / n) }))
}

/** A closed outline with arcs as a polygon of points (arcs broken into short straight pieces). */
export function flattenOutline(pts: Pt[], bulges: number[] = []): Pt[] {
  return pts.flatMap((p, i) => arcPoints(p, pts[(i + 1) % pts.length], bulges[i] ?? 0))
}

/** The arc's furthest points left, right, up and down (its quadrant points that lie on it), for exact bounds. */
export function arcExtremes(a: Pt, b: Pt, bulge: number): Pt[] {
  if (Math.abs(bulge) < EPS) return []
  const { c, r, sweep } = arcCircle(a, b, bulge)
  const a0 = Math.atan2(a.y - c.y, a.x - c.x)
  const out: Pt[] = []
  for (let k = 0; k < 4; k++) {
    const t = (k * Math.PI) / 2
    // How far round from a (in the arc's direction) this quadrant point is.
    const along = sweep > 0 ? ((t - a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) : ((a0 - t) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)
    if (along <= Math.abs(sweep) + 1e-12) out.push({ x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) })
  }
  return out
}

/** Exact bounds of a closed outline with arcs. */
export function outlineBounds(pts: Pt[], bulges: number[] = []): { minX: number; minY: number; maxX: number; maxY: number } {
  const all = [...pts, ...pts.flatMap((p, i) => arcExtremes(p, pts[(i + 1) % pts.length], bulges[i] ?? 0))]
  return { minX: Math.min(...all.map(q => q.x)), minY: Math.min(...all.map(q => q.y)), maxX: Math.max(...all.map(q => q.x)), maxY: Math.max(...all.map(q => q.y)) }
}
