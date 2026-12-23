// What the Custom tools draw in the 3D view: the sketch plane's grid, the shape being drawn, the solid being pulled,
// and the face being pushed. Pointer positions are worked out on the plane (a click is a press without a drag, so
// dragging still orbits the view).
import { Html, Line } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { worldBox, type Axis } from '../../model/geometry'
import type { Vec3 } from '../../model/types'
import type { Pt } from '../../sketch/types'
import { studio, useStudio } from '../../ui/store'
import { arcPoints, bulgeForDepth, bulgeThrough } from '../arcs'
import { planeToWorld, profilePolygon, pushPullFace, worldToPlane, type Profile, type WorkPlane } from '../core'
import { AXES, AXIS_COLOR, AXIS_NAME, axisInPlane, axisVec, OFF_AXIS_COLOR } from '../axes'
import { anchorOf, liveLine, markPullClick, modeling, partClickedRecently, useModeling } from '../modelStore'
import { eraserHit } from './eraserHit'
import { insetAt, offsetOutline } from '../offset'

const GRID = 1 / 4
const SNAP_TOL = 0.35
/** How close (in pixels) the pointer must be to an axis for the line to follow it. */
const AXIS_PX = 8
/** How far the drawn axes run from the corner of the design. */
const AXIS_LENGTH = 600
const toGrid = (v: number) => Math.round(v / GRID) * GRID
const tv = (v: Vec3) => new THREE.Vector3(v.x, v.y, v.z)

/** Corners of parts lying on the plane, in plane coordinates (to snap to). */
function cornersOnPlane(pl: WorkPlane): Pt[] {
  const out: Pt[] = []
  for (const b of studio.getState().project.boards) {
    const w = worldBox(b)
    for (const x of [w.min.x, w.max.x]) for (const y of [w.min.y, w.max.y]) for (const z of [w.min.z, w.max.z]) {
      const { q, h } = worldToPlane(pl, { x, y, z })
      if (Math.abs(h) < 1e-6) out.push(q)
    }
  }
  return out
}

/** The nearest corner to snap to, if one is close. */
function cornerNear(pl: WorkPlane, q: Pt, extra: Pt[]): Pt | null {
  let best: Pt | null = null, bd = SNAP_TOL
  for (const c of [...extra, ...cornersOnPlane(pl)]) { const d = Math.hypot(c.x - q.x, c.y - q.y); if (d < bd) { bd = d; best = c } }
  return best
}

/** The solid a profile makes when pulled `d` along the plane's normal. */
function pullGeometry(pl: WorkPlane, profile: Profile, d: number): THREE.BufferGeometry {
  const poly = profilePolygon(profile)
  const shape = new THREE.Shape(poly.map(p => new THREE.Vector2(p.x, p.y)))
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.abs(d), bevelEnabled: false })
  const m = new THREE.Matrix4().makeBasis(tv(pl.u), tv(pl.v), tv(pl.n))
  m.setPosition(tv(pl.origin).addScaledVector(tv(pl.n), Math.min(0, d)))
  g.applyMatrix4(m)
  return g
}

