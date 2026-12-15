// Fusion-style solid steps on woodworking parts: cut a sketched shape into a part to any depth (a pocket, a notch,
// a hole, or all the way through), glue two parts into one piece (Join), and cut one part's shape out of another
// (Subtract, the way a shelf makes its own dado). Every result is still an ordinary part the cut list understands.
import polygonClipping from 'polygon-clipping'
import { isAxisAligned, localAxes, toLocal, toWorld, worldBox, type Axis } from '../model/geometry'
import { PRISM_UV } from '../model/joints'
import type { OpError } from '../model/ops'
import { outlinePolygons } from '../model/shaped'
import type { Board, FaceRef, ModelCut, Project, Vec3 } from '../model/types'
import { snap64 } from '../model/units'
import type { Pt } from '../sketch/types'
import { boardForBox, cutThrough, facePlane, FLOOR, FRONT, planeToWorld, profilePolygon, profileProblem, pullProfile, SIDE, worldToPlane, type Profile, type WorkPlane } from './core'

type Ring = [number, number][]
const clean = (n: number) => Math.round(n * 1e9) / 1e9 + 0
const AXES: Axis[] = ['x', 'y', 'z']
const LOCAL: Record<'width' | 'length' | 'thickness', Axis> = { width: 'x', length: 'y', thickness: 'z' }
const sizeOf = (b: Board) => ({ x: b.width, y: b.length, z: b.thickness })
const close = (r: Ring): Ring => [...r, r[0]]
const ringArea = (r: Ring) => Math.abs(r.reduce((s, a, i) => { const c = r[(i + 1) % r.length]; return s + a[0] * c[1] - c[0] * a[1] }, 0)) / 2
const polyArea = (mp: polygonClipping.MultiPolygon) => mp.reduce((s, poly) => s + poly.reduce((t, r, i) => t + (i ? -1 : 1) * ringArea(r as Ring), 0), 0)

/** The board-local axis that points along a world axis. */
function localAxisAlong(b: Board, world: Axis): Axis {
  const ax = localAxes(b)
  const k = (['width', 'length', 'thickness'] as const).find(k => ax[k].axis === world)!
  return LOCAL[k]
}

/** A part's face shape (outline or rectangle) and its cut-outs, in its own x, y. */
function faceLoops(p: Project, b: Board): { outer: Pt[]; holes: Pt[][] } {
  const shape = outlinePolygons(p, b)
  return shape ?? { outer: [{ x: 0, y: 0 }, { x: b.width, y: 0 }, { x: b.width, y: b.length }, { x: 0, y: b.length }], holes: [] }
}

const squareSet = (b: Board, what: string): string | null =>
  !isAxisAligned(b) ? `${what} works on square-set parts only` : b.turning ? `${b.name} is turned, so ${what.toLowerCase()} can't change it` : null

/** True when a polygon (in a prism's two axes) covers some of the part's side it is cut into. */
function touches(poly: Ring, b: Board, axis: Axis): boolean {
  const [ua, va] = PRISM_UV[axis]
  const s = sizeOf(b)
  const side: Ring = [[0, 0], [s[ua], 0], [s[ua], s[va]], [0, s[va]]]
  return polyArea(polygonClipping.intersection([close(poly)], [close(side)])) > 1e-6
}

/** Moves a part's drilled holes and modeled cuts onto another part that fills the same spot (a rebuilt or joined part). */
export function carryFeatures(from: Board, to: Board): Pick<Board, 'holes' | 'modelCuts'> {
  const fromZ = localAxes(from).thickness, toAx = localAxes(to)
  const holes = from.holes.flatMap(h => {
    // Holes run through the thickness; they only carry over when both parts lie the same way.
    if (toAx.thickness.axis !== fromZ.axis) return []
    const c = toLocal(to, toWorld(from, { x: h.u, y: h.v, z: 0 }))
    const flip = toAx.thickness.sign !== fromZ.sign
    return [{ ...h, u: snap64(c.x), v: snap64(c.y), ...(h.face && flip ? { face: h.face === 'top' ? 'bottom' as const : 'top' as const } : {}) }]
  })
  const cuts = (from.modelCuts ?? []).map(m => {
    const [ua, va] = PRISM_UV[m.axis]
    const at = (u: number, v: number, w: number): Vec3 => toLocal(to, toWorld(from, { [ua]: u, [va]: v, [m.axis]: w } as unknown as Vec3))
    const worldDir = localAxes(from)[m.axis === 'x' ? 'width' : m.axis === 'y' ? 'length' : 'thickness'].axis
    const axis = localAxisAlong(to, worldDir)
    const [na, nb] = PRISM_UV[axis]
    const a = at(m.poly[0][0], m.poly[0][1], m.from), z = at(m.poly[0][0], m.poly[0][1], m.to)
    return { ...m, axis, from: clean(Math.min(a[axis], z[axis])), to: clean(Math.max(a[axis], z[axis])), poly: m.poly.map(([u, v]) => { const q = at(u, v, m.from); return [clean(q[na]), clean(q[nb])] as [number, number] }) }
  })
  return { holes, ...(cuts.length ? { modelCuts: cuts } : {}) }
}

