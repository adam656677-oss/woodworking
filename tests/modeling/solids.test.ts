import { FLOOR, pullProfile } from '../../src/modeling/core'
import { cutInto, joinParts, subtractPart } from '../../src/modeling/solids'
import { cutGeometry, modelCutNotes, pointRemovedBy } from '../../src/model/joints'
import { cutList } from '../../src/model/cutlist'
import { worldBox, toLocal } from '../../src/model/geometry'
import { deserialize, serialize } from '../../src/model/fileFormat'
import type { Project } from '../../src/model/types'
import { emptyProject } from '../../src/model/woods'

const ok = <T,>(r: T | { error: string }): T => { if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error); return r as T }
const part = (p: Project, id: string) => p.boards.find(b => b.id === id)!
/** A 24 × 12 × 3/4 top lying on the floor at the origin. */
function top(): { p: Project; id: string } {
  const r = ok(pullProfile(emptyProject('t'), FLOOR, { kind: 'rect', a: { x: 0, y: 0 }, b: { x: 24, y: 12 } }, 0.75, 'ply-3-4', 'Top', { partId: 'top' }))
  return { p: r.project, id: r.id }
}
const removedAt = (p: Project, id: string, w: { x: number; y: number; z: number }) => {
  const b = part(p, id)
  const l = toLocal(b, w)
  return cutGeometry(p).filter(c => c.boardId === id).some(c => pointRemovedBy(c, l, b))
}

