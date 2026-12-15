// Pure edit operations. Every function returns a new Project and never mutates its input.
import { contactBetween, jointOffers, type Contact } from './contact'
import { AXES, type Axis, boxInLocal, faceToward, localAxes, rotateVec, worldBox } from './geometry'
import { newId } from './ids'
import { MAX_ANGLE, validateJoint } from './joints'
import type {
  Board, ButtParams, EndCut, GrooveParams, Joint, JointRestore, JointType, JoineryParams, JoineryStyle, MiterParams, PocketParams, Project, Vec3
} from './types'
import { snap64 } from './units'
import { joineryChange, joineryDefaults, joineryOffers } from '../joinery/plan'
import { STYLE_NAMES } from '../joinery/cuts'
import { findWood } from './woods'

export type OpError = { error: string }

const snapVec = (v: Vec3): Vec3 => ({ x: snap64(v.x), y: snap64(v.y), z: snap64(v.z) })
const clean = (n: number) => Math.round(n * 1e9) / 1e9 + 0
const ANGLE_ERROR = `Angles must be between 0° and ${MAX_ANGLE}°`

function mapBoard(p: Project, id: string, fn: (b: Board) => Board): Project {
  return { ...p, boards: p.boards.map(b => (b.id === id ? fn(b) : b)) }
}

function getBoard(p: Project, id: string): Board {
  const b = p.boards.find(x => x.id === id)
  if (!b) throw new Error(`No board ${id}`)
  return b
}

// ── boards ────────────────────────────────────────────────────────────────

export function addBoard(p: Project, init: Partial<Board> & { woodId: string }): { project: Project; id: string } {
  const wood = findWood(p, init.woodId)
  if (!wood) throw new Error(`Wood ${init.woodId} is not in this project`)
  const id = newId('b')
  const b: Board = {
    id,
    name: 'Board',
    thickness: wood.thickness,
    width: Math.min(wood.width, 6),
    length: 12,
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    grain: 'length',
    holes: [],
    endCuts: { start: { miter: 0, bevel: 0 }, end: { miter: 0, bevel: 0 } },
    edgeBevels: { left: 0, right: 0 },
    ...init
  }
  b.id = id
  b.width = snap64(b.width)
  b.length = snap64(b.length)
  b.position = snapVec(b.position)
  return { project: { ...p, boards: [...p.boards, b] }, id }
}

export function updateBoard(p: Project, id: string, patch: Partial<Board>): Project {
  return mapBoard(p, id, b => {
    const n = { ...b, ...patch }
    for (const k of ['thickness', 'width', 'length'] as const) n[k] = snap64(n[k])
    n.position = snapVec(n.position)
    return n
  })
}

/**
 * Switch a board to another wood: thickness always follows. Between dimensional lumber sizes, a board that
 * was the full width of its stock (a 1x4 used as-is) takes the new stock's width; otherwise width is kept.
 */
export function changeWood(p: Project, id: string, woodId: string): Project {
  const wood = findWood(p, woodId)
  if (!wood) return p
  return mapBoard(p, id, b => {
    const old = findWood(p, b.woodId)
    // A shaped part's size is its drawing's, whatever wood it is cut from.
    const fullWidth = !b.outline && old?.kind === 'lumber' && wood.kind === 'lumber' && Math.abs(b.width - old.width) < 1e-9
    // Edge banding is for sheet goods; it goes when the part moves to solid wood.
    const { banding, ...rest } = b
    return { ...rest, ...(banding && wood.kind === 'sheet' ? { banding } : {}), woodId, thickness: wood.thickness, width: fullWidth ? snap64(wood.width) : b.width }
  })
}

export function moveBoard(p: Project, id: string, position: Vec3): Project {
  return mapBoard(p, id, b => ({ ...b, position: snapVec(position) }))
}

export function renameBoard(p: Project, id: string, name: string): Project {
  return mapBoard(p, id, b => ({ ...b, name }))
}

const center = (b: Board): Vec3 => {
  const w = worldBox(b)
  return { x: (w.min.x + w.max.x) / 2, y: (w.min.y + w.max.y) / 2, z: (w.min.z + w.max.z) / 2 }
}

