// CNC router toolpaths from a design: each flat part laid on a sheet, with its holes drilled, its pockets and
// grooves cleared, its inside cut-outs and its outline cut, in passes, with small tabs holding parts in the sheet.
// Everything is in inches. The plan here is pure data; gcode.ts writes it out and preview.ts draws it.
import ClipperLib from 'clipper-lib'
import { cutGeometry, type Cut } from '../model/joints'
import { outlinePolygons } from '../model/shaped'
import type { Board, Project } from '../model/types'
import { formatInches } from '../model/units'

export type Pt = { x: number; y: number }

export type CncSettings = {
  /** Flat-end bit diameter. */
  bit: number
  /** How deep each pass goes. */
  passDepth: number
  /** Cutting speed and plunging speed, inches a minute. */
  feed: number
  plunge: number
  /** Spindle speed (ignored by routers with a dial). */
  rpm: number
  /** Height to move over the sheet at. */
  safeZ: number
  /** How far the last pass goes into the spoilboard, so parts come free. */
  overcut: number
  /** How far apart pocket rings are, as a share of the bit. */
  stepover: number
  tabs: boolean
  tabWidth: number
  tabHeight: number
  /** Sheet size: X runs along its length, Y across its width. */
  sheetLength: number
  sheetWidth: number
  /** Clear border kept round the sheet's edge. */
  margin: number
}

export const CNC_DEFAULTS: CncSettings = {
  bit: 0.25, passDepth: 0.125, feed: 80, plunge: 25, rpm: 18000, safeZ: 0.25, overcut: 0.02, stepover: 0.4,
  tabs: true, tabWidth: 0.375, tabHeight: 0.125, sheetLength: 96, sheetWidth: 48, margin: 0.5
}

/** One cutting job. Loops are closed, already offset for the bit, and turned for a conventional cut. */
export type Op =
  | { kind: 'drill'; at: Pt; depth: number }
  | { kind: 'pocket'; depth: number; rings: Pt[][] }
  | { kind: 'inside'; depth: number; loops: Pt[][] }
  | { kind: 'outline'; depth: number; loops: Pt[][]; tabs: boolean }

/** A part ready to cut, in its own flat coordinates: length along x (0..length), width along y (0..width). */
export type PartPlan = { boardId: string; name: string; length: number; width: number; thickness: number; shape: Pt[][]; ops: Op[]; notes: string[] }
export type Placed = { part: PartPlan; x: number; y: number }
export type SheetPlan = { woodId: string; material: string; thickness: number; length: number; width: number; parts: Placed[] }
export type CncPlan = { sheets: SheetPlan[]; skipped: { name: string; why: string }[]; notes: string[] }

// ─── Geometry helpers (Clipper works in whole numbers, so inches are scaled) ────────────────────────────────

const SCALE = 10000
const EPS = 1e-4
type IntPath = ClipperLib.IntPoint[]
const toPaths = (loops: Pt[][]): IntPath[] => loops.map(l => l.map(p => ({ X: Math.round(p.x * SCALE), Y: Math.round(p.y * SCALE) })))
const fromPaths = (paths: IntPath[]): Pt[][] => paths.map(path => path.map(p => ({ x: p.X / SCALE, y: p.Y / SCALE }))).filter(l => l.length >= 3)

/** Grows (or, negative, shrinks) shapes by `delta`, rounding the corners the way a round bit does. */
function inflate(loops: Pt[][], delta: number): Pt[][] {
  if (!loops.length) return []
  const off = new ClipperLib.ClipperOffset(2, 0.0005 * SCALE)
  off.AddPaths(toPaths(loops), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon)
  const out: IntPath[] = []
  off.Execute(out, delta * SCALE)
  return fromPaths(out)
}
function clip(type: ClipperLib.ClipType, a: Pt[][], b: Pt[][]): Pt[][] {
  const c = new ClipperLib.Clipper()
  c.AddPaths(toPaths(a), ClipperLib.PolyType.ptSubject, true)
  if (b.length) c.AddPaths(toPaths(b), ClipperLib.PolyType.ptClip, true)
  const out: IntPath[] = []
  c.Execute(type, out, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero)
  return fromPaths(out)
}
const union = (loops: Pt[][]) => (loops.length ? clip(ClipperLib.ClipType.ctUnion, loops, []) : [])
const minus = (a: Pt[][], b: Pt[][]) => (b.length && a.length ? clip(ClipperLib.ClipType.ctDifference, a, b) : a)

