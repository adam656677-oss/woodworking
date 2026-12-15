import { FLOOR, FRONT, SIDE } from '../../src/modeling/core'
import { blankSideFor, revolveProfile } from '../../src/modeling/revolve'
import { worldBox } from '../../src/model/geometry'
import { emptyProject } from '../../src/model/woods'
import { profileRadii, stations, turningProblem } from '../../src/shaping/turning'

// A 28" leg drawn on its side's centreline: 1-1/2" across at the foot, tapering to 1" then swelling to 1-3/4" at the top.
const LEG = { kind: 'poly' as const, pts: [{ x: 0, y: 0 }, { x: 0.75, y: 0 }, { x: 0.75, y: 6 }, { x: 0.5, y: 20 }, { x: 0.875, y: 26 }, { x: 0.875, y: 28 }, { x: 0, y: 28 }] }
const ok = <T,>(r: T | { error: string }): T => { if ('error' in (r as object)) throw new Error((r as { error: string }).error); return r as T }

test('a half-profile on the Front wall revolves into an upright turned leg centred on the line it was drawn on', () => {
  const r = ok(revolveProfile(emptyProject('t'), FRONT, LEG, 'hw-8-4', 'Leg'))
  const b = r.project.boards.find(x => x.id === r.id)!
  const side = Math.ceil(blankSideFor(1.75) * 64 - 1e-9) / 64
  expect(side).toBeGreaterThanOrEqual(1.75)
  expect([b.length, b.width, b.thickness]).toEqual([28, side, side])
  const w = worldBox(b)
  expect(w.min.z).toBe(0); expect(w.max.z).toBe(28)
  expect((w.min.x + w.max.x) / 2).toBeCloseTo(0, 9)
  expect((w.min.y + w.max.y) / 2).toBeCloseTo(0, 9)
  expect(turningProblem(r.project, b)).toBeNull()
  // The top end (high on the wall) is the 1-3/4" swell; the foot is 1-1/2".
  const radii = profileRadii(r.project, b)!
  expect(radii[0].r).toBeCloseTo(0.875, 6)
  expect(radii[radii.length - 1].r).toBeCloseTo(0.75, 6)
  expect(stations(r.project, b).length).toBeGreaterThan(3)
})

test('an arc in the profile (a bead) stays a true arc and the turning checks out', () => {
  const bead = { kind: 'poly' as const, pts: [{ x: 0, y: 0 }, { x: 0.75, y: 0 }, { x: 0.75, y: 10 }, { x: 0.75, y: 12 }, { x: 0.75, y: 20 }, { x: 0, y: 20 }], bulges: [0, 0, 0.4, 0, 0, 0] }
  const r = ok(revolveProfile(emptyProject('t'), SIDE, bead, 'hw-8-4', 'Spindle'))
  const b = r.project.boards.find(x => x.id === r.id)!
  expect(turningProblem(r.project, b)).toBeNull()
  const sk = r.project.sketches!.find(s => s.id === b.turning!.sketchId)!
  expect(sk.entities.filter(e => e.kind === 'arc')).toHaveLength(1)
  const radii = profileRadii(r.project, b)!
  expect(Math.max(...radii.map(q => q.r))).toBeGreaterThan(0.75)
})

test('on the floor (lying down) the top end is the start end, and it still checks out', () => {
  const r = ok(revolveProfile(emptyProject('t'), FLOOR, LEG, 'hw-8-4', 'Rail'))
  const b = r.project.boards.find(x => x.id === r.id)!
  expect(turningProblem(r.project, b)).toBeNull()
  expect(profileRadii(r.project, b)![0].r).toBeCloseTo(0.75, 6)
})

test('shapes that cannot be turned are explained', () => {
  const p = emptyProject('t')
  const err = (r: unknown) => (r as { error: string }).error
  expect(err(revolveProfile(p, FRONT, { kind: 'circle', c: { x: 0, y: 0 }, r: 2 }, 'hw-8-4', 'x'))).toMatch(/half the shape/)
  // Left edge slanted: no centreline.
  expect(err(revolveProfile(p, FRONT, { kind: 'poly', pts: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 10 }, { x: 0.5, y: 10 }] }, 'hw-8-4', 'x'))).toMatch(/left edge/)
  // Comes to a point at the top.
  expect(err(revolveProfile(p, FRONT, { kind: 'poly', pts: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 10 }] }, 'hw-8-4', 'x'))).toMatch(/point/)
})

it('the blank is 1/4" over the widest point, rounded up to the next 1/4"', () => {
  expect(blankSideFor(1.75)).toBe(2)
  expect(blankSideFor(2)).toBe(2.25)
  expect(blankSideFor(2.3)).toBe(2.75)
})
