// Offset, as in SketchUp: a copy of a face's edge moved in (or out) by the same distance all the way round.
import ClipperLib from 'clipper-lib'
import { isAxisAligned, localAxes, toWorld, worldBox, type Axis } from '../model/geometry'
import { outlinePolygons } from '../model/shaped'
import type { Board, Project } from '../model/types'
import { snap64 } from '../model/units'
import type { Pt } from '../sketch/types'
import { facePlane, rectFromOutline, worldToPlane, type Profile } from './core'

const SCALE = 1e5

/** The outside edge of a part's face, in that face's plane: its drawn shape on the broad faces, else a rectangle. */
export function faceOutline(p: Project, b: Board, axis: Axis, side: 'min' | 'max'): Pt[] | null {
  if (!isAxisAligned(b)) return null
  const pl = facePlane(b, axis, side)
  const shape = localAxes(b).thickness.axis === axis ? outlinePolygons(p, b) : null
  if (shape) return shape.outer.map(q => worldToPlane(pl, toWorld(b, { x: q.x, y: q.y, z: 0 })).q)
  const w = worldBox(b)
  const a = worldToPlane(pl, w.min).q, c = worldToPlane(pl, w.max).q
  return [{ x: a.x, y: a.y }, { x: c.x, y: a.y }, { x: c.x, y: c.y }, { x: a.x, y: c.y }]
}

/** The outline moved `inward` inches in (negative = out), or null when nothing is left. */
export function offsetOutline(outline: Pt[], inward: number): Profile | null {
  const rect = rectFromOutline({ kind: 'poly', pts: outline })
  if (rect?.kind === 'rect') {
    const a = { x: rect.a.x + inward, y: rect.a.y + inward }, b = { x: rect.b.x - inward, y: rect.b.y - inward }
    return b.x - a.x < 1 / 64 || b.y - a.y < 1 / 64 ? null : { kind: 'rect', a, b }
  }
  const path = outline.map(q => ({ X: Math.round(q.x * SCALE), Y: Math.round(q.y * SCALE) }))
  if (!ClipperLib.Clipper.Orientation(path)) path.reverse()
  const off = new ClipperLib.ClipperOffset(4, 0.002 * SCALE)
  off.AddPath(path, ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etClosedPolygon)
  const out: { X: number; Y: number }[][] = []
  off.Execute(out as never, -inward * SCALE)
  // Going in can split a narrow-waisted shape; keep the biggest piece.
  const area = (r: { X: number; Y: number }[]) => Math.abs(ClipperLib.Clipper.Area(r))
  const best = out.sort((r, s) => area(s) - area(r))[0]
  if (!best || best.length < 3) return null
  return { kind: 'poly', pts: best.map(q => ({ x: q.X / SCALE, y: q.Y / SCALE })) }
}

/** How far a point is in from the outline's nearest edge (negative outside it), to 1/16". */
export function insetAt(outline: Pt[], q: Pt): number {
  let best = Infinity, inside = false
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]
    const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy
    const t = len ? Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / len)) : 0
    best = Math.min(best, Math.hypot(q.x - a.x - t * dx, q.y - a.y - t * dy))
    if (a.y > q.y !== b.y > q.y && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  })
  return snap64(Math.round((inside ? best : -best) * 16) / 16)
}