/** Twice the signed area: positive when the loop runs counter-clockwise (x right, y up). */
export function signedArea(l: Pt[]): number {
  let a = 0
  for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length]; a += p.x * q.y - q.x * p.y }
  return a / 2
}
const turned = (l: Pt[], ccw: boolean) => ((signedArea(l) > 0) === ccw ? l : [...l].reverse())
export const loopLength = (l: Pt[]) => l.reduce((s, p, i) => s + Math.hypot(l[(i + 1) % l.length].x - p.x, l[(i + 1) % l.length].y - p.y), 0)

function circle(c: Pt, r: number, n = 64): Pt[] {
  return Array.from({ length: n }, (_, i) => ({ x: c.x + r * Math.cos((2 * Math.PI * i) / n), y: c.y + r * Math.sin((2 * Math.PI * i) / n) }))
}
const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]

/**
 * Clearing a region: rings from the middle out, each a bit's step from the last, the outside ring touching the
 * wall. A slot exactly as wide as the bit still gets one pass down its middle.
 */
export function pocketRings(region: Pt[][], bit: number, stepover: number): Pt[][] {
  const r = bit / 2
  const step = Math.max(0.01, bit * stepover)
  const rings: Pt[][][] = []
  for (let k = 0; k < 500; k++) {
    const ring = inflate(region, -(k === 0 ? r - 0.002 : r + k * step))
    if (!ring.length) break
    rings.push(ring)
  }
  // Inside walls: conventional cut runs clockwise (material on the left of the bit, spindle turning clockwise).
  return rings.reverse().flat().map(l => turned(l, false))
}

// ─── One part ───────────────────────────────────────────────────────────────────────────────────────────────

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** The part's top-face outline in board coordinates (u across the width, v along the length), with face miters. */
function outerShape(p: Project, b: Board): { outer: Pt[]; holes: Pt[][] } {
  const shaped = outlinePolygons(p, b)
  if (shaped) return { outer: shaped.outer.map(q => ({ x: q.x, y: q.y })), holes: shaped.holes.map(h => h.map(q => ({ x: q.x, y: q.y }))) }
  const w = b.width, l = b.length
  // A miter across the face: positive puts the short point on the +x (u = width) edge.
  const s = Math.tan((b.endCuts.start.miter * Math.PI) / 180) * w
  const e = Math.tan((b.endCuts.end.miter * Math.PI) / 180) * w
  const a0 = Math.max(0, -s), a1 = Math.max(0, s), b0 = Math.max(0, -e), b1 = Math.max(0, e)
  return { outer: [{ x: 0, y: a0 }, { x: w, y: a1 }, { x: w, y: l - b1 }, { x: 0, y: l - b0 }], holes: [] }
}

/** Builds the cuts for one part, or says why it can't be cut flat. */
/** The same cut seen with the board turned over end-to-end round its length: u → width − u, z → thickness − z. */
function flipCut(c: Cut, w: number, t: number): Cut {
  switch (c.kind) {
    case 'dado': case 'rabbet': case 'pocket':
      return { ...c, min: { x: w - c.max.x, y: c.min.y, z: t - c.max.z }, max: { x: w - c.min.x, y: c.max.y, z: t - c.min.z } }
    case 'prism':
      return c.axis === 'z' ? { ...c, from: t - c.to, to: t - c.from, poly: c.poly.map(([x, y]) => [w - x, y] as [number, number]).reverse() } : c
    case 'bore':
      return c.axis === 'z' ? { ...c, dir: c.dir === 1 ? -1 : 1, center: { x: w - c.center.x, y: c.center.y, z: t - c.center.z } } : c
    case 'hole':
      return { ...c, center: { x: w - c.center.x, y: c.center.y, z: t - (c.center.z + c.depth) } }
    default:
      return c
  }
}

