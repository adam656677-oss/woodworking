import { FLOOR, pullProfile } from '../../src/modeling/core'
import { cutInto } from '../../src/modeling/solids'
import { composeEdits, deleteStep, diffParts, editStep, recordStep, replay, rollTo, runStep, trackEdits, applyEdits } from '../../src/modeling/history'
import { deserialize, serialize } from '../../src/model/fileFormat'
import { worldBox } from '../../src/model/geometry'
import type { ModelStep, Project } from '../../src/model/types'
import { emptyProject } from '../../src/model/woods'

const ok = <T,>(r: T | { error: string }): T => { if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error); return r as T }
const part = (p: Project, id: string) => p.boards.find(b => b.id === id)
/** Runs a step the way the modeling tools do: do it, then put it on the timeline. */
const step = (p: Project, s: ModelStep) => recordStep(p, ok(runStep(p, s)), s)

const pullTop: ModelStep = { id: 's1', kind: 'pull', name: 'Top', plane: FLOOR, profile: { kind: 'rect', a: { x: 0, y: 0 }, b: { x: 24, y: 12 } }, distance: 0.75, woodId: 'ply-3-4', partId: 'top' }
const pocket: ModelStep = { id: 's2', kind: 'cut', on: { partId: 'top', axis: 'z', side: 'max' }, profile: { kind: 'rect', a: { x: 2, y: 2 }, b: { x: 6, y: 5 } }, depth: 0.25 }

function twoSteps() {
  return step(step(emptyProject('h'), pullTop), pocket)
}

test('each modeling step lands on the timeline in order', () => {
  const p = twoSteps()
  expect(p.history!.steps.map(s => s.id)).toEqual(['s1', 's2'])
  expect(p.history!.marker).toBe(2)
  expect(p.history!.base.boards).toEqual([])
  // Rebuilding from the start gives the same parts.
  expect(replay(p, p.history!).boards).toEqual(p.boards)
})

test('changing an earlier step rebuilds the later ones on top of it', () => {
  const p = twoSteps()
  // A thicker top: the pocket still sits in its top face, 1/4" deep.
  const q = ok(editStep(p, 's1', { distance: 1.5 } as Partial<ModelStep>))
  const top = part(q, 'top')!
  expect(top.thickness).toBe(1.5)
  expect(worldBox(top).max.z).toBe(1.5)
  expect(top.modelCuts).toHaveLength(1)
  const c = top.modelCuts![0]
  expect(Math.max(c.from, c.to) - Math.min(c.from, c.to)).toBe(0.25)
  // A deeper pocket.
  const deeper = ok(editStep(q, 's2', { depth: 0.5 } as Partial<ModelStep>))
  const c2 = part(deeper, 'top')!.modelCuts![0]
  expect(Math.abs(c2.to - c2.from)).toBe(0.5)
})

