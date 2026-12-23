// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from 'vitest'
vi.hoisted(() => { ;(window as any).aa = { setDirty: () => {}, setTitle: () => {}, writeAutosave: async () => {}, saveUserWoods: async () => {}, loadUserWoods: async () => [] } })
import { emptyProject } from '../../src/model/woods'
import { axisBetween, axisInPlane, planeAlong } from '../../src/modeling/axes'
import { facePlane, FLOOR, FRONT, planeToWorld } from '../../src/modeling/core'
import { liveLine, modeling } from '../../src/modeling/modelStore'
import { eraseLines, planeSketches } from '../../src/modeling/planeSketch'
import { pointOf } from '../../src/sketch/geometry'
import { studio } from '../../src/ui/store'

const m = () => modeling.getState()
const project = () => studio.getState().project
/** Every kept line's ends in the world. */
const lines = () => planeSketches(project()).flatMap(sk => sk.entities.flatMap(e => (e.kind === 'line' ? [[e.a, e.b].map(id => planeToWorld(sk.plane!, pointOf(sk, id)))] : [])))

beforeEach(() => {
  studio.setState({ project: emptyProject('t'), selection: [], screen: 'master' } as never)
  m().stop()
  m().start()
})

test('axisBetween names the axis a line runs along, or none', () => {
  const o = { x: 1, y: 2, z: 3 }
  expect(axisBetween(o, { ...o, x: -5 })).toBe('x')
  expect(axisBetween(o, { ...o, y: 9 })).toBe('y')
  expect(axisBetween(o, { ...o, z: 9 })).toBe('z')
  expect(axisBetween(o, { x: 2, y: 3, z: 3 })).toBeNull()
  expect(axisBetween(o, o)).toBeNull()
})

test('planeAlong keeps the plane when it can, turns it when it must, and gives up on a shape it would bend', () => {
  const p = { x: 4, y: 6, z: 0 }
  expect(planeAlong(FLOOR, [p], 'x')).toBe('same')
  expect(planeAlong(FLOOR, [p], 'z')).toMatchObject({ kind: 'front', plane: { origin: { y: 6 } } })
  expect(planeAlong(FLOOR, [{ x: 4, y: 0, z: 0 }, { x: 4, y: 6, z: 0 }], 'z')).toMatchObject({ kind: 'side' })
  expect(planeAlong(FLOOR, [{ x: 0, y: 0, z: 0 }, { x: 4, y: 6, z: 0 }], 'z')).toBeNull()
  expect(axisInPlane(FRONT, 'y')).toBeNull()
})

test('Line locked to blue goes straight up from the floor; then green from there; the lock lets go each time', () => {
  m().setTool('line')
  m().clickAt({ x: 4, y: 6 })
  m().setLock('z')
  expect(m().lock).toBe('z')
  expect(m().type('12')).toBe(true)
  expect(m().lock).toBeNull()
  m().setLock('y')
  m().type('5')
  expect(lines()).toEqual([
    [{ x: 4, y: 6, z: 0 }, { x: 4, y: 6, z: 12 }],
    [{ x: 4, y: 6, z: 12 }, { x: 4, y: 11, z: 12 }]
  ])
  // Ending the line goes back to the floor.
  m().cancelStep()
  expect(m().plane).toEqual(FLOOR)
  expect(m().planeKind).toBe('floor')
})

test('following the blue axis without a lock draws up it on the click', () => {
  m().setTool('line')
  m().clickAt({ x: 0, y: 0 })
  m().hoverAt({ x: 3, y: 3 }, { axis: 'z', t: 8 })
  expect(liveLine(m())).toMatchObject({ to: { x: 0, y: 0, z: 8 }, axis: 'z' })
  m().clickAt({ x: 3, y: 3 })
  expect(lines()).toEqual([[{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 8 }]])
})

test('typed 3,4 stays on the plane even while the pointer follows the blue axis', () => {
  m().setTool('line')
  m().clickAt({ x: 0, y: 0 })
  m().hoverAt({ x: 3, y: 3 }, { axis: 'z', t: 8 })
  m().type('3,4')
  expect(lines()).toEqual([[{ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 0 }]])
})