/** Rotate about the board's center. */
export function rotateBoard(p: Project, id: string, axis: Axis, degrees: number): Project {
  return mapBoard(p, id, b => {
    const before = center(b)
    let r = (b.rotation[axis] + degrees) % 360
    if (r > 180) r -= 360
    if (r <= -180) r += 360
    const turned = { ...b, rotation: { ...b.rotation, [axis]: r } }
    const after = center(turned)
    return {
      ...turned,
      position: {
        x: clean(b.position.x + before.x - after.x),
        y: clean(b.position.y + before.y - after.y),
        z: clean(b.position.z + before.z - after.z)
      }
    }
  })
}

export function duplicateBoards(p: Project, ids: string[]): { project: Project; ids: string[] } {
  const map = new Map<string, string>()
  const copies = p.boards
    .filter(b => ids.includes(b.id))
    .map(b => {
      const id = newId('b')
      map.set(b.id, id)
      // A copy is a part of its own: not linked to anything.
      const { link: _l, ...rest } = structuredClone(b)
      return { ...rest, id, name: `${b.name} (copy)`, position: { ...b.position, x: snap64(b.position.x + 1) } }
    })
  const joints = p.joints
    .filter(j => map.has(j.hostBoardId) && map.has(j.partnerBoardId))
    .map(j => ({
      ...structuredClone(j),
      id: newId('j'),
      hostBoardId: map.get(j.hostBoardId)!,
      partnerBoardId: map.get(j.partnerBoardId)!,
      restore: j.restore?.map(r => ({ ...r, boardId: map.get(r.boardId) ?? r.boardId }))
    }))
  return { project: { ...p, boards: [...p.boards, ...copies], joints: [...p.joints, ...joints] }, ids: copies.map(c => c.id) }
}

/** Mirror the selection across its own center plane on `axis`. Miter angles flip so parts stay correct. */
/** Flips the parts across `axis`: about their own middle, or about the plane at `about` when given. */
export function mirrorBoards(p: Project, ids: string[], axis: Axis, about?: number): Project {
  const sel = p.boards.filter(b => ids.includes(b.id))
  if (sel.length === 0) return p
  const boxes = sel.map(worldBox)
  const c = about ?? (Math.min(...boxes.map(b => b.min[axis])) + Math.max(...boxes.map(b => b.max[axis]))) / 2
  return {
    ...p,
    boards: p.boards.map(b => {
      if (!ids.includes(b.id)) return b
      const w = worldBox(b)
      const shift = 2 * c - w.max[axis] - w.min[axis]
      const flip = (e: EndCut): EndCut => ({ ...e, miter: e.miter === 0 ? 0 : -e.miter })
      // Tapers and edge profiles on the faces that look along the mirror axis swap sides.
      const ax = localAxes(b)
      const swap: Record<string, string> = ax.width.axis === axis ? { left: 'right', right: 'left' }
        : ax.thickness.axis === axis ? { top: 'bottom', bottom: 'top' } : { start: 'end', end: 'start' }
      const sw = <T extends string>(v: T): T => (swap[v] ?? v) as T
      return {
        ...b,
        ...(b.taper ? { taper: { ...b.taper, faces: b.taper.faces.map(sw) } } : {}),
        ...(b.banding ? { banding: { ...b.banding, edges: b.banding.edges.map(sw) } } : {}),
        ...(b.edges ? { edges: b.edges.map(e => ({ ...e, face: sw(e.face), sides: e.sides.map(sw) })) } : {}),
        position: { ...b.position, [axis]: clean(b.position[axis] + shift) },
        endCuts: { start: flip(b.endCuts.start), end: flip(b.endCuts.end) }
      }
    })
  }
}

/** Line up every selected board with the first selected one. */
export function alignBoards(p: Project, ids: string[], axis: Axis, mode: 'min' | 'center' | 'max'): Project {
  const ref = p.boards.find(b => b.id === ids[0])
  if (!ref) return p
  const r = worldBox(ref)
  const target = mode === 'min' ? r.min[axis] : mode === 'max' ? r.max[axis] : (r.min[axis] + r.max[axis]) / 2
  return {
    ...p,
    boards: p.boards.map(b => {
      if (b.id === ref.id || !ids.includes(b.id)) return b
      const w = worldBox(b)
      const current = mode === 'min' ? w.min[axis] : mode === 'max' ? w.max[axis] : (w.min[axis] + w.max[axis]) / 2
      return { ...b, position: { ...b.position, [axis]: clean(b.position[axis] + target - current) } }
    })
  }
}

