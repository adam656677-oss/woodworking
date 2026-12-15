import { FLOOR, FRONT, offsetPlane } from '../../src/modeling/core'
import { addLine, clearPlaneSketch, keepProfile, planeSketch, planeSketches } from '../../src/modeling/planeSketch'
import { readFrontView } from '../../src/sketch/frontView'
import { emptyProject } from '../../src/model/woods'

test('lines and kept shapes collect in one sketch per plane, sharing corner points', () => {
  let p = emptyProject('k')
  p = addLine(p, FRONT, { x: 0, y: 0 }, { x: 30, y: 0 })
  p = addLine(p, FRONT, { x: 30, y: 0 }, { x: 30, y: 36 })
  p = addLine(p, FLOOR, { x: 0, y: 0 }, { x: 5, y: 0 })
  expect(planeSketches(p)).toHaveLength(2)
  const front = planeSketch(p, FRONT)!
  expect(front.entities).toHaveLength(2)
  expect(front.points).toHaveLength(3)
  expect(front.plane!.label).toBe('Front')
  // A different height of the floor is a different plane.
  expect(planeSketch(p, offsetPlane(FLOOR, 12))).toBeUndefined()
  p = clearPlaneSketch(p, FLOOR)
  expect(planeSketches(p)).toHaveLength(1)
})

test('a case drawn on the Front plane (outline kept, two shelf lines) reads as a case with shelves', () => {
  let p = emptyProject('k')
  p = keepProfile(p, FRONT, { kind: 'rect', a: { x: 0, y: 0 }, b: { x: 30, y: 36 } })
  p = addLine(p, FRONT, { x: 0, y: 12 }, { x: 30, y: 12 })
  p = addLine(p, FRONT, { x: 0, y: 24 }, { x: 30, y: 24 })
  const view = readFrontView(planeSketch(p, FRONT)!, 0.75)
  expect(view.style).toBe('lines')
  expect(view.pieces.filter(x => x.kind === 'board').length).toBeGreaterThanOrEqual(6)
})

test('kept shapes keep their arcs and circles', () => {
  let p = keepProfile(emptyProject('k'), FRONT, { kind: 'poly', pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }], bulges: [0, 1] })
  p = keepProfile(p, FRONT, { kind: 'circle', c: { x: 20, y: 5 }, r: 2 })
  expect(planeSketch(p, FRONT)!.entities.map(e => e.kind).sort()).toEqual(['arc', 'circle', 'line'])
})