export function planPart(p: Project, b: Board, s: CncSettings, cuts: Cut[] = cutGeometry(p).filter(c => c.boardId === b.id)): PartPlan | { error: string } {
  if (b.turning) return { error: 'a turned leg is made on the lathe' }
  const t = b.thickness, w = b.width, l = b.length
  if (!(t > 0 && w > 0 && l > 0)) return { error: 'it has no size' }
  const r = s.bit / 2
  const notes: string[] = []
  const counts = { flip: 0, edge: 0, small: 0, angle: 0 }
  const top = (z: number) => z >= t - EPS
  const bottom = (z: number) => z <= EPS

  // Cut from whichever face has more of the work on it; a part cut upside down is seen mirrored.
  const faceOf = (c: Cut): 'top' | 'bottom' | null => {
    if (c.kind === 'dado' || c.kind === 'rabbet' || c.kind === 'pocket') return top(c.max.z) && bottom(c.min.z) ? null : top(c.max.z) ? 'top' : bottom(c.min.z) ? 'bottom' : null
    if (c.kind === 'prism' && c.axis === 'z') return top(c.to) && bottom(c.from) ? null : top(c.to) ? 'top' : 'bottom'
    if (c.kind === 'bore' && c.axis === 'z') return c.dir === -1 ? 'top' : 'bottom'
    if (c.kind === 'hole') return c.depth >= t - EPS ? null : top(c.center.z + c.depth) ? 'top' : 'bottom'
    return null
  }
  const faces = cuts.map(faceOf)
  const flipped = faces.filter(f => f === 'bottom').length > faces.filter(f => f === 'top').length
  if (flipped) {
    notes.push('Cut upside down (its show face is underneath), so its cuts face up.')
    cuts = cuts.map(c => flipCut(c, w, t))
  }
  const base = outerShape(p, b)
  const shape = flipped ? { outer: [...base.outer].reverse().map(q => ({ x: w - q.x, y: q.y })), holes: base.holes.map(h => [...h].reverse().map(q => ({ x: w - q.x, y: q.y }))) } : base
  let outer: Pt[][] = [shape.outer]
  const through: Pt[][] = [...shape.holes]
  const pockets: { region: Pt[][]; depth: number }[] = []
  const drills: { at: Pt; depth: number }[] = []

  /** A box seen from the top face; edges on the part's edge reach past it so the bit cleans them out. */
  const boxRegion = (u0: number, v0: number, u1: number, v1: number): Pt[] => {
    const reach = r + 0.02
    const a = Math.max(0, u0), c = Math.min(w, u1), d0 = Math.max(0, v0), d1 = Math.min(l, v1)
    return rect(a <= EPS ? -reach : a, d0 <= EPS ? -reach : d0, c >= w - EPS ? w + reach : c, d1 >= l - EPS ? l + reach : d1)
  }
  const hole = (c: Pt, d: number, depth: number | null) => {
    if (d < s.bit - 0.005) { counts.small++; return }
    if (d <= s.bit + 0.01) { drills.push({ at: c, depth: depth ?? t + s.overcut }); return }
    const ring = circle(c, d / 2)
    if (depth === null) through.push(ring)
    else pockets.push({ region: [ring], depth })
  }

  for (const c of cuts) {
    switch (c.kind) {
      case 'dado': case 'rabbet': case 'pocket': {
        const lo = c.min.z, hi = c.max.z
        if (c.max.x - c.min.x < EPS || c.max.y - c.min.y < EPS) break
        if (top(hi) && bottom(lo)) outer = minus(outer, [rect(c.min.x, c.min.y, c.max.x, c.max.y)])
        else if (top(hi)) pockets.push({ region: [boxRegion(c.min.x, c.min.y, c.max.x, c.max.y)], depth: t - lo })
        else if (bottom(lo)) counts.flip++
        else counts.edge++
        break
      }
      case 'prism':
        if (c.axis !== 'z') { counts.edge++; break }
        if (top(c.to) && bottom(c.from)) outer = minus(outer, [c.poly.map(([x, y]) => ({ x, y }))])
        else if (top(c.to)) pockets.push({ region: [c.poly.map(([x, y]) => ({ x, y }))], depth: t - c.from })
        else counts.flip++
        break
      case 'bore':
        if (c.axis !== 'z') { counts.edge++; break }
        if (c.dir === -1 && top(c.center.z)) hole({ x: c.center.x, y: c.center.y }, c.diameter, c.depth >= t - EPS ? null : c.depth)
        else counts.flip++
        break
      case 'hole':
        if (c.depth >= t - EPS) hole({ x: c.center.x, y: c.center.y }, c.diameter, null)
        else if (top(c.center.z + c.depth)) hole({ x: c.center.x, y: c.center.y }, c.diameter, c.depth)
        else counts.flip++
        break
      case 'miter': case 'bevel': case 'taper':
        // A miter straight through the face is part of the outline; anything tilted through the thickness isn't.
        if (!(c.kind === 'miter' && Math.abs(c.plane.normal.z) < 1e-6)) counts.angle++
        break
      case 'profile':
        break
      default:
        counts.edge++
    }
  }
  if (b.edges?.length) notes.push('Router edge profiles are cut by hand after.')
  if (counts.flip) notes.push(`${plural(counts.flip, 'cut')} on the bottom face: turn the part over and cut ${counts.flip === 1 ? 'it' : 'them'} by hand.`)
  if (counts.edge) notes.push(`${plural(counts.edge, 'cut')} into an edge or end (joinery, dowel holes): do ${counts.edge === 1 ? 'it' : 'these'} by hand or on the router table.`)
  if (counts.small) notes.push(`${plural(counts.small, 'hole')} smaller than the ${formatInches(s.bit)} bit: drill by hand.`)
  if (counts.angle) notes.push('Bevels and angled cuts are made by hand after; the outline is cut square.')

  // Board coordinates (u across, v along) → flat (x along the length, y across), the same turn the DXF uses.
  const F = (q: Pt): Pt => ({ x: q.y, y: w - q.x })
  const flat = (loops: Pt[][]) => loops.map(lp => lp.map(F))
  // A cut that went right through the middle leaves a hole in the outline: that's cut from inside too.
  const merged = flat(union(outer))
  const outerFlat = merged.filter(lp => signedArea(lp) > 0)
  if (!outerFlat.length) return { error: 'nothing is left of it after its cuts' }
  const middles = merged.filter(lp => signedArea(lp) < 0).map(lp => [...lp].reverse())
  const ops: Op[] = []
  for (const d of drills) ops.push({ kind: 'drill', at: F(d.at), depth: d.depth })
  for (const pk of pockets) {
    const rings = pocketRings(flat(pk.region), s.bit, s.stepover)
    if (rings.length) ops.push({ kind: 'pocket', depth: Math.min(pk.depth, t), rings })
    else notes.push('A pocket narrower than the bit was left out.')
  }
  const insideRegion = union([...flat(through), ...middles])
  if (insideRegion.length) {
    const loops = inflate(insideRegion, -r).map(lp => turned(lp, false))
    if (loops.length) ops.push({ kind: 'inside', depth: t + s.overcut, loops })
    else notes.push('A cut-out narrower than the bit was left out.')
  }
  // Outside walls: conventional cut runs counter-clockwise.
  const outlineLoops = inflate(outerFlat, r).filter(lp => signedArea(lp) > 0).map(lp => turned(lp, true))
  ops.push({ kind: 'outline', depth: t + s.overcut, loops: outlineLoops, tabs: s.tabs })
  return { boardId: b.id, name: b.name, length: l, width: w, thickness: t, shape: minus(outerFlat, insideRegion), ops, notes }
}

