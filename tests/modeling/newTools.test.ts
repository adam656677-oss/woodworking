// @vitest-environment jsdom
import { vi } from 'vitest'
vi.hoisted(() => { ;(window as any).aa = { setDirty: () => {}, setTitle: () => {}, writeAutosave: async () => {}, saveUserWoods: async () => {}, loadUserWoods: async () => [] } })
import { worldBox } from '../../src/model/geometry'
import { emptyProject } from '../../src/model/woods'
import { bulgeForDepth } from '../../src/modeling/arcs'
import { modeling } from '../../src/modeling/modelStore'
import { insetAt, offsetOutline } from '../../src/modeling/offset'
import { studio } from '../../src/ui/store'

const m = () => modeling.getState()
const boards = () => studio.getState().project.boards
const slab = (size = '20 x 10', thick = '2') => { m().setTool('rect'); m().type('0'); m().clickAt({ x: 0, y: 0 }); m().type(size); m().type(thick); return boards().at(-1)! }

beforeEach(() => {
  studio.setState({ project: emptyProject('t'), selection: [], screen: 'master' } as never)
  m().stop()
  m().start()
})

test('Arc: two ends and a bow make a half-round part', () => {
  m().setTool('arc')
  m().clickAt({ x: 0, y: 0 })
  m().clickAt({ x: 12, y: 0 })
  m().clickAt({ x: 5, y: 6 })
  expect(m().profile).toMatchObject({ kind: 'poly', bulges: [-1, 0] })
  m().type('1')
  expect(worldBox(boards()[0])).toEqual({ min: { x: 0, y: 0, z: 0 }, max: { x: 12, y: 6, z: 1 } })
})

test('Arc: every size can be typed, and a negative bow goes the other way', () => {
  m().setTool('arc')
  m().type('0,0')
  expect(m().type('12@0')).toBe(true)
  expect(m().type('-3')).toBe(true)
  m().type('1')
  const w = worldBox(boards()[0])
  expect(w.min.y).toBeCloseTo(-3, 3)
  expect(w.max.y).toBeCloseTo(0, 3)
})

test('Arc: a point on the line, or the same end twice, is refused', () => {
  m().setTool('arc')
  m().clickAt({ x: 0, y: 0 })
  m().clickAt({ x: 0, y: 0 })
  expect(m().error).toBe(true)
  m().clickAt({ x: 8, y: 0 })
  m().clickAt({ x: 4, y: 0 })
  expect(m().error).toBe(true)
  expect(m().profile).toBeNull()
})

test('the bow is measured square to the line between the ends', () => {
  expect(bulgeForDepth({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 9, y: -5 })).toBeCloseTo(1)
  expect(bulgeForDepth({ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 2.5, y: 1 })).toBeCloseTo(0.5)
})

test('Offset then a push makes a tray; Undo takes the pocket back', () => {
  const b = slab()
  m().setTool('offset')
  m().pickFace(b.id, 'z', 'max')
  expect(m().type('3/4')).toBe(true)
  expect(m().profile).toEqual({ kind: 'rect', a: { x: 0.75, y: 0.75 }, b: { x: 19.25, y: 9.25 } })
  expect(m().type('-1')).toBe(true)
  expect(boards()).toHaveLength(1)
  expect(boards()[0].modelCuts).toHaveLength(1)
  studio.getState().undo()
  expect(boards()[0].modelCuts ?? []).toHaveLength(0)
})

test('Offset right through leaves a frame, and outward makes an overhanging top', () => {
  const b = slab()
  m().setTool('offset')
  m().pickFace(b.id, 'z', 'max')
  m().type('-1')
  m().type('1')
  expect(worldBox(boards()[1])).toEqual({ min: { x: -1, y: -1, z: 2 }, max: { x: 21, y: 11, z: 3 } })
  m().setTool('offset')
  m().pickFace(boards()[1].id, 'z', 'max')
  m().type('2')
  m().type('-1')
  expect(boards()[1].outline).toBeTruthy()
})

test('Offset: works on every face, by click, and says when nothing would be left', () => {
  const b = slab()
  for (const [axis, side] of [['x', 'min'], ['x', 'max'], ['y', 'min'], ['y', 'max'], ['z', 'min'], ['z', 'max']] as const) {
    m().setTool('offset')
    m().pickFace(b.id, axis, side)
    const from = m().offsetFrom!
    const mid = from.reduce((s, q) => ({ x: s.x + q.x / 4, y: s.y + q.y / 4 }), { x: 0, y: 0 })
    expect(insetAt(from, mid)).toBe(axis === 'z' ? 5 : 1)
    expect(m().type('50')).toBe(false)
    expect(m().error).toBe(true)
    m().type('1/4')
    expect(m().profile).toBeTruthy()
  }
})

test('Offset of a round part stays round', () => {
  m().setTool('circle')
  m().clickAt({ x: 10, y: 10 })
  m().type('6')
  m().type('1')
  m().setTool('offset')
  m().pickFace(boards()[0].id, 'z', 'max')
  m().type('1')
  const p = m().profile!
  expect(p.kind).toBe('poly')
  if (p.kind === 'poly') for (const q of p.pts) { const r = Math.hypot(q.x - 10, q.y - 10); expect(r).toBeGreaterThan(4.9); expect(r).toBeLessThan(5.1) }
  expect(m().type('-1/2')).toBe(true)
  expect(offsetOutline([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 4 }], 3)).toBeNull()
})

test('Paint: stock takes the new thickness, a block keeps its size', () => {
  const woods = studio.getState().project.woods
  const from = woods.find(w => w.id === 'ply-3-4')!, to = woods.find(w => w.kind === 'lumber' && w.thickness !== from.thickness)!
  const sheet = slab('30 x 12', '3/4'), block = slab('8 x 8', '6')
  m().setTool('paint')
  m().setWood(to.id)
  m().pickPart(sheet.id)
  m().pickPart(block.id)
  const [a, b] = boards()
  expect(a).toMatchObject({ woodId: to.id, thickness: to.thickness })
  expect(b).toMatchObject({ woodId: to.id, thickness: block.thickness, width: block.width, length: block.length })
  m().pickPart(sheet.id)
  expect(m().message).toContain('already')
  studio.getState().undo()
  expect(boards()[1].woodId).toBe('ply-3-4')
})

test('choosing a plane keeps the drawing tool in use', () => {
  for (const t of ['line', 'arc', 'rotate', 'circle'] as const) { m().setTool(t); m().setPlane('front'); expect(m().tool).toBe(t) }
  m().setTool('pushpull'); m().setPlane('side'); expect(m().tool).toBe('rect')
})
