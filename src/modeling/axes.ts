// The three drawing axes, coloured the way SketchUp colours them: X red (left to right), Y green (front to back),
// Z blue (up and down). Works out which axis a line runs along, and which flat plane a locked line can be drawn on.
import type { Axis } from '../model/geometry'
import type { Vec3 } from '../model/types'
import type { Pt } from '../sketch/types'
import { FLOOR, FRONT, offsetPlane, SIDE, worldToPlane, type WorkPlane } from './core'

export const AXES: Axis[] = ['x', 'y', 'z']
export const AXIS_COLOR: Record<Axis, string> = { x: '#dc2626', y: '#15803d', z: '#2563eb' }
export const AXIS_NAME: Record<Axis, string> = { x: 'Red axis (X)', y: 'Green axis (Y)', z: 'Blue axis (Z)' }
export const AXIS_WAY: Record<Axis, string> = { x: 'left to right', y: 'front to back', z: 'up and down' }
/** Lines being drawn that follow no axis. */
export const OFF_AXIS_COLOR = '#1c1917'

export const axisVec = (a: Axis): Vec3 => ({ x: a === 'x' ? 1 : 0, y: a === 'y' ? 1 : 0, z: a === 'z' ? 1 : 0 })
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z

/** The axis a line from `a` to `b` runs along, if it runs along one. */
export function axisBetween(a: Vec3, b: Vec3): Axis | null {
  const moved = AXES.filter(k => Math.abs(b[k] - a[k]) > 1e-6)
  return moved.length === 1 ? moved[0] : null
}

/** The axis's + direction in the plane's own coordinates; null when it points out of the plane. */
export function axisInPlane(pl: WorkPlane, axis: Axis): Pt | null {
  const v = axisVec(axis)
  return Math.abs(dot(v, pl.n)) > 0.5 ? null : { x: Math.round(dot(v, pl.u)) + 0, y: Math.round(dot(v, pl.v)) + 0 }
}

const holds = (pl: WorkPlane, pts: Vec3[]) => pts.every(p => Math.abs(worldToPlane(pl, p).h) < 1e-6)
export type PlaneChoice = { kind: 'floor' | 'front' | 'side'; plane: WorkPlane }
const through = (kind: PlaneChoice['kind'], p: Vec3): PlaneChoice => {
  const base = kind === 'floor' ? FLOOR : kind === 'front' ? FRONT : SIDE
  return { kind, plane: offsetPlane(base, dot(p, base.n)) }
}

/**
 * A plane that holds every point drawn so far and the axis: 'same' when the current one does, null when none can
 * (a flat outline already drawn on the floor cannot turn upward).
 */
export function planeAlong(current: WorkPlane, pts: Vec3[], axis: Axis): PlaneChoice | 'same' | null {
  if (axisInPlane(current, axis) && holds(current, pts)) return 'same'
  const kinds: PlaneChoice['kind'][] = axis === 'z' ? ['front', 'side'] : axis === 'x' ? ['floor', 'front'] : ['floor', 'side']
  return kinds.map(k => through(k, pts[0])).find(c => holds(c.plane, pts)) ?? null
}

/** The plane a flat shape lies on when it faces along `axis` (Z = flat on the floor), as SketchUp locks a rectangle. */
export function planeFacing(current: WorkPlane, at: Vec3 | null, axis: Axis): PlaneChoice | 'same' {
  if (!axisInPlane(current, axis)) return 'same'
  return through(axis === 'z' ? 'floor' : axis === 'y' ? 'front' : 'side', at ?? { x: 0, y: 0, z: 0 })
}