/**
 * Pushes a shape sketched on one face of a part `depth` inches into it. On the broad face: all the way through
 * reshapes the part (a cut-out or a new edge), a small circle part way is a drilled hole, anything else is a pocket.
 * On an edge or end it is a notch, pocket or cut-out from that side.
 */
export function cutInto(p: Project, on: FaceRef, profile: Profile, depth: number, cutId: string): Project | OpError {
  const b = p.boards.find(x => x.id === on.partId)
  if (!b) return { error: 'That part is gone' }
  const bad = squareSet(b, 'Cutting')
  if (bad) return { error: bad }
  const problem = profileProblem(profile)
  if (problem) return { error: problem }
  const d = snap64(Math.abs(depth))
  if (d < 1 / 64) return { error: 'Push the shape into the part some distance (type it, like 1/4)' }
  const pl = facePlane(b, on.axis, on.side)
  const axis = localAxisAlong(b, on.axis)
  const size = sizeOf(b)[axis]
  const through = d >= size - 1e-6
  if (axis === 'z' && through) return cutThrough(p, b.id, pl, profile, -d, `${cutId}-s`)
  // A small round hole part way into the broad face is drilled (with a stop) rather than routed.
  const loc = (q: Pt) => toLocal(b, planeToWorld(pl, q))
  if (axis === 'z' && profile.kind === 'circle' && profile.r * 2 <= 1.5 && !b.outline) {
    const c = loc(profile.c)
    const inside = c.x - profile.r > 0 && c.x + profile.r < b.width && c.y - profile.r > 0 && c.y + profile.r < b.length
    if (inside) {
      const face = c.z > size / 2 ? 'top' as const : 'bottom' as const
      return { ...p, boards: p.boards.map(x => (x.id === b.id ? { ...x, holes: [...x.holes, { diameter: snap64(profile.r * 2), u: snap64(c.x), v: snap64(c.y), depth: d, face }] } : x)) }
    }
  }
  const [ua, va] = PRISM_UV[axis]
  const poly = profilePolygon(profile).map(q => { const l = loc(q); return [clean(l[ua]), clean(l[va])] as [number, number] })
  if (!touches(poly, b, axis)) return { error: `The shape doesn't touch ${b.name}` }
  const faceAt = loc(profile.kind === 'circle' ? profile.c : profilePolygon(profile)[0])[axis]
  const fromTop = faceAt > size / 2
  const cut: ModelCut = through ? { id: cutId, axis, from: 0, to: size, poly } : { id: cutId, axis, from: fromTop ? clean(size - d) : 0, to: fromTop ? size : d, poly }
  return { ...p, boards: p.boards.map(x => (x.id === b.id ? { ...x, modelCuts: [...(x.modelCuts ?? []), cut] } : x)) }
}

/** The world plane a part lies flat in (its thickness axis), at its far side, so a pull of its thickness fills it. */
function flatPlane(axis: Axis, lo: number, hi: number): { plane: WorkPlane; distance: number } {
  // FLOOR pulls up (+z), SIDE pulls toward +x, FRONT pulls toward you (−y): start where that pull ends on the part.
  if (axis === 'z') return { plane: { ...FLOOR, origin: { x: 0, y: 0, z: lo } }, distance: hi - lo }
  if (axis === 'x') return { plane: { ...SIDE, origin: { x: lo, y: 0, z: 0 } }, distance: hi - lo }
  return { plane: { ...FRONT, origin: { x: 0, y: hi, z: 0 } }, distance: hi - lo }
}

