// Reading a drawing as the front of a piece of furniture, so it can become a 3D project and its blueprints.
//
// Two ways of drawing both work:
// - Boards at their real thickness: each thin rectangle (2" or less across) is a board seen on its edge. Bigger
//   rectangles are the openings between boards, or panels (a door, a back) if you say so.
// - Plain lines: when nothing is drawn at a real thickness, every straight line is a board of the chosen stock
//   thickness, laid on the inside of the drawing's outline (a rectangle with lines across it is a case with
//   shelves).
// Only level and upright straight lines count; curves and slanted lines are left out (and counted).
import { pointOf } from './geometry'
import type { Sketch } from './types'
import type { DraftPlan, PlanPart } from '../smart/plan'

export const THIN = 2
const Q = 1 / 64
const snap = (v: number) => Math.round(v / Q) * Q
const near = (a: number, b: number) => Math.abs(a - b) < Q / 2

export type PieceKind = 'board' | 'opening' | 'door' | 'back'
export type Piece = {
  id: string
  /** Where it sits in the front view (inches; y up). */
  x0: number; y0: number; x1: number; y1: number
  kind: PieceKind
  /** A board drawn as a plain line (its thickness is the stock's). */
  fromLine?: boolean
  name: string
}
export type FrontView = { pieces: Piece[]; style: 'thickness' | 'lines' | 'empty'; skipped: number }

type Seg = { id: string; h: boolean; c: number; lo: number; hi: number } // h: level (c = y), else upright (c = x)

function segments(sk: Sketch): { segs: Seg[]; skipped: number } {
  const segs: Seg[] = []
  let skipped = 0
  for (const e of sk.entities) {
    if (e.kind === 'text' || ('construction' in e && e.construction)) continue
    if (e.kind !== 'line') { skipped++; continue }
    const a = pointOf(sk, e.a), b = pointOf(sk, e.b)
    const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y)
    if (Math.hypot(dx, dy) < Q) continue
    if (dy <= dx * 0.02) segs.push({ id: e.id, h: true, c: snap((a.y + b.y) / 2), lo: snap(Math.min(a.x, b.x)), hi: snap(Math.max(a.x, b.x)) })
    else if (dx <= dy * 0.02) segs.push({ id: e.id, h: false, c: snap((a.x + b.x) / 2), lo: snap(Math.min(a.y, b.y)), hi: snap(Math.max(a.y, b.y)) })
    else skipped++
  }
  return { segs, skipped }
}

/** Is the segment of the given direction at c covering lo..hi fully drawn (by one or more lines)? */
function covered(segs: Seg[], h: boolean, c: number, lo: number, hi: number): boolean {
  const runs = segs.filter(s => s.h === h && near(s.c, c) && s.hi > lo + Q / 2 && s.lo < hi - Q / 2).sort((a, b) => a.lo - b.lo)
  let at = lo
  for (const r of runs) { if (r.lo > at + Q / 2) return false; at = Math.max(at, r.hi); if (at >= hi - Q / 2) return true }
  return at >= hi - Q / 2
}

/**
 * The closed rectangles the lines make, smallest first: every rectangle on the grid of drawn x and y positions
 * whose four sides are drawn and which no drawn line crosses inside (so a case with a shelf line is two
 * openings, not one).
 */
export function rectangles(segs: Seg[]): { x0: number; y0: number; x1: number; y1: number }[] {
  const xs = [...new Set(segs.flatMap(s => (s.h ? [s.lo, s.hi] : [s.c])))].sort((a, b) => a - b)
  const ys = [...new Set(segs.flatMap(s => (s.h ? [s.c] : [s.lo, s.hi])))].sort((a, b) => a - b)
  const out: { x0: number; y0: number; x1: number; y1: number }[] = []
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) {
    const x0 = xs[i], x1 = xs[j]
    if (!segs.some(s => !s.h && near(s.c, x0)) || !segs.some(s => !s.h && near(s.c, x1))) continue
    for (let k = 0; k < ys.length; k++) for (let l = k + 1; l < ys.length; l++) {
      const y0 = ys[k], y1 = ys[l]
      if (!covered(segs, true, y0, x0, x1) || !covered(segs, true, y1, x0, x1) || !covered(segs, false, x0, y0, y1) || !covered(segs, false, x1, y0, y1)) continue
      // Nothing drawn across the inside.
      const inside = segs.some(s => s.h
        ? s.c > y0 + Q / 2 && s.c < y1 - Q / 2 && s.hi > x0 + Q / 2 && s.lo < x1 - Q / 2
        : s.c > x0 + Q / 2 && s.c < x1 - Q / 2 && s.hi > y0 + Q / 2 && s.lo < y1 - Q / 2)
      if (!inside) out.push({ x0, y0, x1, y1 })
      break // A taller rectangle from the same bottom would contain this one's top line.
    }
  }
  return out
}

