import { expect, it } from 'vitest'
import { applySuggestions, suggestJoints } from '../../src/joinery/suggest'
import { boardForBox } from '../../src/modeling/core'
import { addBoard } from '../../src/model/ops'
import type { Project } from '../../src/model/types'
import { emptyProject } from '../../src/model/woods'

type B = [name: string, wood: string, min: [number, number, number], max: [number, number, number]]
function build(parts: B[]): Project {
  let p = emptyProject('Case')
  for (const [name, woodId, a, b] of parts) {
    p = addBoard(p, { woodId, name, ...boardForBox({ min: { x: a[0], y: a[1], z: a[2] }, max: { x: b[0], y: b[1], z: b[2] } }) }).project
  }
  return p
}
const bookcase = () => build([
  ['Left', 'ply-3-4', [0, 0, 0], [0.71875, 12, 30]],
  ['Right', 'ply-3-4', [23.28125, 0, 0], [24, 12, 30]],
  ['Shelf', 'ply-3-4', [0.71875, 0, 14], [23.28125, 11.78125, 14.71875]],
  ['Top', 'ply-3-4', [0.71875, 0, 29.28125], [23.28125, 11.78125, 30]],
  ['Back', 'ply-1-4', [0.71875, 11.78125, 0], [23.28125, 12, 30]]
])
const names = (p: Project) => (id: string) => p.boards.find(b => b.id === id)!.name

it('suggests a dado for a shelf, a rabbet for the top at the end of a side, and a rabbet for a thin back', () => {
  const p = bookcase()
  const n = names(p)
  const s = suggestJoints(p).map(x => `${n(x.host)}<${n(x.partner)}:${x.pick}`)
  expect(s).toEqual(expect.arrayContaining(['Left<Shelf:dado', 'Right<Shelf:dado', 'Left<Top:rabbet', 'Right<Top:rabbet', 'Left<Back:rabbet', 'Right<Back:rabbet']))
  for (const x of suggestJoints(p)) expect(x.offers).toContain(x.pick)
})

it('adds the chosen joints in one go, and does not suggest a pair again once it is joined', () => {
  const p = bookcase()
  const s = suggestJoints(p)
  const r = applySuggestions(p, s.map(x => ({ host: x.host, partner: x.partner, type: x.pick })))
  expect(r.skipped).toEqual([])
  expect(r.project.joints.length).toBe(s.length)
  expect(r.project.joints.filter(j => j.type === 'dado')).toHaveLength(2)
  expect(suggestJoints(r.project)).toEqual([])
})

it('suggests nothing for parts that do not touch', () => {
  expect(suggestJoints(build([['A', '2x4', [0, 0, 0], [3.5, 1.5, 24]], ['B', '2x4', [10, 0, 0], [13.5, 1.5, 24]]]))).toEqual([])
})

it('suggests pocket screws where a rail end meets a stile edge (face frame)', () => {
  const p = build([
    ['Stile', '1x2', [0, 0, 0], [1.5, 0.75, 30]],
    ['Rail', '1x2', [1.5, 0, 10], [20, 0.75, 11.5]]
  ])
  expect(suggestJoints(p).map(x => x.pick)).toEqual(['pocketScrew'])
})