/** A part's face shape in a plane's coordinates (the plane lies parallel to the part's face). */
function faceInPlane(p: Project, b: Board, pl: WorkPlane): Ring[] {
  const { outer, holes } = faceLoops(p, b)
  const map = (pts: Pt[]): Ring => pts.map(q => { const w = worldToPlane(pl, toWorld(b, { x: q.x, y: q.y, z: 0 })).q; return [w.x, w.y] })
  return [close(map(outer)), ...holes.map(h => close(map(h)))]
}

/**
 * Glues two parts into one piece of wood (`aId` keeps its name and place in the design; `bId` goes). Blocks that
 * together make a bigger block become one board (edge or face glue-ups); parts of the same thickness lying flat
 * together become one shaped part.
 */
export function joinParts(p: Project, aId: string, bId: string, sketchId: string): Project | OpError {
  const a = p.boards.find(x => x.id === aId), b = p.boards.find(x => x.id === bId)
  if (!a || !b) return { error: 'That part is gone' }
  if (a.id === b.id) return { error: 'Pick two different parts to join' }
  for (const x of [a, b]) { const bad = squareSet(x, 'Join'); if (bad) return { error: bad } }
  if (a.woodId !== b.woodId) return { error: `${a.name} and ${b.name} are different woods; join parts of the same wood` }
  const others = p.joints.filter(j => (j.hostBoardId === b.id || j.partnerBoardId === b.id) && j.hostBoardId !== a.id && j.partnerBoardId !== a.id)
  if (others.length) return { error: `${b.name} has joints to other parts; remove them first, or join the other way round` }
  const wa = worldBox(a), wb = worldBox(b)
  const vol = (bx: typeof wa) => AXES.reduce((v, k) => v * (bx.max[k] - bx.min[k]), 1)
  const ov = AXES.reduce((v, k) => v * Math.max(0, Math.min(wa.max[k], wb.max[k]) - Math.max(wa.min[k], wb.min[k])), 1)
  const touch = AXES.every(k => Math.min(wa.max[k], wb.max[k]) - Math.max(wa.min[k], wb.min[k]) >= -1e-6)
  if (!touch) return { error: `${a.name} and ${b.name} don't touch; move them together first` }
  const union = { min: { x: Math.min(wa.min.x, wb.min.x), y: Math.min(wa.min.y, wb.min.y), z: Math.min(wa.min.z, wb.min.z) }, max: { x: Math.max(wa.max.x, wb.max.x), y: Math.max(wa.max.y, wb.max.y), z: Math.max(wa.max.z, wb.max.z) } }
  let made: Board
  let project: Project = { ...p, boards: p.boards.filter(x => x.id !== a.id && x.id !== b.id), joints: p.joints.filter(j => !((j.hostBoardId === a.id || j.hostBoardId === b.id) && (j.partnerBoardId === a.id || j.partnerBoardId === b.id))) }
  const plain = !a.outline && !b.outline
  if (plain && Math.abs(vol(union) - (vol(wa) + vol(wb) - ov)) < 1e-6) {
    // Together they fill a box: one board.
    made = { ...a, ...boardForBox(union), outline: undefined }
  } else {
    const ta = localAxes(a).thickness.axis
    if (localAxes(b).thickness.axis !== ta || Math.abs(wa.min[ta] - wb.min[ta]) > 1e-6 || Math.abs(wa.max[ta] - wb.max[ta]) > 1e-6) {
      return { error: `Join makes one piece from parts glued edge to edge (the same thickness, lying flat together) or blocks that make a bigger block. Fasten ${a.name} and ${b.name} with a joint instead.` }
    }
    const { plane, distance } = flatPlane(ta, wa.min[ta], wa.max[ta])
    const joined = polygonClipping.union([faceInPlane(p, a, plane)], [faceInPlane(p, b, plane)])
    if (joined.length !== 1) return { error: `${a.name} and ${b.name} only touch at a corner; they need a shared edge to glue` }
    const [outer, ...holes] = joined[0].map(r => (r as Ring).slice(0, -1).map(([x, y]) => ({ x, y })))
    const rect = outer.length === 4 && outer.every(q => outer.filter(o => Math.abs(o.x - q.x) < 1e-9 || Math.abs(o.y - q.y) < 1e-9).length === 3)
    const xs = outer.map(q => q.x), ys = outer.map(q => q.y)
    const profile: Profile = rect && !holes.length ? { kind: 'rect', a: { x: Math.min(...xs), y: Math.min(...ys) }, b: { x: Math.max(...xs), y: Math.max(...ys) } } : { kind: 'poly', pts: outer }
    const r = pullProfile(project, plane, profile, distance, a.woodId, a.name, { partId: a.id, sketchId, holes })
    if ('error' in r) return r
    project = r.project
    const fresh = project.boards.find(x => x.id === a.id)!
    project = { ...project, boards: project.boards.filter(x => x.id !== a.id) }
    made = { ...a, thickness: fresh.thickness, width: fresh.width, length: fresh.length, rotation: fresh.rotation, position: fresh.position, outline: fresh.outline, grain: fresh.grain }
  }
  // Holes and modeled cuts in either part stay where they were.
  const fromA = carryFeatures(a, made), fromB = carryFeatures(b, made)
  const cuts = [...(fromA.modelCuts ?? []), ...(fromB.modelCuts ?? [])]
  made = { ...made, holes: [...fromA.holes, ...fromB.holes], modelCuts: cuts.length ? cuts : undefined, link: undefined, formulas: undefined }
  if (!made.outline) delete made.outline
  if (!made.modelCuts) delete made.modelCuts
  if (!made.link) delete made.link
  if (!made.formulas) delete made.formulas
  return { ...project, boards: [...project.boards, made] }
}