/** Reads the drawing as a front view (see the top of this file). `stock` is the thickness of boards drawn as lines. */
export function readFrontView(sk: Sketch, stock = 0.75): FrontView {
  const { segs, skipped } = segments(sk)
  if (!segs.length) return { pieces: [], style: 'empty', skipped }
  const rects = rectangles(segs)
  const thin = rects.filter(r => Math.min(r.x1 - r.x0, r.y1 - r.y0) <= THIN)
  const pieces: Piece[] = []
  if (thin.length) {
    rects.forEach((r, i) => pieces.push({ id: `r${i}`, ...r, kind: Math.min(r.x1 - r.x0, r.y1 - r.y0) <= THIN ? 'board' : rects.length === 1 ? 'door' : 'opening', name: '' }))
    return { pieces: name(pieces), style: 'thickness', skipped }
  }
  // Plain lines: each becomes a board on the inside of the outline.
  const X0 = Math.min(...segs.map(s => (s.h ? s.lo : s.c))), X1 = Math.max(...segs.map(s => (s.h ? s.hi : s.c)))
  const Y0 = Math.min(...segs.map(s => (s.h ? s.c : s.lo))), Y1 = Math.max(...segs.map(s => (s.h ? s.c : s.hi)))
  const ups = segs.filter(s => !s.h)
  for (const s of ups) {
    const x0 = s.c - (s.c > (X0 + X1) / 2 ? stock : 0)
    pieces.push({ id: s.id, x0: snap(x0), x1: snap(x0 + stock), y0: s.lo, y1: s.hi, kind: 'board', fromLine: true, name: '' })
  }
  for (const s of segs.filter(t => t.h)) {
    const y0 = s.c - (s.c > (Y0 + Y1) / 2 ? stock : 0)
    // Between the uprights it touches: shortened by their thickness at that end.
    const touches = (x: number) => ups.some(u => near(u.c, x) && u.lo <= s.c + Q && u.hi >= s.c - Q)
    let lo = s.lo, hi = s.hi
    if (touches(lo)) lo += lo > (X0 + X1) / 2 ? -stock : stock
    if (touches(hi)) hi += hi > (X0 + X1) / 2 ? -stock : stock
    if (hi - lo > Q) pieces.push({ id: s.id, x0: snap(lo), x1: snap(hi), y0: snap(y0), y1: snap(y0 + stock), kind: 'board', fromLine: true, name: '' })
  }
  return { pieces: name(pieces), style: 'lines', skipped }
}

/** Plain names: Sides at the ends, Dividers between; Top, Bottom and Shelves; Doors, Backs and Openings. */
function name(pieces: Piece[]): Piece[] {
  const boards = pieces.filter(p => p.kind === 'board')
  const up = (p: Piece) => p.y1 - p.y0 >= p.x1 - p.x0
  const minX = Math.min(...boards.map(p => p.x0)), maxX = Math.max(...boards.map(p => p.x1))
  const minY = Math.min(...boards.map(p => p.y0)), maxY = Math.max(...boards.map(p => p.y1))
  const count: Record<string, number> = {}
  const label = (base: string) => { count[base] = (count[base] ?? 0) + 1; return count[base] > 1 ? `${base} ${count[base]}` : base }
  const sorted = [...pieces].sort((a, b) => b.y1 - a.y1 || a.x0 - b.x0)
  const names = new Map<string, string>()
  for (const p of sorted) {
    let base: string
    if (p.kind === 'opening') base = 'Opening'
    else if (p.kind === 'door') base = 'Door'
    else if (p.kind === 'back') base = 'Back'
    else if (up(p)) base = near(p.x0, minX) || near(p.x1, maxX) ? 'Side' : 'Divider'
    else base = near(p.y1, maxY) ? 'Top' : near(p.y0, minY) ? 'Bottom' : 'Shelf'
    names.set(p.id, base)
  }
  return [...pieces].sort((a, b) => b.y1 - a.y1 || a.x0 - b.x0).map(p => ({ ...p, name: label(names.get(p.id)!) }))
}

/**
 * The parts of the piece, `depth` deep (front to back). Boards seen on edge run the full depth; doors sit in
 * front, 3/4" thick; backs sit behind, 1/4" thick; openings are left empty. The lowest point of the drawing is
 * the floor, its left edge x = 0.
 */
export function frontViewToPlan(name: string, pieces: Piece[], depth: number, stock = 0.75): DraftPlan {
  const used = pieces.filter(p => p.kind !== 'opening')
  const ox = Math.min(...used.map(p => p.x0)), oz = Math.min(...used.map(p => p.y0))
  const parts: PlanPart[] = used.map(p => {
    const w = p.x1 - p.x0, h = p.y1 - p.y0, x = p.x0 - ox, z = p.y0 - oz
    if (p.kind === 'door') return { name: p.name, width: h, length: w, thickness: 0.75, x, y: -0.75, z, lies: 'wall-x' }
    if (p.kind === 'back') return { name: p.name, width: h, length: w, thickness: 0.25, x, y: depth, z, lies: 'wall-x' }
    const t = p.fromLine ? stock : Math.min(w, h)
    return h >= w
      ? { name: p.name, width: depth, length: h, thickness: t, x, y: 0, z, lies: 'upright-y' }
      : { name: p.name, width: depth, length: w, thickness: t, x, y: 0, z, lies: 'flat-x' }
  })
  const steps = [
    'Check every part against your drawing, and the depth.',
    'Cut the parts to the sizes in the cut list.',
    'Join the sides, top and bottom first, then fit the shelves and dividers.',
    ...(used.some(p => p.kind === 'back') ? ['Square the case and fit the back.'] : []),
    ...(used.some(p => p.kind === 'door') ? ['Hang the doors last.'] : [])
  ]
  return { name, parts, steps }
}
