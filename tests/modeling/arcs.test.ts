import { arcCircle, arcExtremes, bulgeForRadius, bulgeThrough, flattenOutline, outlineBounds } from '../../src/modeling/arcs'
import { FLOOR, profileProblem, pullProfile } from '../../src/modeling/core'
import { worldBox } from '../../src/model/geometry'
import { outlinePolygons } from '../../src/model/shaped'
import { emptyProject } from '../../src/model/woods'

test('three points give the arc through them: a half circle below a→b is counter-clockwise (+1)', () => {
  expect(bulgeThrough({ x: 0, y: 0 }, { x: 1, y: -1 }, { x: 2, y: 0 })).toBeCloseTo(1, 9)
  expect(bulgeThrough({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 0 })).toBeCloseTo(-1, 9)
  expect(bulgeThrough({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 })).toBeNull()
  // A quarter of a 10" circle.
  const r = 10, m = { x: r * Math.cos(Math.PI / 4), y: r * Math.sin(Math.PI / 4) }
  const b = bulgeThrough({ x: r, y: 0 }, m, { x: 0, y: r })!
  const c = arcCircle({ x: r, y: 0 }, { x: 0, y: r }, b)
  expect(c.c.x).toBeCloseTo(0, 9); expect(c.c.y).toBeCloseTo(0, 9); expect(c.r).toBeCloseTo(10, 9)
  expect(c.sweep).toBeCloseTo(Math.PI / 2, 9)
})

test('a radius gives the shorter arc, either way; too small a radius is refused', () => {
  expect(bulgeForRadius({ x: 0, y: 0 }, { x: 2, y: 0 }, 1)).toBeCloseTo(1, 9)
  expect(bulgeForRadius({ x: 0, y: 0 }, { x: 2, y: 0 }, -1)).toBeCloseTo(-1, 9)
  expect(bulgeForRadius({ x: 0, y: 0 }, { x: 2, y: 0 }, 0.9)).toBeNull()
  expect(Math.abs(bulgeForRadius({ x: 0, y: 0 }, { x: 2, y: 0 }, 10)!)).toBeLessThan(0.06)
})

test('exact bounds include an arc\'s furthest point, not only its ends', () => {
  // A 10 x 5 "D": straight along the bottom, a half circle back over the top.
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }]
  expect(arcExtremes(pts[1], pts[0], 1).some(p => Math.abs(p.y - 5) < 1e-9)).toBe(true)
  const b = outlineBounds(pts, [0, 1])
  expect(b.minX).toBeCloseTo(0, 9); expect(b.maxX).toBeCloseTo(10, 9); expect(b.minY).toBeCloseTo(0, 9); expect(b.maxY).toBeCloseTo(5, 9)
  expect(flattenOutline(pts, [0, 1]).length).toBeGreaterThan(20)
})

test('an outline with an arc pulls into a shaped part with a true curve, exactly where it was drawn', () => {
  const D = { kind: 'poly' as const, pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }], bulges: [0, 1] }
  expect(profileProblem(D)).toBeNull()
  const r = pullProfile(emptyProject('a'), FLOOR, D, 0.75, 'ply-3-4', 'Arch') as { project: ReturnType<typeof emptyProject>; id: string }
  const b = r.project.boards.find(x => x.id === r.id)!
  expect([b.width, b.length]).toEqual([5, 10])
  const w = worldBox(b)
  expect(w.min).toEqual({ x: 0, y: 0, z: 0 })
  expect(w.max.x).toBeCloseTo(10, 9); expect(w.max.y).toBeCloseTo(5, 9)
  const sk = r.project.sketches!.find(s => s.id === b.outline!.sketchId)!
  expect(sk.entities.map(e => e.kind).sort()).toEqual(['arc', 'line'])
  expect(outlinePolygons(r.project, b)!.outer.length).toBeGreaterThan(20)
})
