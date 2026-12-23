// The Custom modeling tools' state: which tool, which plane, the clicks and typed sizes so far, and the pull step.
// The 3D view feeds it pointer positions on the plane; the bar feeds it typed sizes. It changes the design through
// the studio store, so every finished step can be undone.
import { createStore, useStore } from 'zustand'
import { isAxisAligned, localAxes, worldBox, type Axis } from '../model/geometry'
import { changeWood, deleteBoards, moveBoard, rotateBoard } from '../model/ops'
import { formatInches, parseInches, snap64 } from '../model/units'
import type { Pt } from '../sketch/types'
import { studio } from '../ui/store'
import { newId } from '../model/ids'
import type { FaceRef, ModelStep, Vec3 } from '../model/types'
import { facePlane, FLOOR, FRONT, isBlock, offsetPlane, planeToWorld, profileProblem, SIDE, worldToPlane, type Profile, type WorkPlane } from './core'
import { recordStep, runStep } from './history'
import { bulgeForDepth, bulgeForRadius, bulgeThrough } from './arcs'
import { AXIS_NAME, AXIS_WAY, axisBetween, axisInPlane, axisVec, planeAlong, planeFacing, type PlaneChoice } from './axes'
import { addLine, eraseLines, keepProfile, planeSketch, type LineRef } from './planeSketch'
import { insetAt, faceOutline, offsetOutline } from './offset'
import { revolveProfile } from './revolve'

export type ModelTool = 'rect' | 'circle' | 'outline' | 'line' | 'pushpull' | 'face' | 'join' | 'subtract' | 'move' | 'rotate' | 'tape' | 'erase' | 'arc' | 'offset' | 'paint'
export type PlaneKind = 'floor' | 'front' | 'side' | 'face'

type PlaneSpot = { plane: WorkPlane; planeKind: PlaneKind; planeBoardId: string | null; planeFace: FaceRef | null }

export type ModelState = {
  active: boolean
  tool: ModelTool | null
  planeKind: PlaneKind
  plane: WorkPlane
  /** The part whose face the plane is on (sketching on a part). */
  planeBoardId: string | null
  /** Which face of it. */
  planeFace: FaceRef | null
  /** Parts picked for Join, Subtract, Move or Rotate, in order. */
  picks: string[]
  /** Move: the point on the plane the part was picked at; it goes where the next click is. */
  moveFrom: Pt | null
  /** Move: the point grabbed on the part itself, in the world. */
  moveAt: Vec3 | null
  /** The axis drawing is locked to (X red, Y green, Z blue). */
  lock: Axis | null
  /** Line: the pointer is following the axis that points out of the plane, this far from the last point. */
  free: { axis: Axis; t: number } | null
  /** The plane to go back to after a locked axis led the drawing off it. */
  home: PlaneSpot | null
  /** Eraser: what is under it (marked red), to go when the button is let go. */
  rub: { lines: LineRef[]; parts: string[] }
  /** Tape: the first point, in the world. */
  tapeFrom: Vec3 | null
  /** Tape: the last two points measured, to show in the view. */
  tapeLast: { a: Vec3; b: Vec3 } | null
  /** Subtract: keep the part that does the cutting (a shelf in its dado) or take it away (a block drawn to cut with). */
  keepTool: boolean
  /** Points clicked so far, on the plane. */
  pts: Pt[]
  /** Outline: each edge's bulge so far (edge i runs pts[i] → pts[i+1]; 0 = straight). */
  bulges: number[]
  /** Outline: the next edge is an arc; `arcVia` is the point it passes through once clicked. */
  arc: boolean
  arcVia: Pt | null
  hover: Pt | null
  /** A closed profile waiting to be pulled. */
  profile: Profile | null
  /** How far the pointer has pulled it (live preview). */
  pull: number | null
  /** The face picked for Push/Pull. */
  face: { boardId: string; axis: Axis; side: 'min' | 'max' } | null
  /** Offset: the edge of the face picked, on the plane. */
  offsetFrom: Pt[] | null
  woodId: string
  /** Plain-language hint for the next step, or what went wrong. */
  message: string
  error: boolean
  /** Counts finished parts for names (Part 1, Part 2…). */
  made: number
  /** The block being split into panels (the case generator fills it). */
  splitId: string | null
  /** The kept sketch being turned into a project (its dialog is open). */
  toProjectId: string | null
}

const HINTS: Record<ModelTool, string> = {
  rect: 'Click one corner, then the opposite corner (or type a size like 24 x 12).',
  circle: 'Click the center, then a point on the edge (or type the radius).',
  line: 'Click where the line starts, then each point it runs to (or type 11-3/4@0 or 3,4). Esc ends the line. Lock an axis (X, Y or Z) to keep it straight. On the Front plane, Turn sketch into a project reads lines as boards.',
  outline: 'Click each corner; type 11-3/4@90 or 3,4 for exact sizes (add R6 for a 6" arc). Arc curves the next edge. Click the first corner (or press Close) to finish.',
  pushpull: 'Click a face of a part, then drag or type how far to move it (negative pushes in).',
  face: 'Click a face of a part to sketch on it.',
  join: 'Click (or pick in the Parts list) the part to keep, then the part to glue onto it. They become one piece of wood.',
  subtract: 'Click (or pick in the Parts list) the part to cut, then the part whose shape to cut out of it (a shelf cuts its dado).',
  move: 'Click the part to move (or pick it in the Parts list), then click where it goes, or type how far (6,0 or 12@90; x,y,z for any direction).',
  rotate: 'Click the part to turn (or pick it in the Parts list), then type the angle, like 90 or -15.',
  tape: 'Click two points (a corner of a part, or on the plane) to measure between them.',
  arc: 'Click where the arc starts, then where it ends, then how far it bows out (or type each one).',
  offset: 'Click a face of a part. Its edge is copied inside it, the same distance all the way round, ready to push in (a tray, a frame) or pull out.',
  paint: 'Choose the wood at the top, then click each part to make from it (or pick it in the Parts list).',
  erase: 'Click a line or a part to erase it, or drag across several. What will go turns red. Undo brings it back.'
}

