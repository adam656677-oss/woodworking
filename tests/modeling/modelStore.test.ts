// @vitest-environment jsdom
import { vi } from 'vitest'
vi.hoisted(() => {
  ;(globalThis as any).window = globalThis.window ?? globalThis
  ;(window as any).aa = {
    openProject: async () => null, saveProject: async () => {}, saveAs: async () => null, writeAutosave: async () => {},
    readUntitledAutosave: async () => null, deleteAutosave: async () => {}, exportCsv: async () => null, print: async () => {},
    loadUserWoods: async () => [], saveUserWoods: async () => {}, setDirty: () => {}, setTitle: () => {}, onSaveRequest: () => {}, closeAfterSave: () => {}
  }
})
import { worldBox } from '../../src/model/geometry'
import { emptyProject } from '../../src/model/woods'
import { modeling, parseSigned } from '../../src/modeling/modelStore'
import { studio } from '../../src/ui/store'

const m = () => modeling.getState()
const boards = () => studio.getState().project.boards

beforeEach(() => {
  studio.setState({ project: emptyProject('t'), selection: [], screen: 'master' } as never)
  m().stop()
  m().start()
})

test('rectangle: two clicks, then a typed distance makes a part; undo takes it back', () => {
  m().setTool('rect')
  m().clickAt({ x: 0, y: 0 })
  m().clickAt({ x: 30, y: 12 })
  expect(m().profile).toMatchObject({ kind: 'rect' })
  expect(m().type('3/4')).toBe(true)
  // 3/4 typed with 23/32 plywood: matched to the plywood's real thickness.
  expect(boards()).toHaveLength(1)
  expect(worldBox(boards()[0])).toEqual({ min: { x: 0, y: 0, z: 0 }, max: { x: 30, y: 12, z: 0.71875 } })
  expect(studio.getState().selection).toEqual([boards()[0].id])
  studio.getState().undo()
  expect(boards()).toHaveLength(0)
})

test('rectangle by typed size from the first corner; Enter with no distance uses the wood thickness', () => {
  m().setTool('rect')
  m().clickAt({ x: 2, y: 3 })
  m().hoverAt({ x: 10, y: 10 })
  expect(m().type('24 x 12')).toBe(true)
  expect(m().finishPull()).toBe(true)
  expect(worldBox(boards()[0])).toEqual({ min: { x: 2, y: 3, z: 0 }, max: { x: 26, y: 15, z: 0.71875 } })
})

test('circle with a typed radius, pulled 1-1/2', () => {
  m().setTool('circle')
  m().clickAt({ x: 10, y: 10 })
  m().type('6')
  m().type('1-1/2')
  expect(boards()[0]).toMatchObject({ width: 12, length: 12, thickness: 1.5 })
  expect(boards()[0].outline).toBeTruthy()
})

test('outline by typed lengths and offsets, closed by typing back to the start', () => {
  m().setTool('outline')
  m().type('0,0')
  m().type('20@0')
  m().type('0,4')
  m().type('-16,0')
  m().type('0,8')
  m().type('-4,0')
  expect(m().pts).toHaveLength(6)
  m().type('0,-12')
  expect(m().profile).toMatchObject({ kind: 'poly' })
  m().type('3/4')
  expect(boards()[0]).toMatchObject({ width: 12, length: 20 })
})

test('sketching on a part face and pulling into it cuts through it', () => {
  m().setTool('rect')
  m().clickAt({ x: 0, y: 0 }); m().clickAt({ x: 30, y: 12 }); m().type('3/4')
  const id = boards()[0].id
  m().setTool('face')
  m().pickFace(id, 'z', 'max')
  expect(m().planeKind).toBe('face')
  m().clickAt({ x: 13, y: 5 }); m().clickAt({ x: 17, y: 7 })
  expect(m().type('-1')).toBe(true)
  expect(boards()).toHaveLength(1)
  expect(boards()[0].outline).toBeTruthy()
})