test('a typed length goes toward the pointer along the lock; the same axis again unlocks', () => {
  m().setTool('line')
  m().clickAt({ x: 10, y: 0 })
  m().setLock('x')
  m().hoverAt({ x: 5, y: 0 })
  m().type('4')
  expect(lines()[0][1]).toEqual({ x: 6, y: 0, z: 0 })
  m().setLock('z')
  expect(m().planeKind).toBe('front')
  m().setLock('z')
  expect(m().lock).toBeNull()
  expect(m().plane).toEqual(FLOOR)
  expect(m().pts).toEqual([{ x: 6, y: 0 }])
})

test('an outline already across the floor refuses the blue axis and says why', () => {
  m().setTool('outline')
  for (const q of [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: 4 }]) m().clickAt(q)
  m().setLock('z')
  expect(m()).toMatchObject({ lock: null, error: true, planeKind: 'floor' })
  expect(m().message).toContain('Z axis points off it')
})

test('Rectangle locked to green stands up, and the next shape is back on the floor', () => {
  m().setTool('rect')
  m().clickAt({ x: 2, y: 5 })
  m().setLock('y')
  expect(m().planeKind).toBe('front')
  m().type('10 x 8')
  m().type('2')
  const b = project().boards[0]
  expect(b).toBeDefined()
  expect(m()).toMatchObject({ planeKind: 'floor', lock: null, home: null })
  // Its front face is on the plane through the first corner.
  expect(facePlane(b, 'y', 'max').origin.y).toBeCloseTo(5)
})

test('Move locked to blue only lifts, stays locked for the next part, and Tape measures along its lock', () => {
  m().setTool('rect'); m().clickAt({ x: 0, y: 0 }); m().type('10 x 10'); m().type('2')
  const id = project().boards[0].id
  m().setTool('move')
  m().pickPart(id, { x: 5, y: 5, z: 2 })
  m().setLock('z')
  m().type('6')
  expect(project().boards[0].position).toMatchObject({ z: 6 })
  expect(m()).toMatchObject({ lock: 'z', planeKind: 'floor' })
  m().pickPart(id, { x: 5, y: 5, z: 8 })
  expect(m().planeKind).toBe('front')
  m().type('-6')
  expect(project().boards[0].position).toMatchObject({ x: 0, y: 0, z: 0 })
  m().setTool('tape')
  expect(m().lock).toBeNull()
  m().tapeAt({ x: 1, y: 1, z: 0 })
  m().setLock('z')
  m().hoverAt({ x: 1, y: 7 })
  m().tapeAt({ x: 9, y: 9, z: 7 })
  expect(m().tapeLast).toEqual({ a: { x: 1, y: 1, z: 0 }, b: { x: 1, y: 1, z: 7 } })
})

test('Eraser: marks lines and parts, removes them together, and one undo brings all of it back', () => {
  m().setTool('rect'); m().clickAt({ x: 20, y: 20 }); m().type('5 x 5'); m().type('2')
  m().setTool('line'); m().clickAt({ x: 0, y: 0 }); m().clickAt({ x: 5, y: 0 }); m().clickAt({ x: 5, y: 5 })
  m().setTool('erase')
  const sk = planeSketches(project())[0]
  const refs = sk.entities.map(e => ({ sketchId: sk.id, entityId: e.id }))
  m().rubOver(refs[0], false)
  m().rubOver(refs[0], true)
  expect(m().rub.lines).toHaveLength(1)
  m().eraseRubbed()
  expect(m().message).toContain('Line erased')
  // The corner the other line still uses stays.
  expect(lines()).toEqual([[{ x: 5, y: 0, z: 0 }, { x: 5, y: 5, z: 0 }]])
  m().rubOver(refs[1], true)
  m().rubOver(project().boards[0].id, true)
  m().eraseRubbed()
  expect(m().message).toContain('1 line and 1 part erased')
  expect(planeSketches(project())).toHaveLength(0)
  expect(project().boards).toHaveLength(0)
  studio.getState().undo()
  expect(lines()).toHaveLength(1)
  expect(project().boards).toHaveLength(1)
  expect(eraseLines(project(), [])).toBe(project())
})
