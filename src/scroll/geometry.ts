// Scroll saw pattern geometry: shapes as point lists in inches (y up, like the drawing board), and the checks a
// scroller cares about — how many inside cuts, how long the cut is, the tightest turn and the thinnest wood left.

export type Pt = { x: number; y: number }
/** A closed loop. */
export type Loop = Pt[]
export type Shape = {
  /** Outside cuts: closed loops cut from the edge of the blank. */
  outline: Loop[]
  /** Inside cuts: closed loops that need a drilled entry hole. */
  holes: Loop[]
  /** Open cuts (practice lines, puzzle joints, a basket spiral). */
  lines: Pt[][]
  /** Drilled holes (hanging holes, entry holes shown as dots): centre and diameter. */
  drills: { at: Pt; d: number }[]
  /** Printed help, not cut: fold or grain lines and labels. */
  guides?: Pt[][]
  labels?: { at: Pt; text: string; size: number }[]
}

export const empty = (): Shape => ({ outline: [], holes: [], lines: [], drills: [] })

export const pt = (x: number, y: number): Pt => ({ x, y })
export const TAU = Math.PI * 2

export function circle(c: Pt, r: number, n = Math.max(24, Math.ceil(r * 48))): Loop {
  return Array.from({ length: n }, (_, i) => pt(c.x + r * Math.cos((i / n) * TAU), c.y + r * Math.sin((i / n) * TAU)))
}

export function rect(x: number, y: number, w: number, h: number, r = 0): Loop {
  if (r <= 0) return [pt(x, y), pt(x + w, y), pt(x + w, y + h), pt(x, y + h)]
  r = Math.min(r, w / 2, h / 2)
  const out: Loop = []
  const corner = (cx: number, cy: number, a0: number) => { for (let i = 0; i <= 8; i++) { const a = a0 + (i / 8) * (Math.PI / 2); out.push(pt(cx + r * Math.cos(a), cy + r * Math.sin(a))) } }
  corner(x + w - r, y + r, -Math.PI / 2); corner(x + w - r, y + h - r, 0); corner(x + r, y + h - r, Math.PI / 2); corner(x + r, y + r, Math.PI)
  return out
}

/** A star: `points` tips at radius r, valleys at r × inner. */
export function star(c: Pt, r: number, points = 5, inner = 0.45, turn = Math.PI / 2): Loop {
  const out: Loop = []
  for (let i = 0; i < points * 2; i++) {
    const a = turn + (i / (points * 2)) * TAU, rr = i % 2 ? r * inner : r
    out.push(pt(c.x + rr * Math.cos(a), c.y + rr * Math.sin(a)))
  }
  return out
}

/** A smooth closed curve through control points (Catmull-Rom). */
export function smooth(ctrl: Pt[], per = 10): Loop {
  const n = ctrl.length, out: Loop = []
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n], p1 = ctrl[i], p2 = ctrl[(i + 1) % n], p3 = ctrl[(i + 2) % n]
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      out.push(pt(f(p0.x, p1.x, p2.x, p3.x), f(p0.y, p1.y, p2.y, p3.y)))
    }
  }
  return out
}

export const move = (l: Pt[], dx: number, dy: number) => l.map(p => pt(p.x + dx, p.y + dy))
export const rotate = (l: Pt[], a: number, c: Pt = pt(0, 0)) => l.map(p => { const x = p.x - c.x, y = p.y - c.y; return pt(c.x + x * Math.cos(a) - y * Math.sin(a), c.y + x * Math.sin(a) + y * Math.cos(a)) })

export function bounds(s: Shape) {
  const all = [...s.outline, ...s.holes, ...s.lines, ...(s.guides ?? [])].flat().concat(s.drills.flatMap(d => [pt(d.at.x - d.d / 2, d.at.y - d.d / 2), pt(d.at.x + d.d / 2, d.at.y + d.d / 2)]))
  if (!all.length) return { minX: 0, minY: 0, maxX: 0, maxY: 0 }
  return { minX: Math.min(...all.map(p => p.x)), minY: Math.min(...all.map(p => p.y)), maxX: Math.max(...all.map(p => p.x)), maxY: Math.max(...all.map(p => p.y)) }
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)
const pathLen = (l: Pt[], closed: boolean) => l.reduce((s, p, i) => (i || closed ? s + dist(p, l[(i - 1 + l.length) % l.length]) : s), 0)