/** Delete boards. Their joints are removed first, so what a joint did to the surviving board is undone. */
export function deleteBoards(p: Project, ids: string[]): Project {
  let next = p
  for (const j of p.joints) {
    if (ids.includes(j.hostBoardId) || ids.includes(j.partnerBoardId)) next = removeJoint(next, j.id)
  }
  const out: Project = { ...next, boards: next.boards.filter(b => !ids.includes(b.id)) }
  return p.rules ? { ...out, rules: pruneRules(p.rules, new Set(ids)) } : out
}

/** Layout rules after parts are deleted: a rule loses parts it spaces; it goes if a part it hangs on is gone. */
function pruneRules(rules: NonNullable<Project['rules']>, gone: Set<string>): NonNullable<Project['rules']> {
  return rules.flatMap((r): NonNullable<Project['rules']> => {
    if (r.kind === 'spacing') {
      const parts = r.parts.filter(id => !gone.has(id))
      return gone.has(r.from) || gone.has(r.to) || !parts.length ? [] : [{ ...r, parts }]
    }
    if (r.kind === 'count') return gone.has(r.first) || gone.has(r.from) || gone.has(r.to) ? [] : [{ ...r, copies: r.copies.filter(id => !gone.has(id)) }]
    if (r.kind === 'center') return gone.has(r.part) || gone.has(r.on) ? [] : [r]
    return gone.has(r.part) || gone.has(r.to) ? [] : [r]
  })
}

export function setEndCut(p: Project, id: string, end: 'start' | 'end', cut: Partial<EndCut>): Project | OpError {
  if (Object.values(cut).some(a => a !== undefined && Math.abs(a) > MAX_ANGLE)) return { error: ANGLE_ERROR }
  return mapBoard(p, id, b => ({ ...b, endCuts: { ...b.endCuts, [end]: { ...b.endCuts[end], ...cut } } }))
}

export function setEdgeBevel(p: Project, id: string, edge: 'left' | 'right', degrees: number): Project | OpError {
  if (Math.abs(degrees) > MAX_ANGLE) return { error: ANGLE_ERROR }
  return mapBoard(p, id, b => ({ ...b, edgeBevels: { ...b.edgeBevels, [edge]: degrees } }))
}

// ── resizing one end or edge, keeping the other fixed in the world ─────────

type Side = JointRestore['side']

/** Grow (or shrink) a board at one end/edge; the opposite end/edge stays put. Holes and grooves stay in place. */
function resizeAt(p: Project, id: string, side: Side, delta: number): Project {
  if (delta === 0) return p
  const b = getBoard(p, id)
  const lengthwise = side === 'start' || side === 'end'
  const atOrigin = side === 'start' || side === 'left'
  const next: Board = lengthwise ? { ...b, length: snap64(b.length + delta) } : { ...b, width: snap64(b.width + delta) }
  let joints = p.joints
  if (atOrigin) {
    const dir = rotateVec(lengthwise ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }, b.rotation)
    next.position = {
      x: clean(b.position.x - dir.x * delta),
      y: clean(b.position.y - dir.y * delta),
      z: clean(b.position.z - dir.z * delta)
    }
    next.holes = b.holes.map(h => (lengthwise ? { ...h, v: h.v + delta } : { ...h, u: h.u + delta }))
    joints = p.joints.map(j => {
      if (j.hostBoardId !== id || (j.type !== 'dado' && j.type !== 'rabbet')) return j
      const gp = j.params as GrooveParams
      const along = gp.along ?? 'width'
      const shifts = (along === 'width') === lengthwise
      return shifts ? { ...j, params: { ...gp, offset: snap64(gp.offset + delta) } } : j
    })
  }
  return { ...p, joints, boards: p.boards.map(x => (x.id === id ? next : x)) }
}

/** Which end (or edge) of `b` faces `other`. */
function sideFacing(b: Board, other: Board, lengthwise: boolean): Side {
  const o = boxInLocal(b, worldBox(other))
  if (lengthwise) return (o.min.y + o.max.y) / 2 < b.length / 2 ? 'start' : 'end'
  return (o.min.x + o.max.x) / 2 < b.width / 2 ? 'left' : 'right'
}

// ── joints ────────────────────────────────────────────────────────────────

const LABEL: Record<JointType, string> = {
  butt: 'A butt joint', dado: 'A dado', rabbet: 'A rabbet', pocketScrew: 'A pocket-screw joint', miter: 'A miter', joinery: 'That joint'
}

