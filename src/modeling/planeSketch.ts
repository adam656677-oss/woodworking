// Sketches kept in 3D: lines and shapes drawn on a plane and left flat (not pulled into a solid). Each plane has one
// kept sketch; on the Front plane it can become a whole project ("Turn sketch into a project").
import { newId } from '../model/ids'
import type { Project } from '../model/types'
import { snap64 } from '../model/units'
import type { Pt, Sketch, SketchEntity } from '../sketch/types'
import { pointIdsOf, tidy } from '../sketch/modify'
import { arcCircle } from './arcs'
import type { Profile, WorkPlane } from './core'

const sameV = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.z - b.z) < 1e-6
export const samePlane = (a: WorkPlane, b: WorkPlane) => sameV(a.origin, b.origin) && sameV(a.u, b.u) && sameV(a.v, b.v)

/** The kept sketch on this plane, if any. */
export const planeSketch = (p: Project, pl: WorkPlane): Sketch | undefined => p.sketches?.find(s => s.plane && samePlane(s.plane, pl))

/** All kept 3D sketches (for drawing them in the 3D view). */
export const planeSketches = (p: Project): Sketch[] => (p.sketches ?? []).filter(s => !!s.plane)

/** Adds shapes to this plane's kept sketch (making the sketch the first time). Points closer than 1/64" are shared. */
function withSketch(p: Project, pl: WorkPlane, add: (sk: Sketch, point: (q: Pt) => string) => void): Project {
  const old = planeSketch(p, pl)
  const sk: Sketch = old
    ? { ...old, points: [...old.points], entities: [...old.entities] }
    : { id: newId('s'), name: `${pl.label} sketch`, mode: 'precise', points: [], entities: [], constraints: [], plane: { origin: pl.origin, u: pl.u, v: pl.v, n: pl.n, label: pl.label } }
  const point = (q: Pt) => {
    const x = snap64(q.x), y = snap64(q.y)
    const hit = sk.points.find(o => Math.abs(o.x - x) < 1e-9 && Math.abs(o.y - y) < 1e-9)
    if (hit) return hit.id
    const id = newId('p')
    sk.points.push({ id, x, y })
    return id
  }
  add(sk, point)
  return { ...p, sketches: old ? (p.sketches ?? []).map(s => (s.id === old.id ? sk : s)) : [...(p.sketches ?? []), sk] }
}

/** A straight line on the plane. */
export function addLine(p: Project, pl: WorkPlane, a: Pt, b: Pt): Project {
  return withSketch(p, pl, (sk, point) => {
    const ia = point(a), ib = point(b)
    if (ia !== ib) sk.entities.push({ id: newId('s'), kind: 'line', a: ia, b: ib } as SketchEntity)
  })
}

/** A closed shape left flat on the plane instead of pulled into a solid. */
export function keepProfile(p: Project, pl: WorkPlane, profile: Profile): Project {
  return withSketch(p, pl, (sk, point) => {
    if (profile.kind === 'circle') {
      sk.entities.push({ id: newId('s'), kind: 'circle', center: point(profile.c), r: snap64(profile.r) } as SketchEntity)
      return
    }
    const pts = profile.kind === 'rect'
      ? [profile.a, { x: profile.b.x, y: profile.a.y }, profile.b, { x: profile.a.x, y: profile.b.y }]
      : profile.pts
    const bulges = profile.kind === 'poly' ? profile.bulges ?? [] : []
    const ids = pts.map(point)
    ids.forEach((a, i) => {
      const b = ids[(i + 1) % ids.length], bulge = bulges[i] ?? 0
      if (!bulge) { sk.entities.push({ id: newId('s'), kind: 'line', a, b } as SketchEntity); return }
      const { c } = arcCircle(pts[i], pts[(i + 1) % pts.length], bulge)
      const cid = newId('p')
      sk.points.push({ id: cid, x: c.x, y: c.y })
      sk.entities.push({ id: newId('s'), kind: 'arc', center: cid, start: bulge > 0 ? a : b, end: bulge > 0 ? b : a } as SketchEntity)
    })
  })
}

/** Clears this plane's kept sketch. */
export function clearPlaneSketch(p: Project, pl: WorkPlane): Project {
  const old = planeSketch(p, pl)
  return old ? { ...p, sketches: (p.sketches ?? []).filter(s => s.id !== old.id) } : p
}

/** A line or shape kept in 3D, named so it can be picked and erased. */
export type LineRef = { sketchId: string; entityId: string }

/** Rubs out single lines and shapes; a sketch with nothing left goes too. */
export function eraseLines(p: Project, refs: LineRef[]): Project {
  if (!refs.length) return p
  return {
    ...p,
    sketches: (p.sketches ?? []).flatMap(sk => {
      const go = new Set(refs.filter(r => r.sketchId === sk.id).map(r => r.entityId))
      if (!go.size) return [sk]
      const entities = sk.entities.filter(e => !go.has(e.id))
      return entities.length ? [tidy({ ...sk, entities }, sk.entities.filter(e => go.has(e.id)).flatMap(pointIdsOf))] : []
    })
  }
}