/** Total length of every saw cut, inches. */
export const cutLength = (s: Shape) =>
  s.outline.reduce((a, l) => a + pathLen(l, true), 0) + s.holes.reduce((a, l) => a + pathLen(l, true), 0) + s.lines.reduce((a, l) => a + pathLen(l, false), 0)

/** Radius of the circle through three points (Infinity when straight). */
function turnRadius(a: Pt, b: Pt, c: Pt) {
  const ab = dist(a, b), bc = dist(b, c), ca = dist(c, a)
  const area2 = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x))
  return area2 < 1e-12 ? Infinity : (ab * bc * ca) / (2 * area2)
}

/** Turn angle at b, radians (0 = straight on). */
function turnAngle(a: Pt, b: Pt, c: Pt) {
  const a1 = Math.atan2(b.y - a.y, b.x - a.x), a2 = Math.atan2(c.y - b.y, c.x - b.x)
  let d = Math.abs(a2 - a1)
  if (d > Math.PI) d = TAU - d
  return d
}

/**
 * The tightest curve the blade must follow, and the sharp corners (turns of more than 50° at one point), which are cut
 * by pivoting or by coming in from two sides rather than by turning.
 */
export function turns(s: Shape): { tightest: number; corners: number } {
  let tightest = Infinity, corners = 0
  const look = (l: Pt[], closed: boolean) => {
    const n = l.length
    for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
      const a = l[(i - 1 + n) % n], b = l[i], c = l[(i + 1) % n]
      if (turnAngle(a, b, c) > (50 * Math.PI) / 180) { corners++; continue }
      tightest = Math.min(tightest, turnRadius(a, b, c))
    }
  }
  s.outline.forEach(l => look(l, true)); s.holes.forEach(l => look(l, true)); s.lines.forEach(l => look(l, false))
  return { tightest, corners }
}

function segDist(p: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy
  const t = L ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}
function loopDist(A: Loop, B: Loop) {
  let m = Infinity
  for (const p of A) for (let i = 0; i < B.length; i++) m = Math.min(m, segDist(p, B[i], B[(i + 1) % B.length]))
  for (const p of B) for (let i = 0; i < A.length; i++) m = Math.min(m, segDist(p, A[i], A[(i + 1) % A.length]))
  return m
}

/** The narrowest strip of wood left between two inside cuts, or between an inside cut and the outside edge. */
export function thinnest(s: Shape): number {
  let m = Infinity
  const loops = [...s.holes, ...s.drills.map(d => circle(d.at, d.d / 2, 16))]
  for (let i = 0; i < loops.length; i++) {
    for (let j = i + 1; j < loops.length; j++) m = Math.min(m, loopDist(loops[i], loops[j]))
    for (const o of s.outline) m = Math.min(m, loopDist(loops[i], o))
  }
  return m
}

export type Check = { ok: boolean; text: string }
export type Stats = { insideCuts: number; cutLength: number; tightest: number; corners: number; thinnest: number; width: number; height: number }

export function stats(s: Shape): Stats {
  const b = bounds(s), t = turns(s)
  return { insideCuts: s.holes.length, cutLength: cutLength(s), tightest: t.tightest, corners: t.corners, thinnest: thinnest(s), width: b.maxX - b.minX, height: b.maxY - b.minY }
}

/** The tightest turn each blade can make cleanly, inches of radius (rule of thumb from blade makers' charts). */
export const BLADE_TURN: [string, number][] = [['#2/0', 1 / 32], ['#1', 3 / 64], ['#2', 1 / 16], ['#3', 5 / 64], ['#5', 3 / 32], ['#7', 1 / 8], ['#9', 5 / 32], ['#12', 3 / 16]]