export function addJoint(
  p: Project, type: JointType, hostId: string, partnerId: string, params: Record<string, unknown> = {}
): { project: Project; id: string } | OpError {
  const c = contactBetween(p, hostId, partnerId)
  if (!c) return { error: "These boards don't touch" }
  if (type === 'joinery') return addJoinery(p, c, params)
  if (!jointOffers(c).includes(type)) return { error: `${LABEL[type]} can't join these boards` }
  const host = getBoard(p, c.host)
  const partner = getBoard(p, c.partner)
  const id = newId('j')

  if (type === 'butt' || type === 'pocketScrew') {
    const defaults = type === 'butt' ? { fastener: 'glue', count: 0 } : { count: 2, spacing: 4, screwLength: 1.25 }
    const joint: Joint = { id, type, hostBoardId: host.id, partnerBoardId: partner.id, params: { ...defaults, ...params } as ButtParams | PocketParams }
    return { project: { ...p, joints: [...p.joints, joint] }, id }
  }
  if (type === 'dado' || type === 'rabbet') return addGroove(p, c, type, host, partner, id, params)
  return addMiter(p, c, host, partner, id, params)
}

function addGroove(
  p: Project, c: Contact, type: 'dado' | 'rabbet', host: Board, partner: Board, id: string, params: Record<string, unknown>
): { project: Project; id: string } | OpError {
  const depth = snap64((params.depth as number) ?? Math.min(0.25, host.thickness / 2))
  const pl = boxInLocal(host, worldBox(partner))
  const spanY = pl.max.y - pl.min.y
  const spanX = pl.max.x - pl.min.x
  const along: 'width' | 'length' = spanY <= spanX ? 'width' : 'length'
  const extent = along === 'width' ? host.length : host.width
  const lo = along === 'width' ? pl.min.y : pl.min.x
  const hi = along === 'width' ? pl.max.y : pl.max.x
  let offset = lo
  let width = (params.width as number) ?? hi - lo
  if (type === 'rabbet') {
    if (lo < extent - hi) {
      offset = 0
      width = (params.width as number) ?? hi
    } else {
      width = (params.width as number) ?? extent - lo
      offset = extent - width
    }
  }
  const gp: GrooveParams = {
    width: snap64(Math.max(0, width)), depth, offset: snap64(Math.max(0, offset)), face: faceToward(host, partner), along
  }
  const lengthwise = c.kind !== 'edgeToFace'
  const side = sideFacing(partner, host, lengthwise)
  const joint: Joint = {
    id, type, hostBoardId: host.id, partnerBoardId: partner.id, params: gp,
    restore: [{ boardId: partner.id, side, extend: depth }]
  }
  const next = resizeAt({ ...p, joints: [...p.joints, joint] }, partner.id, side, depth)
  const reason = validateJoint(next, joint)
  if (reason) return { error: reason }
  return { project: next, id }
}

function moveBy(p: Project, id: string, v: Vec3): Project {
  return mapBoard(p, id, b => ({ ...b, position: { x: clean(b.position.x + v.x), y: clean(b.position.y + v.y), z: clean(b.position.z + v.z) } }))
}

/** A cut joint (mortise and tenon, dovetails, laps…): the partner lengthens into or sinks into the host as the style needs. */
function addJoinery(p: Project, c: Contact, params: Record<string, unknown>): { project: Project; id: string } | OpError {
  const style = params.style as JoineryStyle
  if (!joineryOffers(c).includes(style)) return { error: `${STYLE_NAMES[style] ?? 'That joint'} can't join these parts` }
  const host = getBoard(p, c.host), partner = getBoard(p, c.partner)
  const jp: JoineryParams = { ...joineryDefaults(p, style, host, partner, c), ...(params as Partial<JoineryParams>), style }
  if (style === 'custom' && !(p.customJoints ?? []).some(x => x.id === jp.customId)) return { error: 'Design the joint in the joint designer first' }
  const id = newId('j')
  const ch = joineryChange(style, jp, host, partner, c.kind)
  let next = p
  const restore: JointRestore[] = []
  if (ch.extend && ch.extend.by > 0) {
    const side = sideFacing(partner, host, ch.extend.along === 'length')
    next = resizeAt(next, partner.id, side, ch.extend.by)
    restore.push({ boardId: partner.id, side, extend: ch.extend.by })
  }
  if (ch.move) {
    // Toward the host, across the faces that touch.
    const t = localAxes(host).thickness.axis
    const hb = worldBox(host), pb = worldBox(partner)
    const sgn = (hb.min[t] + hb.max[t]) / 2 > (pb.min[t] + pb.max[t]) / 2 ? 1 : -1
    const v = { x: 0, y: 0, z: 0, [t]: sgn * ch.move } as Vec3
    next = moveBy(next, partner.id, v)
    restore.push({ boardId: partner.id, side: 'start', extend: 0, move: v })
  }
  const joint: Joint = { id, type: 'joinery', hostBoardId: host.id, partnerBoardId: partner.id, params: jp, restore }
  next = { ...next, joints: [...next.joints, joint] }
  const reason = validateJoint(next, joint)
  if (reason) return { error: reason }
  return { project: next, id }
}