// ─── Laying parts on sheets ─────────────────────────────────────────────────────────────────────────────────

/** Puts the parts (all one material) in rows across sheets, a bit's width plus a little apart, grain along the sheet. */
export function nest(parts: PartPlan[], s: CncSettings): { sheets: Placed[][]; tooBig: PartPlan[] } {
  const gap = s.bit * 2 + 0.25
  const usableX = s.sheetLength - 2 * s.margin, usableY = s.sheetWidth - 2 * s.margin
  const tooBig = parts.filter(p => p.length > usableX + EPS || p.width > usableY + EPS)
  const fit = parts.filter(p => !tooBig.includes(p)).sort((a, b) => b.width - a.width || b.length - a.length)
  const sheets: Placed[][] = []
  let sheet: Placed[] = [], x = 0, y = 0, rowH = 0
  for (const p of fit) {
    if (x > 0 && x + p.length > usableX + EPS) { x = 0; y += rowH + gap; rowH = 0 }
    if (y + p.width > usableY + EPS) { sheets.push(sheet); sheet = []; x = 0; y = 0; rowH = 0 }
    sheet.push({ part: p, x: s.margin + x, y: s.margin + y })
    x += p.length + gap
    rowH = Math.max(rowH, p.width)
  }
  if (sheet.length) sheets.push(sheet)
  return { sheets, tooBig }
}

/** Every flat part (or the chosen ones), grouped by material and thickness, laid on sheets. */
export function cncPlan(p: Project, s: CncSettings, ids?: string[]): CncPlan {
  const all = cutGeometry(p)
  const boards = ids ? p.boards.filter(b => ids.includes(b.id)) : p.boards
  const skipped: CncPlan['skipped'] = []
  const groups = new Map<string, PartPlan[]>()
  for (const b of boards) {
    const r = planPart(p, b, s, all.filter(c => c.boardId === b.id))
    if ('error' in r) { skipped.push({ name: b.name, why: r.error }); continue }
    const key = `${b.woodId}|${b.thickness}`
    groups.set(key, [...(groups.get(key) ?? []), r])
  }
  const sheets: SheetPlan[] = []
  for (const [key, parts] of groups) {
    const [woodId, th] = key.split('|')
    const wood = p.woods.find(w => w.id === woodId)
    const material = wood?.name ?? 'Wood'
    const r = nest(parts, s)
    for (const tb of r.tooBig) skipped.push({ name: tb.name, why: `it is bigger than the ${formatInches(s.sheetWidth)} × ${formatInches(s.sheetLength)} sheet` })
    for (const placed of r.sheets) sheets.push({ woodId, material, thickness: Number(th), length: s.sheetLength, width: s.sheetWidth, parts: placed })
  }
  const notes = [...new Set(sheets.flatMap(sh => sh.parts.flatMap(pp => pp.part.notes.map(n => `${pp.part.name}: ${n}`))))]
  return { sheets, skipped, notes }
}