test('push/pull a face by a typed amount', () => {
  m().setTool('rect')
  m().clickAt({ x: 0, y: 0 }); m().clickAt({ x: 30, y: 12 }); m().type('3/4')
  const id = boards()[0].id
  m().setTool('pushpull')
  m().pickFace(id, 'x', 'max')
  expect(m().type('6')).toBe(true)
  expect(worldBox(boards()[0]).max.x).toBe(36)
})

test('a block is offered for splitting; a thin part is not', () => {
  m().setTool('rect')
  m().clickAt({ x: 0, y: 0 }); m().clickAt({ x: 30, y: 12 }); m().type('36')
  expect(m().message).toMatch(/Split into panels/)
  expect(m().splitSelected()).toBe(true)
  expect(m().splitId).toBe(boards()[0].id)
  expect(studio.getState().cabinet).toBe('case')
})

test('mistakes are explained, not applied', () => {
  m().setTool('rect')
  m().clickAt({ x: 0, y: 0 })
  expect(m().type('banana')).toBe(false)
  expect(m().error).toBe(true)
  m().clickAt({ x: 0, y: 5 })
  expect(m().message).toMatch(/width and height/)
  expect(boards()).toHaveLength(0)
  expect(parseSigned('-1-1/2')).toBe(-1.5)
})

test('outline with arcs: Arc then two clicks, or a typed R radius; closing with an arc', () => {
  m().setTool('outline')
  m().clickAt({ x: 0, y: 0 })
  m().clickAt({ x: 10, y: 0 })
  m().toggleArc()
  expect(m().arc).toBe(true)
  m().clickAt({ x: 15, y: 5 })
  m().clickAt({ x: 10, y: 10 })
  expect(m().bulges[1]).toBeCloseTo(1, 9)
  expect(m().arc).toBe(false)
  m().clickAt({ x: 0, y: 10 })
  m().clickAt({ x: 0, y: 0 })
  expect(m().profile).toMatchObject({ kind: 'poly', bulges: [0, expect.closeTo(1, 9), 0, 0] })
  m().type('3/4')
  expect(boards()[0]).toMatchObject({ width: 10, length: 15 })
})

test('a typed R radius curves an edge, and closing back to the start can be an arc', () => {
  m().setTool('outline')
  m().type('0,0')
  m().type('20@0')
  expect(m().type('-20,0 R10')).toBe(true)
  expect(m().profile).toMatchObject({ kind: 'poly' })
  m().type('3/4')
  expect(boards()[0]).toMatchObject({ width: 10, length: 20 })
  expect(m().type('3,4 R1')).toBe(false)
})

test('Line: clicks chain lines into the plane sketch; Esc ends the chain; Keep as sketch leaves a shape flat', () => {
  m().setPlane('front')
  m().setTool('line')
  m().clickAt({ x: 0, y: 0 })
  m().clickAt({ x: 30, y: 0 })
  m().type('0,36')
  expect(studio.getState().project.sketches?.find(s => s.plane)?.entities).toHaveLength(2)
  m().cancelStep()
  expect(m().pts).toEqual([])
  m().setTool('rect')
  m().clickAt({ x: 0, y: 0 }); m().clickAt({ x: 30, y: 36 })
  m().keepAsSketch()
  expect(boards()).toHaveLength(0)
  expect(studio.getState().project.sketches?.find(s => s.plane)?.entities).toHaveLength(6)
  m().openToProject()
  expect(m().toProjectId).toBe(studio.getState().project.sketches?.find(s => s.plane)?.id)
})

test('Turn sketch into a project needs a kept sketch on the plane', () => {
  m().setPlane('front')
  m().openToProject()
  expect(m().toProjectId).toBeNull()
  expect(m().error).toBe(true)
})

