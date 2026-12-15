import { expect, it } from 'vitest'
import { evenStep, filletEdges, mirrorCopy, patternCopies } from '../../src/modeling/arrange'
import { boardForBox } from '../../src/modeling/core'
import { worldBox } from '../../src/model/geometry'
import { addBoard } from '../../src/model/ops'
import type { Project } from '../../src/model/types'
import { emptyProject } from '../../src/model/woods'

function withParts(...boxes: [string, string, number[], number[]][]): { p: Project; ids: string[] } {
  let p = emptyProject('T')
  const ids: string[] = []
  for (const [name, woodId, a, b] of boxes) {
    const r = addBoard(p, { woodId, name, ...boardForBox({ min: { x: a[0], y: a[1], z: a[2] }, max: { x: b[0], y: b[1], z: b[2] } }) })
    p = r.project; ids.push(r.id)
  }
  return { p, ids }
}
const ok = <T,>(r: T | { error: string }): T => { if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error); return r as T }

it('mirrors a left side into a right side across the middle of the design', () => {
  const { p, ids } = withParts(['Left', '1x12', [0, 0, 0], [0.75, 11.25, 30]], ['Top', '1x12', [0, 0, 30], [24, 11.25, 30.75]])
  const r = ok(mirrorCopy(p, [ids[0]], 'x'))
  const copy = r.project.boards.find(b => b.id === r.ids[0])!
  expect(copy.name).toBe('Left (mirror)')
  const w = worldBox(copy)
  expect([w.min.x, w.max.x]).toEqual([23.25, 24])
  expect(r.project.boards).toHaveLength(3)
})

it('mirrors a side about the middle of the seat it holds, when the other side is not there yet', () => {
  const { p, ids } = withParts(['Side', '1x12', [0, 0, 0], [0.75, 11.25, 18]], ['Seat', '1x12', [0.75, 0, 17.25], [23.25, 11.25, 18]])
  const r = ok(mirrorCopy(p, [ids[0]], 'x'))
  const w = worldBox(r.project.boards.find(b => b.id === r.ids[0])!)
  expect([w.min.x, w.max.x]).toEqual([23.25, 24])
})

it('will not mirror a part onto itself', () => {
  const { p, ids } = withParts(['Top', '1x12', [0, 0, 30], [24, 11.25, 30.75]])
  expect(mirrorCopy(p, ids, 'x')).toHaveProperty('error')
})

it('repeats a slat in a row, a set distance apart or spread evenly', () => {
  const { p, ids } = withParts(['Slat', '1x4', [0, 0, 0], [3.5, 18, 0.75]])
  const r = ok(patternCopies(p, ids, 'x', 5, 4.5))
  const xs = r.project.boards.map(b => worldBox(b).min.x).sort((a, b) => a - b)
  expect(xs).toEqual([0, 4.5, 9, 13.5, 18])
  expect(r.project.boards.map(b => b.name)).toContain('Slat 5')
  expect(evenStep(5, 20)).toBe(5)
  expect(patternCopies(p, ids, 'x', 3, 2)).toHaveProperty('error') // 2" apart overlaps a 3-1/2" slat
  expect(patternCopies(p, ids, 'x', 1, 5)).toHaveProperty('error')
})

it('rounds the top edges of each picked part, and names a part too thin for the size', () => {
  const { p, ids } = withParts(['Top', '1x12', [0, 0, 0], [24, 11.25, 0.75]], ['Thin', 'ply-1-4', [0, 20, 0], [10, 30, 0.21875]])
  const r = ok(filletEdges(p, ids, 0.25, 'top'))
  expect(r.done).toBe(1)
  expect(r.skipped[0]).toMatch(/^Thin/)
  const top = r.project.boards.find(b => b.id === ids[0])!
  expect(top.edges).toEqual([expect.objectContaining({ profile: 'roundover', size: 0.25, face: 'top', sides: ['left', 'right', 'start', 'end'] })])
  const both = ok(filletEdges(p, [ids[0]], 0.125, 'all', 'chamfer'))
  expect(both.project.boards.find(b => b.id === ids[0])!.edges!.map(e => e.face)).toEqual(['top', 'bottom'])
})