/** Things to fix before cutting: wood strips too thin for the thickness, and turns too tight for the blade. */
export function checks(st: Stats, thickness: number, blade: string): Check[] {
  const out: Check[] = []
  const minStrip = Math.max(1 / 16, thickness / 3)
  if (Number.isFinite(st.thinnest)) out.push(st.thinnest + 1e-9 >= minStrip
    ? { ok: true, text: `Thinnest wood left is ${inchText(st.thinnest)}, strong enough in ${inchText(thickness)} stock.` }
    : { ok: false, text: `Some wood left between cuts is only ${inchText(st.thinnest)} wide. In ${inchText(thickness)} stock keep strips at least ${inchText(minStrip)}, or it may snap. Make the pattern bigger or the cuts smaller.` })
  const r = BLADE_TURN.find(b => b[0] === blade)?.[1] ?? 3 / 32
  if (Number.isFinite(st.tightest)) out.push(st.tightest + 1e-9 >= r
    ? { ok: true, text: `Tightest curve (${inchText(st.tightest)} radius) is fine for a ${blade} blade.` }
    : { ok: false, text: `The tightest curve has a ${inchText(st.tightest)} radius, tighter than a ${blade} blade turns cleanly (${inchText(r)}). Use a smaller blade, or make the pattern bigger.` })
  if (st.corners) out.push({ ok: true, text: `${st.corners} sharp corner${st.corners === 1 ? '' : 's'}: cut into each one, back out, and come in from the other side (or turn in the waste with a loop).` })
  return out
}

/** Inches to the nearest 1/64", in plain text. */
export function inchText(x: number): string {
  const n = Math.round(x * 64), whole = Math.floor(n / 64), rest = n % 64
  if (!rest) return `${whole}"`
  let num = rest, den = 64
  while (num % 2 === 0) { num /= 2; den /= 2 }
  return whole ? `${whole}-${num}/${den}"` : `${num}/${den}"`
}

/** Rough cutting time, minutes: cut length at a feed speed that slows with thickness, plus a minute per inside cut. */
export function cutMinutes(st: Stats, thickness: number): number {
  const feed = 3 / Math.pow(Math.max(thickness, 1 / 16), 0.6) // inches a minute: about 7 at 1/4", 3.6 at 3/4"
  return st.cutLength / feed + st.insideCuts * 1 + st.corners * 0.1
}

/** SVG text of a shape at true size (inches), for a laser cutter or a printer. */
export function toSvg(s: Shape, name: string): string {
  const b = bounds(s), pad = 0.25
  const W = b.maxX - b.minX + 2 * pad, H = b.maxY - b.minY + 2 * pad
  const X = (p: Pt) => (p.x - b.minX + pad).toFixed(4), Y = (p: Pt) => (b.maxY - p.y + pad).toFixed(4)
  const d = (l: Pt[], closed: boolean) => l.map((p, i) => `${i ? 'L' : 'M'}${X(p)} ${Y(p)}`).join(' ') + (closed ? ' Z' : '')
  const paths = [
    ...s.outline.map(l => `<path d="${d(l, true)}" fill="none" stroke="#000" stroke-width="0.01"/>`),
    ...s.holes.map(l => `<path d="${d(l, true)}" fill="none" stroke="#c00" stroke-width="0.01"/>`),
    ...s.lines.map(l => `<path d="${d(l, false)}" fill="none" stroke="#000" stroke-width="0.01"/>`),
    ...s.drills.map(h => `<circle cx="${X(h.at)}" cy="${Y(h.at)}" r="${(h.d / 2).toFixed(4)}" fill="none" stroke="#00c" stroke-width="0.01"/>`)
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W.toFixed(3)}in" height="${H.toFixed(3)}in" viewBox="0 0 ${W.toFixed(4)} ${H.toFixed(4)}">\n<title>${name.replace(/[<&]/g, '')}</title>\n${paths.join('\n')}\n</svg>\n`
}

/** DXF (R12, inches) with outside cuts, inside cuts and drill holes on their own layers. */
export function toDxf(s: Shape): string {
  const out: string[] = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '1', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES']
  const poly = (l: Pt[], layer: string, closed: boolean) => {
    out.push('0', 'POLYLINE', '8', layer, '66', '1', '70', closed ? '1' : '0')
    for (const p of l) out.push('0', 'VERTEX', '8', layer, '10', p.x.toFixed(4), '20', p.y.toFixed(4))
    out.push('0', 'SEQEND', '8', layer)
  }
  s.outline.forEach(l => poly(l, 'OUTLINE', true)); s.holes.forEach(l => poly(l, 'INSIDE', true)); s.lines.forEach(l => poly(l, 'CUTS', false))
  for (const h of s.drills) out.push('0', 'CIRCLE', '8', 'DRILL', '10', h.at.x.toFixed(4), '20', h.at.y.toFixed(4), '40', (h.d / 2).toFixed(4))
  out.push('0', 'ENDSEC', '0', 'EOF')
  return out.join('\n') + '\n'
}
