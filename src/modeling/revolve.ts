// Revolve: a half-profile drawn on a plane, spun around its straight left edge (the centreline), becomes a turned
// part — a square blank with the app's existing turning (profile drawing, caliper stations, turning sheet).
import { localAxes } from '../model/geometry'
import { newId } from '../model/ids'
import type { OpError } from '../model/ops'
import { addBoard } from '../model/ops'
import { addSketch } from '../model/shaped'
import type { Project } from '../model/types'
import { snap64 } from '../model/units'
import { topEnd } from '../shaping/topEnd'
import { newSketch, type Pt, type SketchEntity } from '../sketch/types'
import { arcCircle, outlineBounds } from './arcs'
import { boardForBox, planeToWorld, type Profile, type WorkPlane } from './core'

const TOL = 1 / 64

/**
 * The side of the square blank to turn a piece whose widest point is `maxDiameter` across.
 *
 * TODO(Adam): this is a woodworking call, so it's yours. Things to weigh:
 * - Allowance: how much bigger than the finished diameter the blank should be, so the roughing gouge
 *   cleans up to round everywhere (the app's ready-made styles leave 1/16"; many turners want 1/8"–1/4").
 * - Stock: whether to round up to a size you can buy or mill (1-1/2" for a 2x2, 1-3/4" for 8/4,
 *   2-1/2" for 12/4 …) or leave it at the exact size and let the cut list say "glue up".
 * Return the blank's side in inches. It must be at least `maxDiameter`.
 */
export function blankSideFor(maxDiameter: number): number {
  return maxDiameter
}

type Edge = { a: Pt; b: Pt; bulge: number }

/** The profile's edges, in drawing order. */
function edgesOf(profile: Profile): Edge[] {
  const pts = profile.kind === 'rect'
    ? [profile.a, { x: profile.b.x, y: profile.a.y }, profile.b, { x: profile.a.x, y: profile.b.y }]
    : profile.kind === 'poly' ? profile.pts : []
  const bulges = profile.kind === 'poly' ? profile.bulges ?? [] : []
  return pts.map((a, i) => ({ a, b: pts[(i + 1) % pts.length], bulge: bulges[i] ?? 0 }))
}

export type RevolveResult = { project: Project; id: string }

/**
 * Spins a closed half-profile around its straight left edge into a turned part. The left edge must be one straight
 * upright line the full height of the shape (the centreline); every other point is how far the wood reaches out
 * from it.
 */
