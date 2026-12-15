// The Custom modeling tools' state: which tool, which plane, the clicks and typed sizes so far, and the pull step.
// The 3D view feeds it pointer positions on the plane; the bar feeds it typed sizes. It changes the design through
// the studio store, so every finished step can be undone.
import { createStore, useStore } from 'zustand'
import { isAxisAligned, localAxes, worldBox, type Axis } from '../model/geometry'
import { formatInches, parseInches, snap64 } from '../model/units'
import type { Pt } from '../sketch/types'
import { studio } from '../ui/store'
import { newId } from '../model/ids'
import type { FaceRef, ModelStep } from '../model/types'
import { facePlane, FLOOR, FRONT, isBlock, offsetPlane, profileProblem, SIDE, type Profile, type WorkPlane } from './core'
import { recordStep, runStep } from './history'
import { bulgeForRadius, bulgeThrough } from './arcs'
import { addLine, keepProfile, planeSketch } from './planeSketch'
import { revolveProfile } from './revolve'

export type ModelTool = 'rect' | 'circle' | 'outline' | 'line' | 'pushpull' | 'face' | 'join' | 'subtract'
export type PlaneKind = 'floor' | 'front' | 'side' | 'face'

export type ModelState = {
  active: boolean
  tool: ModelTool | null
  planeKind: PlaneKind
  plane: WorkPlane
  /** The part whose face the plane is on (sketching on a part). */
  planeBoardId: string | null
  /** Which face of it. */
  planeFace: FaceRef | null
  /** Parts picked for Join or Subtract, in order. */
  picks: string[]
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
  line: 'Click where the line starts, then each point it runs to (or type 11-3/4@0 or 3,4). Esc ends the line. Lines stay flat; on the Front plane, Turn sketch into a project reads them as boards.',
  outline: 'Click each corner; type 11-3/4@90 or 3,4 for exact sizes (add R6 for a 6" arc). Arc curves the next edge. Click the first corner (or press Close) to finish.',
  pushpull: 'Click a face of a part, then drag or type how far to move it (negative pushes in).',
  face: 'Click a face of a part to sketch on it.',
  join: 'Click (or pick in the Parts list) the part to keep, then the part to glue onto it. They become one piece of wood.',
  subtract: 'Click (or pick in the Parts list) the part to cut, then the part whose shape to cut out of it (a shelf cuts its dado).'
}

const planeFor = (k: Exclude<PlaneKind, 'face'>): WorkPlane => (k === 'floor' ? FLOOR : k === 'front' ? FRONT : SIDE)