test('an edit that breaks a later step keeps the edit and marks the later step', () => {
  const p = twoSteps()
  // Shrink the top so the pocket (x 2..6) misses it.
  const shrunk = ok(editStep(p, 's1', { profile: { kind: 'rect', a: { x: 0, y: 0 }, b: { x: 1, y: 12 } } } as Partial<ModelStep>))
  expect(part(shrunk, 'top')!.width).toBe(1)
  expect(shrunk.history!.problems?.s2).toMatch(/doesn't touch/)
  // A change that breaks the step itself is refused.
  expect('error' in editStep(p, 's2', { depth: 0 } as Partial<ModelStep>)).toBe(true)
})

test('deleting a step and rolling back rebuild the design', () => {
  const p = twoSteps()
  const noPocket = ok(deleteStep(p, 's2'))
  expect(part(noPocket, 'top')!.modelCuts).toBeUndefined()
  expect(noPocket.history!.steps).toHaveLength(1)
  const back = ok(rollTo(p, 1))
  expect(part(back, 'top')!.modelCuts).toBeUndefined()
  expect(back.history!.steps).toHaveLength(2)
  expect(back.history!.marker).toBe(1)
  const none = ok(rollTo(p, 0))
  expect(none.boards).toEqual([])
  const again = ok(rollTo(none, 2))
  expect(again.boards).toEqual(p.boards)
  // A new step while rolled back goes in at the marker.
  const hole: ModelStep = { ...pocket, id: 's3', profile: { kind: 'rect', a: { x: 10, y: 2 }, b: { x: 12, y: 4 } } }
  const inserted = step(back, hole)
  expect(inserted.history!.steps.map(s => s.id)).toEqual(['s1', 's3', 's2'])
  expect(inserted.history!.marker).toBe(2)
})

test('a part moved with another tool stays moved when an earlier step changes', () => {
  const p = twoSteps()
  // Moving the top 10" up (as the move arrows would).
  const moved = trackEdits(p, { ...p, boards: p.boards.map(b => (b.id === 'top' ? { ...b, position: { ...b.position, z: b.position.z + 10 } } : b)) })
  expect(moved.history!.steps.map(s => s.kind)).toEqual(['pull', 'cut', 'edits'])
  // A second change in a row joins the same step.
  const renamed = trackEdits(moved, { ...moved, boards: moved.boards.map(b => (b.id === 'top' ? { ...b, name: 'Desk top' } : b)) })
  expect(renamed.history!.steps).toHaveLength(3)
  expect(renamed.history!.steps[2].kind === 'edits' && renamed.history!.steps[2].label).toMatch(/changed Desk top/)
  const q = ok(editStep(renamed, 's2', { depth: 0.5 } as Partial<ModelStep>))
  const top = part(q, 'top')!
  expect(top.name).toBe('Desk top')
  expect(worldBox(top).min.z).toBe(10)
  expect(Math.abs(top.modelCuts![0].to - top.modelCuts![0].from)).toBe(0.5)
})

test('a change from the timeline itself is not kept twice', () => {
  const p = twoSteps()
  const q = ok(editStep(p, 's2', { depth: 0.5 } as Partial<ModelStep>))
  expect(trackEdits(p, q)).toBe(q)
  // A design with no timeline is left alone.
  const plain = emptyProject('x')
  const next = ok(pullProfile(plain, FLOOR, { kind: 'rect', a: { x: 0, y: 0 }, b: { x: 3, y: 3 } }, 1, 'ply-3-4', 'X')).project
  expect(trackEdits(plain, next)).toBe(next)
})

test('kept changes: added, changed and removed parts, composed and replayed', () => {
  const p = twoSteps()
  const added = ok(pullProfile(p, FLOOR, { kind: 'rect', a: { x: 30, y: 0 }, b: { x: 33, y: 3 } }, 1, 'ply-3-4', 'Block', { partId: 'blk' })).project
  const d1 = diffParts(p, added)!
  const grown = { ...added, boards: added.boards.map(b => (b.id === 'blk' ? { ...b, name: 'Leg' } : b)) }
  const d2 = diffParts(added, grown)!
  const both = composeEdits(d1, d2)
  expect(Object.keys(both.put.boards!)).toEqual(['blk'])
  expect(applyEdits(p, both).boards.find(b => b.id === 'blk')!.name).toBe('Leg')
  const removed = composeEdits(both, diffParts(grown, { ...grown, boards: grown.boards.filter(b => b.id !== 'blk') })!)
  expect(removed.put.boards).toBeUndefined()
  expect(applyEdits(p, removed).boards.map(b => b.id)).toEqual(['top'])
  // A field taken away is taken away on replay too.
  const withLink = { ...p, boards: p.boards.map(b => ({ ...b, link: 'L1' })) }
  const unlinked = diffParts(withLink, p)!
  expect(applyEdits(withLink, unlinked).boards[0].link).toBeUndefined()
})

test('the timeline saves and opens again', () => {
  const p = twoSteps()
  const back = deserialize(serialize(p))
  expect(back.history!.steps).toEqual(p.history!.steps)
  expect(ok(editStep(back, 's2', { depth: 0.5 } as Partial<ModelStep>)).boards[0].modelCuts).toHaveLength(1)
  // A damaged timeline is dropped; the model opens as it is.
  const raw = JSON.parse(serialize(p))
  raw.history.steps = 'x'
  const opened = deserialize(JSON.stringify(raw))
  expect(opened.history).toBeUndefined()
  expect(opened.boards).toHaveLength(1)
})