test('Revolve: draw half a leg with Outline on the Front wall and spin it into a turned part', () => {
  m().setPlane('front')
  m().setTool('outline')
  for (const t of ['0,0', '0.75,0', '0,6', '-0.25,14', '0.375,6', '0,2', '-0.875,0']) m().type(t)
  m().type('0,-28')
  expect(m().profile).toMatchObject({ kind: 'poly' })
  m().revolve()
  const b = boards()[0]
  expect(b.turning).toMatchObject({ style: 'custom', top: 0, bottom: 0 })
  expect(b.length).toBe(28)
  expect(m().message).toMatch(/turning sheet/)
})

/** A 30 x 12 x 3/4 part at the origin on the floor. */
function onePart() {
  m().setTool('rect')
  m().clickAt({ x: 0, y: 0 })
  m().clickAt({ x: 30, y: 12 })
  m().type('3/4')
  return boards()[0].id
}

test('Move: pick a part, then click where it goes on the plane, or type how far', () => {
  const id = onePart()
  m().setTool('move')
  m().pickPart(id, { x: 5, y: 5, z: 0.71875 })
  expect(m().picks).toEqual([id])
  m().clickAt({ x: 11, y: 8 })
  expect(worldBox(boards()[0]).min).toEqual({ x: 6, y: 3, z: 0 })
  expect(m().picks).toEqual([])
  // Typed: along the plane, length@angle, then x,y,z to lift it.
  m().pickPart(id)
  expect(m().type('-6,0')).toBe(true)
  expect(worldBox(boards()[0]).min).toEqual({ x: 0, y: 3, z: 0 })
  m().pickPart(id)
  expect(m().type('3@90')).toBe(true)
  expect(worldBox(boards()[0]).min).toEqual({ x: 0, y: 6, z: 0 })
  m().pickPart(id)
  expect(m().type('0,0,12')).toBe(true)
  expect(worldBox(boards()[0]).min).toEqual({ x: 0, y: 6, z: 12 })
  expect(m().type('5,5')).toBe(false)
  expect(m().error).toBe(true)
  studio.getState().undo()
  expect(worldBox(boards()[0]).min).toEqual({ x: 0, y: 6, z: 0 })
})

test('Rotate: a picked part turns about its center, about the plane it faces', () => {
  const id = onePart()
  const before = { ...boards()[0].rotation }
  m().setTool('rotate')
  expect(m().type('90')).toBe(false)
  m().pickPart(id)
  expect(m().type('90')).toBe(true)
  const w = worldBox(boards()[0])
  // 30 x 12 turned flat on the floor becomes 12 x 30, still centered on (15, 6).
  expect(w.max.x - w.min.x).toBeCloseTo(12)
  expect(w.max.y - w.min.y).toBeCloseTo(30)
  expect((w.min.x + w.max.x) / 2).toBeCloseTo(15)
  expect((w.min.y + w.max.y) / 2).toBeCloseTo(6)
  // Turning back the other way puts it as it was.
  expect(m().turn(-90)).toBe(true)
  expect(boards()[0].rotation).toEqual(before)
})

test('Tape: two points give the distance and how far along each direction', () => {
  m().setTool('tape')
  m().clickAt({ x: 0, y: 0 })
  expect(m().tapeFrom).toEqual({ x: 0, y: 0, z: 0 })
  m().tapeAt({ x: 3, y: 4, z: 12 })
  expect(m().message).toContain('13" apart')
  expect(m().message).toContain('front to back 4"')
  expect(m().tapeLast).toEqual({ a: { x: 0, y: 0, z: 0 }, b: { x: 3, y: 4, z: 12 } })
  expect(m().tapeFrom).toBeNull()
})

test('Eraser: a clicked part goes, and undo brings it back', () => {
  const id = onePart()
  m().setTool('erase')
  m().pickPart(id)
  expect(boards()).toHaveLength(0)
  expect(m().message).toContain('erased')
  studio.getState().undo()
  expect(boards()).toHaveLength(1)
})