export function ModelLayer() {
  const s = useModeling(x => x)
  const project = useStudio(x => x.project)
  const { camera, gl, scene } = useThree()
  const lastMove = useRef<((e?: PointerEvent) => void) | null>(null)

  // Pointer → plane, and pointer → distance along a normal (for pulling).
  useEffect(() => {
    if (!s.active) return
    const el = gl.domElement
    const ray = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      const rc = new THREE.Raycaster()
      rc.setFromCamera(ndc, camera)
      return rc.ray
    }
    /** A world point on the screen, in pixels. */
    const px = (v: THREE.Vector3) => { const r = el.getBoundingClientRect(), n = v.clone().project(camera); return { x: r.left + ((n.x + 1) / 2) * r.width, y: r.top + ((1 - n.y) / 2) * r.height } }
    type Aim = { q: Pt; free: { axis: Axis; t: number } | null }
    /** Where the pointer is on the plane: along the locked axis, on a corner, along an axis it is close to, or on the grid. */
    const aim = (e: PointerEvent): Aim | null => {
      const st = modeling.getState()
      const pl = st.plane
      const from = anchorOf(st)
      const fromQ = from && worldToPlane(pl, from).q
      const lockDir = st.lock && axisInPlane(pl, st.lock)
      if (st.lock && from && fromQ && lockDir) {
        const t = along(e, tv(from), tv(axisVec(st.lock)))
        return t === null ? null : { q: { x: fromQ.x + lockDir.x * toGrid(t), y: fromQ.y + lockDir.y * toGrid(t) }, free: null }
      }
      const near = (axis: Axis) => {
        // How far the pointer is from the axis through the last point, on the screen, and how far along it is.
        const t = from && along(e, tv(from), tv(axisVec(axis)))
        if (!from || t === null || Math.abs(toGrid(t)) < GRID) return null
        const p = px(tv(from).addScaledVector(tv(axisVec(axis)), t))
        const d = Math.hypot(p.x - e.clientX, p.y - e.clientY)
        return d <= AXIS_PX ? { axis, t: toGrid(t), d } : null
      }
      const hit = new THREE.Vector3()
      const on = ray(e).intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(tv(pl.n), tv(pl.origin)), hit)
      const q = on && worldToPlane(pl, { x: hit.x, y: hit.y, z: hit.z }).q
      const corner = q && cornerNear(pl, q, st.tool === 'outline' && st.pts.length >= 3 ? [st.pts[0]] : [])
      if (corner) return { q: corner, free: null }
      const best = AXES.filter(a => axisInPlane(pl, a) || st.tool === 'line').map(near).filter(n => n !== null).sort((a, b) => a.d - b.d)[0]
      if (best && fromQ) {
        const d = axisInPlane(pl, best.axis)
        if (d) return { q: { x: fromQ.x + d.x * best.t, y: fromQ.y + d.y * best.t }, free: null }
        return { q: q ?? fromQ, free: { axis: best.axis, t: best.t } }
      }
      return q && { q: { x: toGrid(q.x), y: toGrid(q.y) }, free: null }
    }
    /** How far along `dir` from `from` the pointer ray passes closest (to 1/16"). */
    const along = (e: PointerEvent, from: THREE.Vector3, dir: THREE.Vector3) => {
      const r = ray(e)
      const w0 = from.clone().sub(r.origin)
      const a = dir.dot(dir), b = dir.dot(r.direction), c = r.direction.dot(r.direction), d = dir.dot(w0), e2 = r.direction.dot(w0)
      const den = a * c - b * b
      // Looking almost straight along it, a hair's movement would be miles.
      if (Math.abs(den) < 1e-3 * a * c) return null
      const t = (b * e2 - c * d) / den
      return Math.round(t * 16) / 16
    }
    let down: { x: number; y: number } | null = null
    // The eraser's drag: where it was last, so a quick swipe misses nothing it crossed.
    let rubbing: { x: number; y: number } | null = null
    const rub = (e: PointerEvent, more: boolean) => modeling.getState().rubOver(eraserHit(e.clientX, e.clientY, el, camera, scene, e.pointerType === 'touch' ? 16 : 8), more)
    const rubTo = (e: PointerEvent) => {
      if (!rubbing) { rub(e, false); return }
      const { x, y } = rubbing
      const steps = Math.min(40, Math.max(1, Math.ceil(Math.hypot(e.clientX - x, e.clientY - y) / 6)))
      for (let i = 1; i <= steps; i++) modeling.getState().rubOver(eraserHit(x + ((e.clientX - x) * i) / steps, y + ((e.clientY - y) * i) / steps, el, camera, scene, e.pointerType === 'touch' ? 16 : 8), true)
      rubbing = { x: e.clientX, y: e.clientY }
    }
    let last: PointerEvent | null = null
    const move = (e: PointerEvent) => {
      last = e
      const st = modeling.getState()
      if (st.tool === 'erase') { rubTo(e); return }
      if (st.profile) {
        const poly = profilePolygon(st.profile)
        const c = { x: poly.reduce((s, p) => s + p.x, 0) / poly.length, y: poly.reduce((s, p) => s + p.y, 0) / poly.length }
        const t = along(e, tv(planeToWorld(st.plane, c)), tv(st.plane.n))
        if (t !== null) st.setPull(t)
        return
      }
      if (st.face) {
        const b = studio.getState().project.boards.find(x => x.id === st.face!.boardId)
        if (!b) return
        const w = worldBox(b)
        const ax = st.face.axis, sign = st.face.side === 'max' ? 1 : -1
        const centre = new THREE.Vector3((w.min.x + w.max.x) / 2, (w.min.y + w.max.y) / 2, (w.min.z + w.max.z) / 2)
        centre[ax] = w[st.face.side][ax]
        const t = along(e, centre, new THREE.Vector3(ax === 'x' ? sign : 0, ax === 'y' ? sign : 0, ax === 'z' ? sign : 0))
        if (t !== null) st.setPull(t)
        return
      }
      if (st.tool === 'rect' || st.tool === 'circle' || st.tool === 'outline' || st.tool === 'line' || st.tool === 'arc' || (st.tool === 'offset' && st.offsetFrom) || st.tool === 'tape' || (st.tool === 'move' && st.picks.length)) { const a = aim(e); st.hoverAt(a?.q ?? null, a?.free) }
    }
    lastMove.current = () => { if (last) move(last) }
    const dropRub = () => { rubbing = null; modeling.getState().rubOver(null, false) }
    const press = (e: PointerEvent) => {
      // A second finger turns or zooms the view; it is not erasing.
      if (!e.isPrimary) { down = null; if (rubbing) dropRub(); return }
      if (e.button !== 0) return
      down = { x: e.clientX, y: e.clientY }
      if (modeling.getState().tool === 'erase') { el.setPointerCapture(e.pointerId); rub(e, false); rubbing = down }
    }
    const release = (e: PointerEvent) => {
      if (e.button !== 0 || !down) return
      if (rubbing) { rubTo(e); rubbing = null; down = null; modeling.getState().eraseRubbed(); return }
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y)
      down = null
      if (moved > 4) return
      const st = modeling.getState()
      if (st.profile || st.face) { markPullClick(); st.finishPull(); return }
      if (st.tool === 'rect' || st.tool === 'circle' || st.tool === 'outline' || st.tool === 'line' || st.tool === 'arc' || (st.tool === 'offset' && st.offsetFrom)) {
        const a = aim(e)
        if (a) { st.hoverAt(a.q, a.free); st.clickAt(a.q) }
      }
      // Move and Tape also take clicks on parts; wait for the part's own click, and stand down if it came.
      if (st.tool === 'move' || st.tool === 'tape') {
        const a = aim(e), q = a?.q
        // A finger does not hover first; a locked point is read from where it touched.
        if (q && anchorOf(st)) st.hoverAt(q)
        if (q) setTimeout(() => { if (!partClickedRecently()) modeling.getState().clickAt(q) }, 0)
      }
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerdown', press)
    el.addEventListener('pointerup', release)
    el.addEventListener('pointercancel', dropRub)
    return () => { lastMove.current = null; el.removeEventListener('pointercancel', dropRub); el.removeEventListener('pointermove', move); el.removeEventListener('pointerdown', press); el.removeEventListener('pointerup', release) }
  }, [s.active, camera, gl, scene])
  // Locking or unlocking an axis shows at once, before the pointer moves again.
  useEffect(() => { lastMove.current?.() }, [s.lock])

  const grid = useMemo(() => {
    if (!s.active) return null
    const pl = s.plane
    const c = s.hover ?? s.pts[0] ?? { x: 0, y: 0 }
    const cx = Math.round(c.x / 12) * 12, cy = Math.round(c.y / 12) * 12
    const fine: Vec3[] = [], bold: Vec3[] = []
    for (let i = -48; i <= 48; i += 1) {
      const arr = i % 12 === 0 ? bold : fine
      arr.push(planeToWorld(pl, { x: cx + i, y: cy - 48 }, 0.01), planeToWorld(pl, { x: cx + i, y: cy + 48 }, 0.01))
      arr.push(planeToWorld(pl, { x: cx - 48, y: cy + i }, 0.01), planeToWorld(pl, { x: cx + 48, y: cy + i }, 0.01))
    }
    const geo = (pts: Vec3[]) => new THREE.BufferGeometry().setFromPoints(pts.map(tv))
    return { fine: geo(fine), bold: geo(bold) }
    // Re-centre the grid as the pointer moves a foot.
  }, [s.active, s.plane, s.hover && Math.round(s.hover.x / 12), s.hover && Math.round(s.hover.y / 12), s.pts.length > 0]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!s.active) return null
  const pl = s.plane
  const live = liveLine(s)
  const liveColor = live?.axis ? AXIS_COLOR[live.axis] : OFF_AXIS_COLOR
  const W = (q: Pt) => tv(planeToWorld(pl, q, 0.02))
  // The shape being drawn.
  let draft: THREE.Vector3[] | null = null
  if (!s.profile && s.pts.length) {
    const a = s.pts[0], h = s.hover
    if (s.tool === 'rect' && h) draft = profilePolygon({ kind: 'rect', a, b: h }).map(W).concat(W(a))
    else if (s.tool === 'circle' && h) { const r = Math.hypot(h.x - a.x, h.y - a.y); if (r > 0) { const poly = profilePolygon({ kind: 'circle', c: a, r }); draft = poly.map(W).concat(W(poly[0])) } }
    else if (s.tool === 'arc' && h && s.pts.length > 1) draft = [...arcPoints(a, s.pts[1], bulgeForDepth(a, s.pts[1], h)), s.pts[1], a].map(W)
    else if (s.tool === 'outline') {
      // Edges so far (arcs as curves), then a live edge to the pointer: an arc through the clicked point if one is waiting.
      const done = s.pts.slice(0, -1).flatMap((p, i) => arcPoints(p, s.pts[i + 1], s.bulges[i] ?? 0))
      const last = s.pts[s.pts.length - 1]
      const liveBulge = s.arcVia && h ? bulgeThrough(last, s.arcVia, h) ?? 0 : 0
      const edge = s.arc && h ? [...arcPoints(last, h, liveBulge), h] : [last]
      draft = [...done, ...edge].map(W)
    }
  }
  // Offset: the copied edge where the next click would put it.
  if (s.offsetFrom) {
    const at = s.hover ? offsetOutline(s.offsetFrom, insetAt(s.offsetFrom, s.hover)) : null
    const poly = at ? profilePolygon(at) : s.offsetFrom
    draft = [...poly, poly[0]].map(W)
  }
  const pullD = s.profile ? s.pull ?? project.woods.find(w => w.id === s.woodId)?.thickness ?? 0.75 : 0
  const solid = s.profile && Math.abs(pullD) > 1e-6 ? pullGeometry(pl, s.profile, pullD) : null
  const outline = s.profile ? profilePolygon(s.profile).map(W) : null
  // Push/Pull preview: the part's new box.
  let faceBox: THREE.Box3 | null = null
  if (s.face && s.pull) {
    const r = pushPullFace(project, s.face.boardId, s.face.axis, s.face.side, s.pull)
    const b = 'error' in r ? null : r.boards.find(x => x.id === s.face!.boardId)
    if (b) { const w = worldBox(b); faceBox = new THREE.Box3(tv(w.min), tv(w.max)) }
  }
  // Move preview: the held part where the next click would put it.
  let moveBox: THREE.Box3 | null = null
  if (s.tool === 'move' && s.picks.length && s.moveFrom && s.hover) {
    const b = project.boards.find(x => x.id === s.picks[0])
    if (b) {
      const from = planeToWorld(pl, s.moveFrom), to = planeToWorld(pl, s.hover)
      const w = worldBox(b), d = new THREE.Vector3(to.x - from.x, to.y - from.y, to.z - from.z)
      moveBox = new THREE.Box3(tv(w.min).add(d), tv(w.max).add(d))
    }
  }
  // Tape: the line being measured (to the pointer), or the last one measured.
  const tapeLine = s.tool !== 'tape' ? null : s.tapeFrom && s.hover ? null : s.tapeLast ? [tv(s.tapeLast.a), tv(s.tapeLast.b)] : null
  const lockFrom = s.lock ? anchorOf(s) : null
  const erasing = project.boards.filter(b => s.rub.parts.includes(b.id)).map(b => ({ id: b.id, box: worldBox(b) }))
  return (
    <group name="modeling">
      {/* The three axes from the corner of the design, solid one way and dashed the other, like SketchUp's. */}
      {AXES.map(a => {
        const end = tv(axisVec(a)).multiplyScalar(AXIS_LENGTH), lift = a === 'z' ? 0 : 0.015
        const o = new THREE.Vector3(0, 0, lift)
        return <group key={a} name={`axis-${a}`}>
          <Line points={[o, end.clone().add(o)]} color={AXIS_COLOR[a]} lineWidth={2} />
          <Line points={[o, end.clone().negate().add(o)]} color={AXIS_COLOR[a]} lineWidth={1.25} dashed dashSize={0.75} gapSize={0.75} />
        </group>
      })}
      {s.lock && lockFrom && <Line points={[-1, 1].map(k => tv(lockFrom).addScaledVector(tv(axisVec(s.lock!)), k * AXIS_LENGTH))} color={AXIS_COLOR[s.lock]} lineWidth={1} transparent opacity={0.45} />}
      {live && <Line points={[tv(live.from), tv(live.to)]} color={liveColor} lineWidth={live.axis ? 3.5 : 2} dashed={s.tool === 'tape' || s.tool === 'move'} dashSize={0.5} gapSize={0.25} />}
      {live?.axis && <Html position={tv(live.to)} style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}>
        <span data-testid="axis-label" className="ml-3 mt-3 block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold text-white shadow" style={{ background: AXIS_COLOR[live.axis] }}>{AXIS_NAME[live.axis]}{s.lock ? ' locked' : ''}</span>
      </Html>}
      {erasing.map(({ id, box }) => <mesh key={id} position={tv(box.min).add(tv(box.max)).multiplyScalar(0.5)} raycast={() => null}>
        <boxGeometry args={[box.max.x - box.min.x + 0.1, box.max.y - box.min.y + 0.1, box.max.z - box.min.z + 0.1]} />
        <meshBasicMaterial color="#dc2626" transparent opacity={0.45} depthWrite={false} />
      </mesh>)}
      {moveBox && <box3Helper args={[moveBox, new THREE.Color('#0a84ff')]} />}
      {tapeLine && <Line points={tapeLine} color="#0a84ff" lineWidth={2} dashed dashSize={0.5} gapSize={0.25} />}
      {s.tool === 'tape' && s.tapeFrom && <mesh position={tv(s.tapeFrom)}><sphereGeometry args={[0.2, 12, 12]} /><meshBasicMaterial color="#0a84ff" /></mesh>}
      {grid && <>
        <lineSegments geometry={grid.fine}><lineBasicMaterial color="#d97706" transparent opacity={0.18} /></lineSegments>
        <lineSegments geometry={grid.bold}><lineBasicMaterial color="#b45309" transparent opacity={0.45} /></lineSegments>
      </>}
      {s.hover && !s.profile && <mesh position={live ? tv(live.to) : W(s.hover)}><sphereGeometry args={[0.18, 12, 12]} /><meshBasicMaterial color={liveColor} /></mesh>}
      {draft && draft.length > 1 && <Line points={draft} color={OFF_AXIS_COLOR} lineWidth={2} />}
      {s.tool === 'outline' && !s.profile && s.pts.map((q, i) => <mesh key={i} position={W(q)}><sphereGeometry args={[i === 0 ? 0.25 : 0.15, 10, 10]} /><meshBasicMaterial color={i === 0 ? '#16a34a' : '#1d4ed8'} /></mesh>)}
      {outline && <Line points={[...outline, outline[0]]} color="#1d4ed8" lineWidth={2} />}
      {solid && <mesh geometry={solid}><meshStandardMaterial color={pullD < 0 && s.planeBoardId ? '#dc2626' : '#f59e0b'} transparent opacity={0.55} /></mesh>}
      {faceBox && <box3Helper args={[faceBox, new THREE.Color('#1d4ed8')]} />}
    </group>
  )
}