/** Tools whose next point can be locked to an axis. */
const AXIS_TOOLS: ModelTool[] = ['line', 'outline', 'arc', 'move', 'tape']
/** Flat shapes: the lock says which way the shape faces. */
const FACING_TOOLS: ModelTool[] = ['rect', 'circle']
export const canLock = (t: ModelTool | null) => !!t && (AXIS_TOOLS.includes(t) || FACING_TOOLS.includes(t))

/** Where the next point is measured from, in the world (null when there is no point yet, or the step is freehand). */
export function anchorOf(s: ModelState): Vec3 | null {
  if (s.profile || s.face) return null
  if (s.tool === 'move') return s.picks.length ? s.moveAt : null
  if (s.tool === 'tape') return s.tapeFrom
  const last = s.pts.at(-1)
  if (!last || !s.tool || !AXIS_TOOLS.includes(s.tool) || s.arc || (s.tool === 'arc' && s.pts.length > 1)) return null
  return planeToWorld(s.plane, last)
}

/** Where the pointer is in the world, and the axis the line to it follows (if any). */
export function liveLine(s: ModelState): { from: Vec3; to: Vec3; axis: Axis | null } | null {
  const a = anchorOf(s)
  if (!a) return null
  if (s.free) { const v = axisVec(s.free.axis), t = s.free.t; return { from: a, to: { x: a.x + v.x * t, y: a.y + v.y * t, z: a.z + v.z * t }, axis: s.free.axis } }
  if (!s.hover) return null
  // Move measures along the plane, whatever height the part was grabbed at.
  const from = s.tool === 'move' ? planeToWorld(s.plane, worldToPlane(s.plane, a).q) : a
  const to = planeToWorld(s.plane, s.hover)
  return { from, to, axis: axisBetween(from, to) }
}

const planeFor = (k: Exclude<PlaneKind, 'face'>): WorkPlane => (k === 'floor' ? FLOOR : k === 'front' ? FRONT : SIDE)

function initial(): ModelState {
  return {
    active: false, tool: null, planeKind: 'floor', plane: FLOOR, planeBoardId: null, planeFace: null, picks: [], keepTool: true, pts: [], bulges: [], arc: false, arcVia: null, hover: null, profile: null, pull: null,
    face: null, offsetFrom: null, moveFrom: null, moveAt: null, lock: null, free: null, home: null, rub: { lines: [], parts: [] }, tapeFrom: null, tapeLast: null, woodId: 'ply-3-4', message: '', error: false, made: 0, splitId: null, toProjectId: null
  }
}

/** A signed size: "-3/4", "12", "1-1/2". */
export function parseSigned(text: string): number | null {
  const t = text.trim()
  const neg = t.startsWith('-')
  const r = parseInches(neg ? t.slice(1) : t)
  return r.ok ? (neg ? -r.value : r.value) : null
}

const newPartId = () => newId('b')

// A click on a part reaches both the 3D view's canvas (as a click on the plane) and the part itself. The part's
// handler runs second and marks it, so the canvas's plane click (put off a moment) knows to stand down.
let partClickAt = 0
export const markPartClick = () => { partClickAt = Date.now() }
export const partClickedRecently = () => Date.now() - partClickAt < 250
// The click that finishes a pull also lands on whatever part is under it, which must not pick that part's face again.
let pullClickAt = 0
export const markPullClick = () => { pullClickAt = Date.now() }
export const pullClickedRecently = () => Date.now() - pullClickAt < 250