test('a shape pushed part way into the top face is a pocket that deep, with a shop note', () => {
  const { p, id } = top()
  const q = ok(cutInto(p, { partId: id, axis: 'z', side: 'max' }, { kind: 'rect', a: { x: 2, y: 2 }, b: { x: 6, y: 5 } }, 0.25, 'c1'))
  const b = part(q, id)
  expect(b.modelCuts).toHaveLength(1)
  expect(b.outline).toBeUndefined()
  expect(removedAt(q, id, { x: 4, y: 3, z: 0.7 })).toBe(true)
  expect(removedAt(q, id, { x: 4, y: 3, z: 0.4 })).toBe(false)
  expect(removedAt(q, id, { x: 8, y: 3, z: 0.7 })).toBe(false)
  expect(modelCutNotes(b).join()).toMatch(/Pocket .* × 1\/4" deep in the face/)
  expect(cutList(q).rows[0].notes.join()).toMatch(/Pocket/)
})

test('pushed in from the bottom, the pocket opens on the bottom', () => {
  const { p, id } = top()
  // Seen from below, the sketch's x runs the other way.
  const q = ok(cutInto(p, { partId: id, axis: 'z', side: 'min' }, { kind: 'rect', a: { x: -6, y: 2 }, b: { x: -2, y: 5 } }, 0.25, 'c1'))
  expect(removedAt(q, id, { x: 4, y: 3, z: 0.1 })).toBe(true)
  expect(removedAt(q, id, { x: 4, y: 3, z: 0.6 })).toBe(false)
})

test('all the way through the face reshapes the part; a small circle part way in is a stopped hole', () => {
  const { p, id } = top()
  const through = ok(cutInto(p, { partId: id, axis: 'z', side: 'max' }, { kind: 'rect', a: { x: 2, y: 2 }, b: { x: 6, y: 5 } }, 0.75, 'c1'))
  expect(part(through, id).outline).toBeDefined()
  const hole = ok(cutInto(p, { partId: id, axis: 'z', side: 'max' }, { kind: 'circle', c: { x: 10, y: 6 }, r: 0.25 }, 0.5, 'c2'))
  expect(part(hole, id).holes).toEqual([{ diameter: 0.5, u: expect.any(Number), v: expect.any(Number), depth: 0.5, face: expect.any(String) }])
  expect(removedAt(hole, id, { x: 10, y: 6, z: 0.6 })).toBe(true)
  expect(removedAt(hole, id, { x: 10, y: 6, z: 0.1 })).toBe(false)
})

test('a notch cut from an edge goes in from that edge', () => {
  const { p, id } = top()
  // The front edge (y = 0) faces −y; a 2" × 3/8" notch sketched on it, 1" deep.
  const q = ok(cutInto(p, { partId: id, axis: 'y', side: 'min' }, { kind: 'rect', a: { x: 10, y: 0 }, b: { x: 12, y: 0.375 } }, 1, 'n1'))
  expect(removedAt(q, id, { x: 11, y: 0.5, z: 0.2 })).toBe(true)
  expect(removedAt(q, id, { x: 11, y: 1.5, z: 0.2 })).toBe(false)
  expect(removedAt(q, id, { x: 11, y: 0.5, z: 0.6 })).toBe(false)
})

test('a shape that misses the part is refused', () => {
  const { p, id } = top()
  expect(cutInto(p, { partId: id, axis: 'z', side: 'max' }, { kind: 'rect', a: { x: 40, y: 2 }, b: { x: 46, y: 5 } }, 0.25, 'c1')).toEqual({ error: "The shape doesn't touch Top" })
})

test('a shelf subtracted from a side cuts its dado and stays', () => {
  // A side standing up (3/4 thick along x, 12 deep, 30 tall) and a shelf running into it 1/4".
  let p = emptyProject('d')
  p = ok(pullProfile(p, FLOOR, { kind: 'rect', a: { x: 0, y: 0 }, b: { x: 0.75, y: 12 } }, 30, 'ply-3-4', 'Side', { partId: 'side' })).project
  p = ok(pullProfile(p, FLOOR, { kind: 'rect', a: { x: 0.5, y: 0 }, b: { x: 20, y: 12 } }, 0.75, 'ply-3-4', 'Shelf', { partId: 'shelf' })).project
  p = { ...p, boards: p.boards.map(b => (b.id === 'shelf' ? { ...b, position: { ...b.position, z: b.position.z + 10 } } : b)) }
  const q = ok(subtractPart(p, 'side', 'shelf', true, 'd1'))
  expect(q.boards.map(b => b.id).sort()).toEqual(['shelf', 'side'])
  expect(removedAt(q, 'side', { x: 0.6, y: 6, z: 10.4 })).toBe(true)
  expect(removedAt(q, 'side', { x: 0.3, y: 6, z: 10.4 })).toBe(false)
  expect(removedAt(q, 'side', { x: 0.6, y: 6, z: 12 })).toBe(false)
  // Without keeping the tool, it goes.
  const gone = ok(subtractPart(p, 'side', 'shelf', false, 'd1'))
  expect(gone.boards.map(b => b.id)).toEqual(['side'])
  // Parts that don't overlap can't cut each other.
  const apart = { ...p, boards: p.boards.map(b => (b.id === 'shelf' ? { ...b, position: { ...b.position, x: 5 } } : b)) }
  expect('error' in subtractPart(apart, 'side', 'shelf', true, 'd1')).toBe(true)
})

test('two boards edge to edge join into one wider board; an L join makes a shaped part', () => {
  let p = emptyProject('j')
  p = ok(pullProfile(p, FLOOR, { kind: 'rect', a: { x: 0, y: 0 }, b: { x: 30, y: 6 } }, 0.75, 'ply-3-4', 'A', { partId: 'a' })).project
  p = ok(pullProfile(p, FLOOR, { kind: 'rect', a: { x: 0, y: 6 }, b: { x: 30, y: 12 } }, 0.75, 'ply-3-4', 'B', { partId: 'b' })).project
  const wide = ok(joinParts(p, 'a', 'b', 'j-s'))
  expect(wide.boards).toHaveLength(1)
  expect(part(wide, 'a').name).toBe('A')
  expect(worldBox(part(wide, 'a'))).toEqual({ min: { x: 0, y: 0, z: 0 }, max: { x: 30, y: 12, z: 0.75 } })
  // An L: B only covers the left end.
  let l = emptyProject('l')
  l = ok(pullProfile(l, FLOOR, { kind: 'rect', a: { x: 0, y: 0 }, b: { x: 30, y: 6 } }, 0.75, 'ply-3-4', 'A', { partId: 'a' })).project
  l = ok(pullProfile(l, FLOOR, { kind: 'rect', a: { x: 0, y: 6 }, b: { x: 6, y: 20 } }, 0.75, 'ply-3-4', 'B', { partId: 'b' })).project
  const ell = ok(joinParts(l, 'a', 'b', 'j-s'))
  expect(ell.boards).toHaveLength(1)
  expect(part(ell, 'a').outline).toBeDefined()
  expect(worldBox(part(ell, 'a'))).toEqual({ min: { x: 0, y: 0, z: 0 }, max: { x: 30, y: 20, z: 0.75 } })
})

test('a pocket in a joined part stays where it was', () => {
  let p = emptyProject('j')
  p = ok(pullProfile(p, FLOOR, { kind: 'rect', a: { x: 0, y: 0 }, b: { x: 30, y: 6 } }, 0.75, 'ply-3-4', 'A', { partId: 'a' })).project
  p = ok(pullProfile(p, FLOOR, { kind: 'rect', a: { x: 0, y: 6 }, b: { x: 30, y: 12 } }, 0.75, 'ply-3-4', 'B', { partId: 'b' })).project
  p = ok(cutInto(p, { partId: 'b', axis: 'z', side: 'max' }, { kind: 'rect', a: { x: 10, y: 8 }, b: { x: 14, y: 10 } }, 0.25, 'c1'))
  const q = ok(joinParts(p, 'a', 'b', 'j-s'))
  expect(removedAt(q, 'a', { x: 12, y: 9, z: 0.7 })).toBe(true)
  expect(removedAt(q, 'a', { x: 12, y: 3, z: 0.7 })).toBe(false)
})

test('join refuses different woods, parts that do not touch, and parts that only cross', () => {
  let p = emptyProject('j')
  p = ok(pullProfile(p, FLOOR, { kind: 'rect', a: { x: 0, y: 0 }, b: { x: 30, y: 6 } }, 0.75, 'ply-3-4', 'A', { partId: 'a' })).project
  const far = ok(pullProfile(p, FLOOR, { kind: 'rect', a: { x: 0, y: 10 }, b: { x: 30, y: 16 } }, 0.75, 'ply-3-4', 'B', { partId: 'b' })).project
  expect(joinParts(far, 'a', 'b', 's')).toEqual({ error: "A and B don't touch; move them together first" })
  const up = ok(pullProfile(p, FLOOR, { kind: 'rect', a: { x: 0, y: 0 }, b: { x: 0.75, y: 6 } }, 20, 'ply-3-4', 'B', { partId: 'b' })).project
  expect('error' in joinParts(up, 'a', 'b', 's')).toBe(true)
})

test('modeled cuts save and open again', () => {
  const { p, id } = top()
  const q = ok(cutInto(p, { partId: id, axis: 'z', side: 'max' }, { kind: 'rect', a: { x: 2, y: 2 }, b: { x: 6, y: 5 } }, 0.25, 'c1'))
  expect(part(deserialize(serialize(q)), id).modelCuts).toEqual(part(q, id).modelCuts)
})