function axisOf(b: Board, which: 'width' | 'thickness') {
  return localAxes(b)[which]
}

/** +1 if the board's inner side (away from where it is flush with `other`) is the local + direction. */
function innerSign(b: Board, other: Board, which: 'width' | 'thickness'): 1 | -1 {
  const a = axisOf(b, which)
  const bb = worldBox(b)
  const ob = worldBox(other)
  const flushAtMin = Math.abs(bb.min[a.axis] - ob.min[a.axis]) <= Math.abs(bb.max[a.axis] - ob.max[a.axis])
  const innerWorld = flushAtMin ? 1 : -1
  return (innerWorld * a.sign) as 1 | -1
}

function addMiter(
  p: Project, c: Contact, host: Board, partner: Board, id: string, params: Record<string, unknown>
): { project: Project; id: string } | OpError {
  const angle = (params.angle as number) ?? (c.cornerAngle ?? 90) / 2
  if (!(angle > 0 && angle <= MAX_ANGLE)) return { error: ANGLE_ERROR }
  const field: 'miter' | 'bevel' = c.hostSurface === 'face' ? 'bevel' : 'miter'
  const across: 'width' | 'thickness' = field === 'miter' ? 'width' : 'thickness'

  // Extend the board that stopped at the corner by the other board's extent across the corner.
  const touchAxis = localAxes(partner).length.axis
  const hb = worldBox(host)
  const extend = c.nearHostEnd && boxesOverlap(host, partner) ? 0 : snap64(hb.max[touchAxis] - hb.min[touchAxis])
  const pSide = sideFacing(partner, host, true) as 'start' | 'end'
  let next = resizeAt(p, partner.id, pSide, extend)
  const partner2 = getBoard(next, partner.id)
  const host2 = getBoard(next, host.id)
  const hSide = sideFacing(host2, partner2, true) as 'start' | 'end'

  const restore: JointRestore[] = [
    { boardId: partner.id, side: pSide, extend, field, previous: partner2.endCuts[pSide][field] },
    { boardId: host.id, side: hSide, extend: 0, field, previous: host2.endCuts[hSide][field] }
  ]
  const pSign = innerSign(partner2, host2, across)
  const hSign = innerSign(host2, partner2, across)
  next = mapBoard(next, partner.id, b => ({ ...b, endCuts: { ...b.endCuts, [pSide]: { ...b.endCuts[pSide], [field]: pSign * angle } } }))
  next = mapBoard(next, host.id, b => ({ ...b, endCuts: { ...b.endCuts, [hSide]: { ...b.endCuts[hSide], [field]: hSign * angle } } }))
  const mp: MiterParams = { angle, fastener: (params.fastener as MiterParams['fastener']) ?? 'glue' }
  const joint: Joint = { id, type: 'miter', hostBoardId: host.id, partnerBoardId: partner.id, params: mp, restore }
  return { project: { ...next, joints: [...next.joints, joint] }, id }
}

function boxesOverlap(a: Board, b: Board): boolean {
  const A = worldBox(a)
  const B = worldBox(b)
  return AXES.every(ax => Math.min(A.max[ax], B.max[ax]) - Math.max(A.min[ax], B.min[ax]) > 1 / 64)
}

/**
 * What a joint changed on its boards. Joints made by templates (and older files) have no record,
 * so for grooves it is worked out from how the boards sit: the partner went `depth` into the host.
 */
function restoreOf(p: Project, j: Joint): JointRestore[] {
  if (j.restore) return j.restore
  if (j.type !== 'dado' && j.type !== 'rabbet') return []
  // A stand-alone cut (a tenon cheek, a glass rabbet) and an edge groove changed nothing on the other part.
  const g = j.params as GrooveParams
  if (g.standalone || g.face === 'left' || g.face === 'right') return []
  const host = p.boards.find(b => b.id === j.hostBoardId)
  const partner = p.boards.find(b => b.id === j.partnerBoardId)
  if (!host || !partner) return []
  const lengthwise = localAxes(partner).length.axis === localAxes(host).thickness.axis
  return [{ boardId: partner.id, side: sideFacing(partner, host, lengthwise), extend: (j.params as GrooveParams).depth }]
}