/**
 * Cuts the shape of `toolId` out of `targetId` where they overlap (a shelf cuts its dado, a rail its notch). The tool
 * part stays unless `keepTool` is false (a block drawn only to cut with).
 */
export function subtractPart(p: Project, targetId: string, toolId: string, keepTool: boolean, cutId: string): Project | OpError {
  const t = p.boards.find(x => x.id === targetId), k = p.boards.find(x => x.id === toolId)
  if (!t || !k) return { error: 'That part is gone' }
  if (t.id === k.id) return { error: 'Pick a different part to cut with' }
  for (const x of [t, k]) { const bad = squareSet(x, 'Subtract'); if (bad) return { error: bad } }
  const wt = worldBox(t), wk = worldBox(k)
  const overlap = AXES.every(a => Math.min(wt.max[a], wk.max[a]) - Math.max(wt.min[a], wk.min[a]) > 1e-6)
  if (!overlap) return { error: `${k.name} doesn't overlap ${t.name}; move it into ${t.name} where the cut goes` }
  // The tool is its face shape pushed through its thickness.
  const ka = localAxes(k).thickness.axis
  const axis = localAxisAlong(t, ka)
  const [ua, va] = PRISM_UV[axis]
  const { outer } = faceLoops(p, k)
  const at = (q: Pt, z: number) => toLocal(t, toWorld(k, { x: q.x, y: q.y, z }))
  const poly: Ring = outer.map(q => { const l = at(q, 0); return [clean(l[ua]), clean(l[va])] })
  const lo = at(outer[0], 0)[axis], hi = at(outer[0], k.thickness)[axis]
  const size = sizeOf(t)[axis]
  const from = clean(Math.max(0, Math.min(lo, hi))), to = clean(Math.min(size, Math.max(lo, hi)))
  if (!touches(poly, t, axis) || to - from < 1e-6) return { error: `${k.name} doesn't overlap ${t.name}` }
  let next: Project | OpError
  if (axis === 'z' && from <= 1e-6 && to >= size - 1e-6) {
    // Right through the broad face: the part's shape changes (the cut list prints it as a shaped part).
    const pl = facePlane(t, ka, 'max')
    const profile: Profile = { kind: 'poly', pts: outer.map(q => worldToPlane(pl, toWorld(k, { x: q.x, y: q.y, z: 0 })).q) }
    next = cutThrough(p, t.id, pl, profile, -t.thickness, `${cutId}-s`)
  } else {
    const cut: ModelCut = { id: cutId, axis, from, to, poly }
    next = { ...p, boards: p.boards.map(x => (x.id === t.id ? { ...x, modelCuts: [...(x.modelCuts ?? []), cut] } : x)) }
  }
  if ('error' in next) return next
  if (keepTool) return next
  return { ...next, boards: next.boards.filter(x => x.id !== k.id), joints: next.joints.filter(j => j.hostBoardId !== k.id && j.partnerBoardId !== k.id) }
}