export function createModelStore() {
  return createStore<ModelState & {
    start(): void
    stop(): void
    setTool(t: ModelTool | null): void
    setPlane(k: Exclude<PlaneKind, 'face'>, at?: number): void
    setWood(id: string): void
    hoverAt(q: Pt | null, free?: ModelState['free']): void
    /** Lock drawing to an axis; the same axis again (or null) lets go. */
    setLock(axis: Axis | null): void
    /** Eraser: mark what is under it; `more` adds to what the drag has already crossed. */
    rubOver(hit: LineRef | string | null, more: boolean): void
    /** Eraser: remove what is marked, as one undo step. */
    eraseRubbed(): void
    clickAt(q: Pt): void
    type(text: string): boolean
    closeOutline(closingBulge?: number): void
    lineTo(q: Pt): void
    keepAsSketch(): void
    revolve(): void
    openToProject(): void
    toggleArc(): void
    setPull(d: number | null): void
    finishPull(d?: number): boolean
    pickFace(boardId: string, axis: Axis, side: 'min' | 'max'): void
    pickPart(boardId: string, at?: Vec3): void
    /** Tape: a point clicked on a part (in the world). */
    tapeAt(at: Vec3): void
    /** Rotate: turn the picked part by this many degrees. */
    turn(degrees: number): boolean
    setKeepTool(keep: boolean): void
    cancelStep(): void
    splitSelected(): boolean
  }>()((set, get) => {
    const say = (message: string, error = false) => set({ message, error })
    /** Moves the drawing to another plane; what is drawn so far stays where it is in the world. */
    const goTo = (to: PlaneSpot, home: PlaneSpot | null) => {
      const s = get()
      const over = (q: Pt) => worldToPlane(to.plane, planeToWorld(s.plane, q)).q
      set({ ...to, home, pts: s.pts.map(over), arcVia: s.arcVia && over(s.arcVia), moveFrom: s.moveFrom && s.moveAt ? worldToPlane(to.plane, s.moveAt).q : s.moveFrom, hover: null, free: null })
    }
    const spot = (): PlaneSpot => { const s = get(); return { plane: s.plane, planeKind: s.planeKind, planeBoardId: s.planeBoardId, planeFace: s.planeFace } }
    const take = (c: PlaneChoice | 'same') => {
      if (c === 'same') return
      goTo({ plane: c.plane, planeKind: c.kind, planeBoardId: null, planeFace: null }, get().home ?? spot())
      // Seen flat on, the new direction may point straight at you; the 3D view shows it.
      if (studio.getState().view !== '3d') studio.getState().set({ view: '3d' })
    }
    /** Makes the plane hold the axis and everything drawn so far; false when no flat plane can. */
    const follow = (axis: Axis): boolean => {
      const s = get()
      const a = anchorOf(s)
      if (!a) return true
      const c = planeAlong(s.plane, s.tool === 'move' || s.tool === 'tape' ? [a] : s.pts.map(q => planeToWorld(s.plane, q)), axis)
      if (!c) return false
      take(c)
      return true
    }
    /** Back to the plane the drawing started on, once a finished step no longer needs the other one. */
    const goHome = () => { const h = get().home; if (h) goTo(h, null) }
    /** A point is placed: the lock lets go, and the drawing goes back to its own plane if it is still on it. */
    const placed = () => {
      set({ lock: null, free: null })
      const s = get()
      if (s.home && s.pts.every(q => Math.abs(worldToPlane(s.home!.plane, planeToWorld(s.plane, q)).h) < 1e-6)) goHome()
    }
    /** The pointer was following the axis out of the plane: turn the plane to hold it. Returns the point on it. */
    const commitFree = (): Pt | null => {
      const s = get()
      const live = s.free && liveLine(s)
      if (!s.free || !live || !follow(s.free.axis)) return null
      const q = worldToPlane(get().plane, live.to).q
      set({ hover: q, free: null })
      return q
    }
    /** The way a typed distance goes, in degrees on the plane: along the locked axis, else toward the pointer. */
    const typedAngle = (from: Pt | null): number => {
      const { hover, lock, plane } = get()
      const d = lock && axisInPlane(plane, lock)
      if (d) {
        const back = !!hover && !!from && (hover.x - from.x) * d.x + (hover.y - from.y) * d.y < 0
        return (Math.atan2(back ? -d.y : d.y, back ? -d.x : d.x) * 180) / Math.PI
      }
      return hover && from ? (Math.atan2(hover.y - from.y, hover.x - from.x) * 180) / Math.PI : 0
    }
    const resetStep = () => { goHome(); clearStep() }
    const clearStep = () => set({ lock: null, free: null, moveAt: null, rub: { lines: [], parts: [] }, pts: [], bulges: [], arc: false, arcVia: null, hover: null, profile: null, pull: null, face: null, offsetFrom: null, picks: [], moveFrom: null, tapeFrom: null, tapeLast: null })
    /** Does a modeling step and puts it on the timeline (one undo step). */
    const apply = (step: ModelStep): boolean => {
      let failed: string | null = null
      studio.getState().apply(p => { const r = runStep(p, step); if ('error' in r) { failed = r.error; return p } return recordStep(p, r, step) })
      if (failed) { say(failed, true); return false }
      return true
    }
    const stepId = () => newId('k').replace(/^k_/, 'm_')
    const ready = (profile: Profile) => {
      const problem = profileProblem(profile)
      if (problem) { say(problem, true); return }
      set({ profile, pts: [], hover: null })
      // Looking straight at the plane hides the pull; turn to the 3D view.
      if (studio.getState().view !== '3d') studio.getState().set({ view: '3d' })
      say('Drag to pull it into a solid, or type how far (negative pulls the other way), then click or press Enter.')
    }
    /** A typed or dragged distance matched to the wood: within 1/16" of its real thickness becomes that thickness. */
    const toStock = (d: number) => {
      const w = studio.getState().project.woods.find(x => x.id === get().woodId)
      if (w && Math.abs(Math.abs(d) - w.thickness) <= 1 / 16 + 1e-9) return Math.sign(d) * w.thickness
      return snap64(d)
    }
    /** The world axis the plane faces: Rotate turns about it. */
    const turnAxis = (): Axis => {
      const n = get().plane.n
      const a = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)]
      return a[2] >= a[0] && a[2] >= a[1] ? 'z' : a[1] >= a[0] ? 'y' : 'x'
    }
    const AXIS_WORDS: Record<Axis, string> = { z: 'flat, like a turntable', y: 'like a clock on the wall', x: 'end over end, front to back' }
    /** Moves the picked part by a world offset (one undo step). */
    const moveBy = (d: Vec3) => {
      const s = get()
      const id = s.picks[0]
      const b = studio.getState().project.boards.find(x => x.id === id)
      if (!b) return false
      if (Math.hypot(d.x, d.y, d.z) < 1 / 128) { say('That is where it is now; click somewhere else, or type a distance.', true); return false }
      studio.getState().apply(p => moveBoard(p, id, { x: b.position.x + d.x, y: b.position.y + d.y, z: b.position.z + d.z }))
      set({ picks: [], moveFrom: null, moveAt: null, hover: null })
      goHome()
      studio.getState().select([id])
      say(`Moved ${b.name} ${formatInches(snap64(Math.hypot(d.x, d.y, d.z)))}. Click another part to move it, or choose a tool.`)
      return true
    }
    const tapeSay = (a: Vec3, b: Vec3) => {
      const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }
      const f = (v: number) => formatInches(snap64(Math.abs(v)))
      set({ tapeFrom: null, tapeLast: { a, b }, pts: [], hover: null })
      goHome()
      say(`${f(Math.hypot(d.x, d.y, d.z))} apart (left to right ${f(d.x)}, front to back ${f(d.y)}, up and down ${f(d.z)}). Click two more points to measure again.`)
    }
    /** Offset: the face's edge, `inward` inches in (negative = out), waiting to be pulled. */
    const offsetBy = (inward: number): boolean => {
      const from = get().offsetFrom
      if (!from || Math.abs(inward) < 1 / 64) { say('Click a little way in from the edge, or type how far, like 3/4.', true); return false }
      const profile = offsetOutline(from, inward)
      if (!profile) { say(`${formatInches(inward)} in from every edge leaves nothing; use a smaller distance.`, true); return false }
      set({ offsetFrom: null })
      ready(profile)
      if (get().profile) say(`${formatInches(Math.abs(inward))} ${inward > 0 ? 'in' : 'out'} from the edge. Type how deep to cut it (like -1/4), or pull it out to add a part.`)
      return true
    }
    const arcEnd = (q: Pt): boolean => {
      const a = get().pts[0]
      if (Math.hypot(q.x - a.x, q.y - a.y) < 1 / 64) { say('That is where the arc starts; click somewhere else.', true); return false }
      set({ pts: [a, q] })
      placed()
      say('Now click how far it bows out, or type it, like 3 (-3 bows the other way).')
      return true
    }
    /** Arc: the bow is known, so the arc and the straight line between its ends make a shape to pull. */
    const arcBow = (bulge: number): boolean => {
      if (Math.abs(bulge) < 1e-6) { say('Click off to one side of the line, or type how far the arc bows out.', true); return false }
      ready({ kind: 'poly', pts: get().pts, bulges: [bulge, 0] })
      return true
    }
    return {
      ...initial(),
      start() {
        const woods = studio.getState().project.woods
        const woodId = woods.some(w => w.id === get().woodId) ? get().woodId : woods[0]?.id ?? 'ply-3-4'
        set({ ...initial(), active: true, tool: 'rect', woodId, made: get().made })
        say(HINTS.rect)
      },
      stop() { set({ ...initial(), made: get().made }) },
      setTool(tool) {
        resetStep()
        set({ tool })
        say(tool ? HINTS[tool] : 'Choose a tool.')
      },
      setPlane(k, at = 0) {
        resetStep()
        set({ planeKind: k, plane: offsetPlane(planeFor(k), at), planeBoardId: null, planeFace: null })
        // Keep the tool in use (Line on the Front, Rotate about another axis); only the face tools need a part instead.
        const t = get().tool
        if (!t || t === 'face' || t === 'pushpull' || t === 'offset') set({ tool: 'rect' })
        say(`Sketching on the ${planeFor(k).label.toLowerCase()}${at ? ` ${at}" out` : ''}. ${HINTS[get().tool ?? 'rect']}`)
      },
      setWood(woodId) {
        set({ woodId })
        const w = studio.getState().project.woods.find(x => x.id === woodId)
        if (get().tool === 'paint' && w) say(`Painting with ${w.name}. Click each part to make from it.`)
      },
      hoverAt(hover, free = null) { set({ hover, free }) },
      setLock(axis) {
        const s = get()
        if (!canLock(s.tool) || s.profile) return
        if (!axis || axis === s.lock) {
          if (!s.lock) return
          placed()
          say(FACING_TOOLS.includes(s.tool!) ? 'Unlocked: the shape lies on the plane you picked again.' : 'Unlocked: draw in any direction.')
          return
        }
        if (FACING_TOOLS.includes(s.tool!)) {
          const at = s.pts[0] ? planeToWorld(s.plane, s.pts[0]) : null
          take(planeFacing(s.plane, at, axis))
          set({ lock: axis })
          say(`${AXIS_NAME[axis]}: the shape ${axis === 'z' ? 'lies flat' : axis === 'y' ? 'stands up, facing the front' : 'stands up, facing the side'}. Press it again to unlock.`)
          return
        }
        if (!follow(axis)) { say(`This shape is flat, and the ${axis.toUpperCase()} axis points off it. Finish it first, or use Line.`, true); return }
        set({ lock: axis })
        say(`${AXIS_NAME[axis]} locked: ${s.tool === 'move' ? 'the part only moves' : 'it only goes'} ${AXIS_WAY[axis]}. Click, or type how far. Press it again to unlock.`)
      },
      rubOver(hit, more) {
        const { rub } = get()
        const lines = more ? rub.lines : [], parts = more ? rub.parts : []
        const same = (r: LineRef) => typeof hit === 'object' && r.sketchId === hit?.sketchId && r.entityId === hit?.entityId
        if (!hit) { if (!more && (rub.lines.length || rub.parts.length)) set({ rub: { lines: [], parts: [] } }) }
        else if (typeof hit === 'string') { if (!parts.includes(hit)) set({ rub: { lines, parts: [...parts, hit] } }) }
        else if (!lines.some(same)) set({ rub: { lines: [...lines, hit], parts } })
      },
      eraseRubbed() {
        const { lines, parts } = get().rub
        set({ rub: { lines: [], parts: [] } })
        if (!lines.length && !parts.length) { say('Nothing there to erase. Click right on a line or a part.'); return }
        const st = studio.getState()
        const name = st.project.boards.find(b => b.id === parts[0])?.name ?? 'Part'
        st.apply(p => eraseLines(parts.length ? deleteBoards(p, parts) : p, lines))
        if (parts.length) st.select([])
        const count = (n: number, one: string) => (n ? [n === 1 ? `1 ${one}` : `${n} ${one}s`] : [])
        const what = lines.length + parts.length > 1 ? `${[...count(lines.length, 'line'), ...count(parts.length, 'part')].join(' and ')} erased` : parts.length ? `${name} erased` : 'Line erased'
        say(`${what}. Undo brings ${lines.length + parts.length > 1 ? 'them' : 'it'} back.`)
      },
      clickAt(at) {
        const q = commitFree() ?? at
        const s = get()
        if (s.profile) { s.finishPull(); return }
        if (s.tool === 'move') {
          if (!s.picks.length || !s.moveFrom) return
          // A clicked move goes in whole sixteenths, so the part's place stays a size you can measure.
          const from = planeToWorld(s.plane, s.moveFrom), to = planeToWorld(s.plane, q)
          const r16 = (v: number) => Math.round(v * 16) / 16
          moveBy({ x: r16(to.x - from.x), y: r16(to.y - from.y), z: r16(to.z - from.z) })
          return
        }
        if (s.tool === 'tape') { s.tapeAt(planeToWorld(s.plane, q)); return }
        if (s.tool === 'offset') { if (s.offsetFrom) offsetBy(insetAt(s.offsetFrom, q)); return }
        if (s.tool === 'arc') {
          if (!s.pts.length) { set({ pts: [q] }); if (s.lock) follow(s.lock); say('Now click where the arc ends, or type it (12@0 or 12,0).'); return }
          if (s.pts.length === 1) { arcEnd(q); return }
          arcBow(bulgeForDepth(s.pts[0], s.pts[1], q))
          return
        }
        if (s.tool === 'rect') {
          if (!s.pts.length) { set({ pts: [q] }); say('Now click the opposite corner, or type the size (like 24 x 12).'); return }
          ready({ kind: 'rect', a: s.pts[0], b: q })
        } else if (s.tool === 'circle') {
          if (!s.pts.length) { set({ pts: [q] }); say('Now click a point on the edge, or type the radius.'); return }
          ready({ kind: 'circle', c: s.pts[0], r: snap64(Math.hypot(q.x - s.pts[0].x, q.y - s.pts[0].y)) })
        } else if (s.tool === 'line') {
          const last = s.pts.at(-1)
          if (!last) { set({ pts: [q] }); if (s.lock) follow(s.lock); say('Click where the line goes to (or type 11-3/4@0 or 3,4). Esc ends the line.'); return }
          s.lineTo(q)
        } else if (s.tool === 'outline') {
          const first = s.pts[0], last = s.pts.at(-1)
          const closing = !!first && Math.hypot(q.x - first.x, q.y - first.y) < 0.2
          // An arc edge: first the point it passes through, then where it ends.
          if (s.arc && last) {
            if (!s.arcVia) { set({ arcVia: q }); say('Now click where the arc ends (or the first corner to close with it).'); return }
            const bulge = bulgeThrough(last, s.arcVia, closing ? first : q)
            if (bulge === null) { set({ arcVia: null }); say('Those three points are in a line; click a point off the line for the arc to pass through.', true); return }
            if (closing && s.pts.length >= 2) { set({ arcVia: null, arc: false }); s.closeOutline(bulge); return }
            set({ pts: [...s.pts, q], bulges: [...s.bulges, bulge], arcVia: null, arc: false })
            say('Arc added. Next corner, Arc for another curve, or click the first corner to close.')
            return
          }
          if (first && closing && s.pts.length >= 3) { s.closeOutline(); return }
          set({ pts: [...s.pts, q], bulges: s.pts.length ? [...s.bulges, 0] : s.bulges })
          if (s.pts.length) placed(); else if (s.lock) follow(s.lock)
          say(s.pts.length ? 'Next corner (type 11-3/4@90 or 3,4), or click the first corner to close.' : 'Click the next corner, or type its distance (11-3/4@0) or offset (3,4).')
        }
      },
      type(text) {
        const t = text.trim()
        if (!t) return false
        // A plain length follows the axis the pointer is on; 3,4 and 12@90 are measured on the plane itself.
        if (/[,@]/.test(t)) set({ free: null }); else commitFree()
        const s = get()
        if (s.profile || s.face) {
          const d = parseSigned(t)
          if (d === null || d === 0) { say('Type a distance like 3/4, 12 or -1-1/2', true); return false }
          return s.finishPull(d)
        }
        if (s.tool === 'rotate') {
          const deg = Number(t.replace(/°$/, ''))
          if (!s.picks.length) { say('Click the part to turn first', true); return false }
          if (!Number.isFinite(deg) || !deg) { say('Type an angle in degrees, like 90 or -15', true); return false }
          return s.turn(deg)
        }
        if (s.tool === 'move') {
          if (!s.picks.length) { say('Click the part to move first', true); return false }
          const z = (v: string) => (/^\s*-?0\s*$/.test(v) ? 0 : parseSigned(v))
          const parts = t.split(',')
          if (parts.length === 3) {
            const [dx, dy, dz] = parts.map(z)
            if (dx === null || dy === null || dz === null) { say('Type how far as x,y,z, like 0,0,12 to lift it a foot', true); return false }
            return moveBy({ x: dx, y: dy, z: dz })
          }
          let off: Pt | null = null
          if (parts.length === 2) {
            const dx = z(parts[0]), dy = z(parts[1])
            if (dx !== null && dy !== null) off = { x: dx, y: dy }
          } else {
            const [lenText, angText] = t.split('@')
            const len = parseSigned(lenText)
            const from = s.moveFrom
            const ang = angText !== undefined ? Number(angText) : typedAngle(from)
            if (len !== null && Number.isFinite(ang)) off = { x: len * Math.cos((ang * Math.PI) / 180), y: len * Math.sin((ang * Math.PI) / 180) }
          }
          if (!off) { say('Type how far: 6,0 (along the plane), 12@90 (length@angle) or 0,0,12 (x,y,z)', true); return false }
          const pl = s.plane
          const o = planeToWorld(pl, { x: 0, y: 0 }), w = planeToWorld(pl, { x: snap64(off.x), y: snap64(off.y) })
          return moveBy({ x: w.x - o.x, y: w.y - o.y, z: w.z - o.z })
        }
        if (s.tool === 'rect') {
          const m = /^\s*([^x×]+?)\s*[x×]\s*(.+?)\s*$/i.exec(t)
          const w = m ? parseSigned(m[1]) : null, h = m ? parseSigned(m[2]) : null
          if (w === null || h === null || !w || !h) { say('Type the size as width x height, like 24 x 12', true); return false }
          // From the first corner, toward the pointer (or up and right).
          const a = s.pts[0] ?? s.hover ?? { x: 0, y: 0 }
          const toward = s.hover && s.pts[0] ? s.hover : { x: a.x + 1, y: a.y + 1 }
          const sx = toward.x >= a.x ? 1 : -1, sy = toward.y >= a.y ? 1 : -1
          ready({ kind: 'rect', a, b: { x: a.x + sx * Math.abs(w), y: a.y + sy * Math.abs(h) } })
          return true
        }
        if (s.tool === 'circle') {
          const r = parseSigned(t)
          if (r === null || r <= 0) { say('Type the radius, like 6', true); return false }
          ready({ kind: 'circle', c: s.pts[0] ?? s.hover ?? { x: 0, y: 0 }, r })
          return true
        }
        if (s.tool === 'offset') {
          const d = parseSigned(t)
          if (!s.offsetFrom) { say('Click a face of a part first', true); return false }
          if (d === null) { say('Type how far in from the edge, like 3/4 (or -1 to go out past it)', true); return false }
          return offsetBy(d)
        }
        if (s.tool === 'arc' && s.pts.length === 2) {
          const d = parseSigned(t)
          if (d === null || !d) { say('Type how far the arc bows out, like 3 or -3', true); return false }
          // To the pointer's side of the line; with no pointer, up from a line drawn left to right.
          const [a, b] = s.pts
          const side = s.hover ? Math.sign(bulgeForDepth(a, b, s.hover)) || -1 : -1
          return arcBow((side * 2 * d) / Math.hypot(b.x - a.x, b.y - a.y))
        }
        if (s.tool === 'outline' || s.tool === 'line' || s.tool === 'arc') {
          const last = s.pts.at(-1)
          if (!last) {
            // A first corner typed as x,y on the plane.
            const xy = /^\s*([^,]+?)\s*,\s*(.+?)\s*$/.exec(t)
            const x = xy ? parseSigned(xy[1]) ?? (xy[1].trim() === '0' ? 0 : null) : null, y = xy ? parseSigned(xy[2]) ?? (xy[2].trim() === '0' ? 0 : null) : null
            if (x === null || y === null) { say('Click the first corner, or type it as x,y', true); return false }
            set({ pts: [{ x, y }] })
            if (s.lock) follow(s.lock)
            return true
          }
          // A trailing "R6" makes this edge an arc of that radius (R-6 swings the other way).
          const rm = /^(.*?)\s+r\s*(-?\s*[0-9][0-9./ -]*)$/i.exec(t)
          const radius = rm ? parseSigned(rm[2].replace(/\s+/g, ' ').trim().replace(/^- /, '-')) : null
          if (rm && (radius === null || radius === 0)) { say('Type the arc radius after R, like 12@0 R8', true); return false }
          const body = rm ? rm[1] : t
          const xy = /^\s*@?\s*([^,]+?)\s*,\s*(.+?)\s*$/.exec(body)
          let next: Pt | null = null
          const z = (v: string) => (/^\s*-?0\s*$/.test(v) ? 0 : parseSigned(v))
          if (xy) {
            const dx = z(xy[1]), dy = z(xy[2])
            if (dx !== null && dy !== null && (dx || dy)) next = { x: last.x + dx, y: last.y + dy }
          } else {
            const [lenText, angText] = body.split('@')
            const len = parseSigned(lenText)
            const ang = angText !== undefined ? Number(angText) : typedAngle(last)
            if (len !== null && len > 0 && Number.isFinite(ang)) next = { x: snap64(last.x + len * Math.cos((ang * Math.PI) / 180)), y: snap64(last.y + len * Math.sin((ang * Math.PI) / 180)) }
          }
          if (!next) { say('Type a length@angle (11-3/4@90) or an offset (3,4)', true); return false }
          if (s.tool === 'line') {
            if (radius !== null) { say('Lines are straight; use Outline with R for an arc.', true); return false }
            s.lineTo(next)
            return true
          }
          if (s.tool === 'arc' && radius === null) return arcEnd(next)
          let bulge = 0
          if (radius !== null) {
            const b = bulgeForRadius(last, next, radius)
            if (b === null) { say(`A ${formatInches(Math.abs(radius))} radius is too small to reach that far; use at least half the distance.`, true); return false }
            bulge = b
          }
          if (s.tool === 'arc') { set({ pts: [last, next] }); return arcBow(bulge) }
          const first = s.pts[0]
          if (s.pts.length >= (bulge ? 2 : 3) && Math.hypot(next.x - first.x, next.y - first.y) < 1 / 64) { s.closeOutline(bulge); return true }
          set({ pts: [...s.pts, next], bulges: [...s.bulges, bulge], arc: false, arcVia: null })
          placed()
          say('Next corner, or Close to finish.')
          return true
        }
        return false
      },
      closeOutline(closingBulge = 0) {
        const s = get()
        const bulges = [...s.bulges, closingBulge]
        const curved = bulges.some(b => b)
        if (s.tool !== 'outline' || s.pts.length < (curved ? 2 : 3)) { say('An outline needs at least three corners', true); return }
        ready({ kind: 'poly', pts: s.pts, ...(curved ? { bulges } : {}) })
      },
      lineTo(q) {
        const s = get()
        const last = s.pts.at(-1)
        if (!last) return
        if (Math.hypot(q.x - last.x, q.y - last.y) < 1 / 64) { say('That is the same point; click somewhere else.', true); return }
        const pl = s.plane
        studio.getState().apply(p => addLine(p, pl, last, q))
        set({ pts: [q] })
        placed()
        say('Line added. Keep clicking to go on, or press Esc to end it.')
      },
      keepAsSketch() {
        const s = get()
        if (!s.profile) return
        const pl = s.plane, prof = s.profile
        studio.getState().apply(p => keepProfile(p, pl, prof))
        set({ profile: null, pull: null, lock: null })
        goHome()
        say(`Kept flat in the ${pl.label.toLowerCase()} sketch.${pl.label === 'Front' ? ' Turn sketch into a project reads it as the front of a piece.' : ''}`)
      },
      revolve() {
        const s = get()
        if (!s.profile) { say('Draw half the shape first (Outline, with its left edge on the centreline), then press Revolve.', true); return }
        const made = s.made + 1
        const name = `Turning ${made}`
        const pl = s.plane, prof = s.profile, woodId = s.woodId
        let failed: string | null = null, newPart: string | null = null
        studio.getState().apply(p => { const r = revolveProfile(p, pl, prof, woodId, name); if ('error' in r) { failed = r.error; return p } newPart = r.id; return r.project })
        if (failed) { say(failed, true); return }
        set({ profile: null, pull: null, made, lock: null })
        goHome()
        if (newPart) studio.getState().select([newPart])
        say(`${name} added: a square blank turned to your profile. Its turning sheet has the caliper sizes.`)
      },
      openToProject() {
        const sk = planeSketch(studio.getState().project, get().plane)
        if (!sk || !sk.entities.length) { say('Draw the front of the piece first: Line or Rectangle on the Front plane, then Keep as sketch.', true); return }
        set({ toProjectId: sk.id })
      },
      toggleArc() {
        const s = get()
        if (s.tool !== 'outline' || !s.pts.length) { say('Click the first corner, then press Arc to curve the next edge.', true); return }
        set({ arc: !s.arc, arcVia: null, lock: null })
        say(!s.arc ? 'Arc: click a point the curve passes through, then where it ends. Or type the end with R and a radius (12@0 R8).' : 'Straight edges again.')
      },
      setPull(pull) { set({ pull }) },
      finishPull(d) {
        const s = get()
        const dist = d ?? s.pull
        if (s.face) {
          if (dist === null || dist === undefined || !snap64(dist)) { say('Drag the face or type how far to move it', true); return false }
          const f = s.face
          if (!apply({ id: stepId(), kind: 'pushpull', on: { partId: f.boardId, axis: f.axis, side: f.side }, distance: snap64(dist) })) return false
          set({ face: null, pull: null })
          say(`Moved the face ${formatInches(snap64(dist))}. Click another face, or choose a tool.`)
          return true
        }
        if (!s.profile) return false
        const wood = studio.getState().project.woods.find(w => w.id === s.woodId)
        const raw = dist ?? wood?.thickness ?? 0.75
        const dd = toStock(raw)
        // Pulled into the part it was sketched on: a cut that deep (a pocket), or through.
        if (s.planeBoardId && s.planeFace && dd < 0) {
          const b = studio.getState().project.boards.find(x => x.id === s.planeBoardId)
          if (!apply({ id: stepId(), kind: 'cut', on: s.planeFace, profile: s.profile, depth: -dd })) return false
          set({ profile: null, pull: null })
          const extent = b ? Math.abs(worldBox(b).max[s.planeFace.axis] - worldBox(b).min[s.planeFace.axis]) : Infinity
          say(-dd >= extent - 1e-6 ? 'Cut through. Sketch another shape, or choose a tool.' : `Cut ${formatInches(snap64(-dd))} deep. Sketch another shape, or choose a tool.`)
          return true
        }
        const made = s.made + 1
        const name = `Part ${made}`
        const newId = newPartId()
        const ok = apply({ id: stepId(), kind: 'pull', name, plane: s.plane, ...(s.planeFace ? { on: s.planeFace } : {}), profile: s.profile, distance: dd, woodId: s.woodId, partId: newId })
        if (!ok) return false
        const made0 = studio.getState().project.boards.find(b => b.id === newId)
        const note = made0 && made0.outline && made0.thickness > Math.max(made0.width, made0.length) ? `${name} is thicker than it is wide; check how it will be cut, or pull a rectangle for a block.` : undefined
        set({ profile: null, pull: null, made, lock: null })
        goHome()
        if (newId) studio.getState().select([newId])
        const made1 = studio.getState().project.boards.find(b => b.id === newId)
        const block = made1 && isBlock(made1)
        say(note ?? (block ? `${name} is a block. Press Split into panels to turn it into sides, top, bottom and shelves, or keep sketching.` : `${name} added. Sketch the next shape, or choose a tool.`))
        return true
      },
      pickFace(boardId, axis, side) {
        const s = get()
        const b = studio.getState().project.boards.find(x => x.id === boardId)
        if (!b) return
        if (!isAxisAligned(b)) { say('Pick a face of a square-set part', true); return }
        if (s.tool === 'pushpull') {
          set({ face: { boardId, axis, side }, pull: null })
          say(`${b.name}: drag or type how far to move that face (negative pushes in), then click or press Enter.`)
          return
        }
        if (s.tool === 'offset') {
          // The click that sets the distance, or finishes the pull, lands on the part too.
          if (s.offsetFrom || s.profile) return
          resetStep()
          set({ planeKind: 'face', plane: facePlane(b, axis, side), planeBoardId: boardId, planeFace: { partId: boardId, axis, side }, offsetFrom: faceOutline(studio.getState().project, b, axis, side) })
          say(`${b.name}: click how far in from the edge, or type it, like 3/4 (-1 goes out past the edge).`)
          return
        }
        if (s.tool === 'face' || s.tool === null) {
          resetStep()
          const thick = localAxes(b).thickness.axis === axis
          set({ planeKind: 'face', plane: facePlane(b, axis, side), planeBoardId: boardId, planeFace: { partId: boardId, axis, side }, tool: 'rect' })
          say(`Sketching on ${b.name}'s ${thick ? 'face' : 'edge'}. Draw a shape; pull it out to add a part, or into the part (negative) to cut a pocket that deep, or through.`)
        }
      },
      pickPart(boardId, at) {
        const s = get()
        const st = studio.getState()
        const b = st.project.boards.find(x => x.id === boardId)
        if (!b) return
        if (s.tool === 'erase') {
          set({ rub: { lines: [], parts: [boardId] } })
          s.eraseRubbed()
          return
        }
        if (s.tool === 'paint') {
          const woods = st.project.woods
          const to = woods.find(w => w.id === s.woodId), was = woods.find(w => w.id === b.woodId)
          if (!to) { say('Choose a wood at the top first.', true); return }
          st.select([boardId])
          if (b.woodId === to.id) { say(`${b.name} is already ${to.name}. Click another part.`); return }
          // A part cut from stock takes the new stock's thickness; a block or odd-sized part keeps the size it was drawn.
          const stock = !!was && Math.abs(was.thickness - b.thickness) < 1e-6
          st.apply(p => (stock ? changeWood(p, boardId, to.id) : { ...p, boards: p.boards.map(x => (x.id === boardId ? { ...x, woodId: to.id } : x)) }))
          const now = studio.getState().project.boards.find(x => x.id === boardId)
          if (now?.woodId !== to.id) return
          say(`${b.name} is ${to.name} now${now.thickness !== b.thickness ? `, ${formatInches(now.thickness)} thick like that stock` : ''}. Click another part, or choose another wood.`)
          return
        }
        if (s.tool === 'move') {
          // A part is already held: the next click, on any part (itself too), is where it goes, dropped onto the plane.
          if (s.picks.length && s.moveFrom && at) { s.clickAt(s.lock && s.hover ? s.hover : worldToPlane(s.plane, at).q); return }
          const w = worldBox(b)
          const p0 = at ?? { x: (w.min.x + w.max.x) / 2, y: (w.min.y + w.max.y) / 2, z: (w.min.z + w.max.z) / 2 }
          const q = worldToPlane(s.plane, p0).q
          set({ picks: [boardId], moveFrom: { x: snap64(q.x), y: snap64(q.y) }, moveAt: { x: snap64(p0.x), y: snap64(p0.y), z: snap64(p0.z) }, hover: null })
          if (s.lock) follow(s.lock)
          st.select([boardId])
          say(`${b.name}: click where it goes, or type how far (6,0 or 12@90 along the ${s.plane.label.toLowerCase()}; 0,0,12 lifts it a foot).`)
          return
        }
        if (s.tool === 'rotate') {
          set({ picks: [boardId] })
          st.select([boardId])
          say(`${b.name}: type the angle to turn it ${AXIS_WORDS[turnAxis()]} (like 90 or -15), or press Turn 90°.`)
          return
        }
        if (s.tool !== 'join' && s.tool !== 'subtract') return
        if (!s.picks.length || s.picks[0] === boardId) {
          set({ picks: [boardId] })
          st.select([boardId])
          say(s.tool === 'join' ? `${b.name}: now click the part to glue onto it.` : `${b.name}: now click the part whose shape to cut out of it.`)
          return
        }
        const first = s.picks[0]
        const firstName = st.project.boards.find(x => x.id === first)?.name ?? 'the part'
        const ok = s.tool === 'join'
          ? apply({ id: stepId(), kind: 'join', partId: first, otherId: boardId })
          : apply({ id: stepId(), kind: 'subtract', partId: first, toolId: boardId, keepTool: s.keepTool })
        set({ picks: [] })
        if (!ok) return
        st.select([first])
        say(s.tool === 'join' ? `${b.name} is glued onto ${firstName}; they are one part now.` : `${b.name}'s shape is cut out of ${firstName}${s.keepTool ? '' : ` and ${b.name} is gone`}.`)
      },
      tapeAt(at) {
        const s = get()
        const p = { x: snap64(at.x), y: snap64(at.y), z: snap64(at.z) }
        if (!s.tapeFrom) { set({ tapeFrom: p, tapeLast: null, hover: null }); if (s.lock) follow(s.lock); say('Now click the second point.'); return }
        // Locked: the measured point is the one shown on the axis, not whatever is behind it.
        tapeSay(s.tapeFrom, s.lock && s.hover ? planeToWorld(s.plane, s.hover) : p)
      },
      turn(degrees) {
        const s = get()
        const id = s.picks[0]
        const b = studio.getState().project.boards.find(x => x.id === id)
        if (!b) { say('Click the part to turn first', true); return false }
        const ax = turnAxis()
        studio.getState().apply(p => rotateBoard(p, id, ax, degrees))
        studio.getState().select([id])
        say(`Turned ${b.name} ${Math.abs(degrees)}°. Type another angle, or click another part.`)
        return true
      },
      setKeepTool(keepTool) { set({ keepTool }) },
      cancelStep() {
        const s = get()
        if (s.pts.length || s.profile || s.face || s.offsetFrom || s.picks.length || s.tapeFrom || s.tapeLast || s.lock) { resetStep(); say(HINTS[s.tool ?? 'rect']) }
        else set({ tool: null, message: 'Choose a tool.' })
      },
      splitSelected() {
        const sel = studio.getState().selection
        const b = studio.getState().project.boards.find(x => x.id === sel[0])
        if (sel.length !== 1 || !b || !isBlock(b)) { say('Select one block (a solid at least 4" on every side) to split into panels', true); return false }
        set({ splitId: b.id })
        studio.getState().setView({ cabinet: 'case' })
        return true
      }
    }
  })
}

export const modeling = createModelStore()
export function useModeling<T>(sel: (s: ReturnType<typeof modeling.getState>) => T): T {
  return useStore(modeling, sel)
}