/** Change a joint's settings. A groove depth change moves the partner in or out of the groove. */
export function updateJoint(p: Project, id: string, params: Record<string, unknown>): Project {
  const j0 = p.joints.find(x => x.id === id)
  if (!j0) return p
  const j = { ...j0, restore: restoreOf(p, j0) }
  let next = p
  let restore = j.restore
  const merged = { ...j.params, ...params } as Joint['params']
  if (j.type === 'joinery') {
    // The same limits adding a joint has: whole counts, a real slope, a lap thinner than the part it's left on.
    const jp = merged as JoineryParams
    const host = getBoard(p, j.hostBoardId)
    if (jp.count !== undefined) jp.count = Math.max(1, Math.round(jp.count))
    if (jp.slope !== undefined) jp.slope = Math.max(2, jp.slope)
    if (jp.lap !== undefined && host) jp.lap = Math.min(Math.max(0, jp.lap), Math.max(0, host.thickness - 0.125))
    if (jp.depth !== undefined) jp.depth = Math.max(0.0625, jp.depth)
    if (jp.size !== undefined) jp.size = Math.max(0.0625, jp.size)
    for (const k of Object.keys(jp) as (keyof JoineryParams)[]) if (jp[k] === undefined) delete jp[k]
  }
  if ((j.type === 'dado' || j.type === 'rabbet') && params.depth !== undefined) {
    const old = (j.params as GrooveParams).depth
    const nd = snap64(params.depth as number)
    ;(merged as GrooveParams).depth = nd
    const delta = nd - old
    restore = (j.restore ?? []).map(r => (r.boardId === j.partnerBoardId ? { ...r, extend: snap64(r.extend + delta) } : r))
    const r0 = j.restore?.find(r => r.boardId === j.partnerBoardId)
    if (r0) next = resizeAt(next, j.partnerBoardId, r0.side, delta)
  }
  if (j.type === 'joinery') {
    // A setting that changes how far the partner goes in moves it in or out to match.
    const host = getBoard(p, j.hostBoardId), partner = getBoard(p, j.partnerBoardId)
    const r0 = (j.restore ?? []).find(r => r.boardId === j.partnerBoardId && !r.move)
    if (r0) {
      const jp = merged as JoineryParams
      const want = joineryChange(jp.style, jp, host, partner, 'endToFace').extend?.by ?? r0.extend
      const delta = snap64(want - r0.extend)
      if (delta) {
        next = resizeAt(next, j.partnerBoardId, r0.side, delta)
        restore = restore.map(r => (r === r0 ? { ...r, extend: snap64(r.extend + delta) } : r))
      }
    }
  }
  if (j.type === 'miter' && params.angle !== undefined) {
    const a = params.angle as number
    for (const r of j.restore ?? []) {
      if (!r.field) continue
      const end = r.side as 'start' | 'end'
      next = mapBoard(next, r.boardId, b => {
        const cur = b.endCuts[end][r.field!]
        return { ...b, endCuts: { ...b.endCuts, [end]: { ...b.endCuts[end], [r.field!]: Math.sign(cur || 1) * a } } }
      })
    }
  }
  return { ...next, joints: next.joints.map(x => (x.id === id ? { ...x, params: merged, restore } : x)) }
}

/** Remove a joint and undo exactly what it changed on its boards. */
export function removeJoint(p: Project, id: string): Project {
  const j = p.joints.find(x => x.id === id)
  if (!j) return p
  const restore = restoreOf(p, j)
  let next: Project = { ...p, joints: p.joints.filter(x => x.id !== id) }
  for (const r of restore) {
    if (!next.boards.some(b => b.id === r.boardId)) continue
    if (r.move) next = moveBy(next, r.boardId, { x: -r.move.x, y: -r.move.y, z: -r.move.z })
    next = resizeAt(next, r.boardId, r.side, -r.extend)
    if (r.field) {
      const end = r.side as 'start' | 'end'
      next = mapBoard(next, r.boardId, b => ({ ...b, endCuts: { ...b.endCuts, [end]: { ...b.endCuts[end], [r.field!]: r.previous ?? 0 } } }))
    }
  }
  return next
}