function initial(): ModelState {
  return {
    active: false, tool: null, planeKind: 'floor', plane: FLOOR, planeBoardId: null, planeFace: null, picks: [], keepTool: true, pts: [], bulges: [], arc: false, arcVia: null, hover: null, profile: null, pull: null,
    face: null, woodId: 'ply-3-4', message: '', error: false, made: 0, splitId: null, toProjectId: null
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

export function createModelStore() {
  return createStore<ModelState & {
    start(): void
    stop(): void
    setTool(t: ModelTool | null): void
    setPlane(k: Exclude<PlaneKind, 'face'>, at?: number): void
    setWood(id: string): void
    hoverAt(q: Pt | null): void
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
    pickPart(boardId: string): void
    setKeepTool(keep: boolean): void
    cancelStep(): void
    splitSelected(): boolean
  }>()((set, get) => {
    const say = (message: string, error = false) => set({ message, error })
    const resetStep = () => set({ pts: [], bulges: [], arc: false, arcVia: null, hover: null, profile: null, pull: null, face: null, picks: [] })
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
        if (get().tool !== 'rect' && get().tool !== 'circle' && get().tool !== 'outline') set({ tool: 'rect' })
        say(`Sketching on the ${planeFor(k).label.toLowerCase()}${at ? ` ${at}" out` : ''}. ${HINTS[get().tool ?? 'rect']}`)
      },
      setWood(woodId) { set({ woodId }) },
      hoverAt(hover) { set({ hover }) },
      clickAt(q) {
        const s = get()
        if (s.profile) { s.finishPull(); return }
        if (s.tool === 'rect') {
          if (!s.pts.length) { set({ pts: [q] }); say('Now click the opposite corner, or type the size (like 24 x 12).'); return }
          ready({ kind: 'rect', a: s.pts[0], b: q })
        } else if (s.tool === 'circle') {
          if (!s.pts.length) { set({ pts: [q] }); say('Now click a point on the edge, or type the radius.'); return }
          ready({ kind: 'circle', c: s.pts[0], r: snap64(Math.hypot(q.x - s.pts[0].x, q.y - s.pts[0].y)) })
        } else if (s.tool === 'line') {
          const last = s.pts.at(-1)
          if (!last) { set({ pts: [q] }); say('Click where the line goes to (or type 11-3/4@0 or 3,4). Esc ends the line.'); return }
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
          say(s.pts.length ? 'Next corner (type 11-3/4@90 or 3,4), or click the first corner to close.' : 'Click the next corner, or type its distance (11-3/4@0) or offset (3,4).')
        }
      },
      type(text) {
        const s = get()
        const t = text.trim()
        if (!t) return false
        if (s.profile || s.face) {
          const d = parseSigned(t)
          if (d === null || d === 0) { say('Type a distance like 3/4, 12 or -1-1/2', true); return false }
          return s.finishPull(d)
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
        if (s.tool === 'outline' || s.tool === 'line') {
          const last = s.pts.at(-1)
          if (!last) {
            // A first corner typed as x,y on the plane.
            const xy = /^\s*([^,]+?)\s*,\s*(.+?)\s*$/.exec(t)
            const x = xy ? parseSigned(xy[1]) ?? (xy[1].trim() === '0' ? 0 : null) : null, y = xy ? parseSigned(xy[2]) ?? (xy[2].trim() === '0' ? 0 : null) : null
            if (x === null || y === null) { say('Click the first corner, or type it as x,y', true); return false }
            set({ pts: [{ x, y }] })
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
            const ang = angText !== undefined ? Number(angText) : s.hover ? (Math.atan2(s.hover.y - last.y, s.hover.x - last.x) * 180) / Math.PI : 0
            if (len !== null && len > 0 && Number.isFinite(ang)) next = { x: snap64(last.x + len * Math.cos((ang * Math.PI) / 180)), y: snap64(last.y + len * Math.sin((ang * Math.PI) / 180)) }
          }
          if (!next) { say('Type a length@angle (11-3/4@90) or an offset (3,4)', true); return false }
          if (s.tool === 'line') {
            if (radius !== null) { say('Lines are straight; use Outline with R for an arc.', true); return false }
            s.lineTo(next)
            return true
          }
          let bulge = 0
          if (radius !== null) {
            const b = bulgeForRadius(last, next, radius)
            if (b === null) { say(`A ${formatInches(Math.abs(radius))} radius is too small to reach that far; use at least half the distance.`, true); return false }
            bulge = b
          }
          const first = s.pts[0]
          if (s.pts.length >= (bulge ? 2 : 3) && Math.hypot(next.x - first.x, next.y - first.y) < 1 / 64) { s.closeOutline(bulge); return true }
          set({ pts: [...s.pts, next], bulges: [...s.bulges, bulge], arc: false, arcVia: null })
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
        say('Line added. Keep clicking to go on, or press Esc to end it.')
      },
      keepAsSketch() {
        const s = get()
        if (!s.profile) return
        const pl = s.plane, prof = s.profile
        studio.getState().apply(p => keepProfile(p, pl, prof))
        set({ profile: null, pull: null })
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
        set({ profile: null, pull: null, made })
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
        set({ arc: !s.arc, arcVia: null })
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
        set({ profile: null, pull: null, made })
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
        if (s.tool === 'face' || s.tool === null) {
          resetStep()
          const thick = localAxes(b).thickness.axis === axis
          set({ planeKind: 'face', plane: facePlane(b, axis, side), planeBoardId: boardId, planeFace: { partId: boardId, axis, side }, tool: 'rect' })
          say(`Sketching on ${b.name}'s ${thick ? 'face' : 'edge'}. Draw a shape; pull it out to add a part, or into the part (negative) to cut a pocket that deep, or through.`)
        }
      },
      pickPart(boardId) {
        const s = get()
        if (s.tool !== 'join' && s.tool !== 'subtract') return
        const st = studio.getState()
        const b = st.project.boards.find(x => x.id === boardId)
        if (!b) return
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
      setKeepTool(keepTool) { set({ keepTool }) },
      cancelStep() {
        const s = get()
        if (s.pts.length || s.profile || s.face || s.picks.length) { resetStep(); say(HINTS[s.tool ?? 'rect']) }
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