export function revolveProfile(p: Project, pl: WorkPlane, profile: Profile, woodId: string, name: string): RevolveResult | OpError {
  if (profile.kind === 'circle') return { error: 'Revolve needs half the shape: draw one side of it with Outline, with its left edge on the centreline' }
  const edges = edgesOf(profile)
  const pts = edges.map(e => e.a)
  const bulges = edges.map(e => e.bulge)
  const { minX, minY, maxX, maxY } = outlineBounds(pts, bulges)
  const length = snap64(maxY - minY)
  if (length < 1) return { error: 'Draw the turning at least 1" long' }
  // The centreline: one straight edge running the full height along the left side.
  const axisAt = edges.findIndex(e => !e.bulge && Math.abs(e.a.x - minX) < TOL && Math.abs(e.b.x - minX) < TOL && Math.abs(Math.abs(e.a.y - e.b.y) - (maxY - minY)) < TOL)
  if (axisAt < 0) return { error: 'Revolve spins the shape around its left edge: make that edge one straight upright line the full height of the shape' }
  // The rest, starting after the centreline: an end, the outside, the other end.
  let chain = [...edges.slice(axisAt + 1), ...edges.slice(0, axisAt)]
  const flat = (e: Edge, y: number) => !e.bulge && Math.abs(e.a.y - y) < TOL && Math.abs(e.b.y - y) < TOL
  const atEnd = (e: Edge) => flat(e, maxY) || flat(e, minY)
  while (chain.length && atEnd(chain[0])) chain = chain.slice(1)
  while (chain.length && atEnd(chain[chain.length - 1])) chain = chain.slice(0, -1)
  if (!chain.length) return { error: 'Nothing to turn: draw the outside of the shape to the right of the centreline' }
  const maxR = maxX - minX
  if (maxR < 1 / 16) return { error: 'Draw the outside of the shape to the right of the centreline' }
  const ends = [chain[0].a, chain[chain.length - 1].b]
  if (ends.some(q => q.x - minX < 1 / 32)) return { error: 'The turning comes to a point at an end; give both ends some width (a lathe needs wood at the centres)' }

  // The blank, centred on the centreline, standing along the plane's v (upright on the Front and Side walls).
  // Sizes are kept to 1/64": round the blank up, never down, so it always holds the turning.
  const side = Math.ceil(blankSideFor(2 * maxR) * 64 - 1e-9) / 64
  if (!(side >= 2 * maxR - 1e-9)) return { error: 'The blank must be at least as wide as the turning' }
  const lo = planeToWorld(pl, { x: minX - side / 2, y: minY }, -side / 2), hi = planeToWorld(pl, { x: minX + side / 2, y: maxY }, side / 2)
  const box = { min: { x: Math.min(lo.x, hi.x), y: Math.min(lo.y, hi.y), z: Math.min(lo.z, hi.z) }, max: { x: Math.max(lo.x, hi.x), y: Math.max(lo.y, hi.y), z: Math.max(lo.z, hi.z) } }
  const added = addBoard(p, { woodId, name, ...boardForBox(box) })
  if ('error' in added) return added
  const board = added.project.boards.find(b => b.id === added.id)!
  if (Math.abs(board.length - length) > TOL) return { error: 'Revolve needs the turning to be longer than it is wide' }

  // The turning profile: x = distance from the part's top end, y = radius.
  // Which end of the drawing (its high y end or its low one) is the part's top end. The part's start end is where
  // its position sits along its length axis.
  const la = localAxes(board).length
  const highEnd = planeToWorld(pl, { x: minX, y: maxY })
  const highIsStart = Math.abs(highEnd[la.axis] - board.position[la.axis]) < TOL
  const topIsHigh = topEnd(board) === 'start' ? highIsStart : !highIsStart
  const map = (q: Pt): Pt => ({ x: snap64(topIsHigh ? maxY - q.y : q.y - minY), y: q.x - minX })
  // (x, y) → (maxY − y, x) turns the drawing a quarter turn (arcs keep their direction); (y − minY, x) mirrors it.
  const mirrored = !topIsHigh
  const sk = newSketch(newId('k'), `${name} profile`, 'precise')
  const point = (q: Pt) => {
    const m = map(q)
    const hit = sk.points.find(o => Math.abs(o.x - m.x) < 1e-9 && Math.abs(o.y - m.y) < 1e-9)
    if (hit) return hit.id
    const id = newId('p')
    sk.points.push({ id, x: m.x, y: m.y })
    return id
  }
  for (const e of chain) {
    const a = point(e.a), b = point(e.b)
    if (!e.bulge) { sk.entities.push({ id: newId('s'), kind: 'line', a, b } as SketchEntity); continue }
    // The centre is exact (not snapped to 1/64"), so the arc stays true.
    const cq = map(arcCircle(e.a, e.b, e.bulge).c)
    const c = newId('p')
    sk.points.push({ id: c, x: topIsHigh ? maxY - arcCircle(e.a, e.b, e.bulge).c.y : arcCircle(e.a, e.b, e.bulge).c.y - minY, y: cq.y })
    const ccw = e.bulge > 0 !== mirrored
    sk.entities.push({ id: newId('s'), kind: 'arc', center: c, start: ccw ? a : b, end: ccw ? b : a } as SketchEntity)
  }
  // Guides, as on the ready-made styles: the centreline and the blank's edge.
  sk.points.push({ id: 'g1', x: 0, y: 0 }, { id: 'g2', x: length, y: 0 }, { id: 'g3', x: 0, y: side / 2 }, { id: 'g4', x: length, y: side / 2 })
  sk.entities.push({ id: 'centre', kind: 'line', a: 'g1', b: 'g2', construction: true }, { id: 'blank', kind: 'line', a: 'g3', b: 'g4', construction: true })
  const withSketch = addSketch(added.project, sk)
  const project = { ...withSketch, boards: withSketch.boards.map(b => (b.id === added.id ? { ...b, turning: { sketchId: sk.id, style: 'custom' as const, top: 0, bottom: 0, shoulder: 'crisp' as const } } : b)) }
  return { project, id: added.id }
}
