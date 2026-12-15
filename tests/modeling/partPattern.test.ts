import { cutThrough, facePlane, FLOOR, FRONT, pullProfile } from '../../src/modeling/core'
import { partPattern } from '../../src/modeling/partPattern'
import { revolveProfile } from '../../src/modeling/revolve'
import { toDxf } from '../../src/sketch/dxf'
import { toSvg } from '../../src/sketch/svg'
import { emptyProject } from '../../src/model/woods'

const ok = <T,>(r: T | { error: string }): T => { if ('error' in (r as object)) throw new Error((r as { error: string }).error); return r as T }

test('a plain part with a drilled hole: its rectangle and the hole, at true size', () => {
  let p = ok(pullProfile(emptyProject('t'), FLOOR, { kind: 'rect', a: { x: 0, y: 0 }, b: { x: 30, y: 12 } }, 0.75, 'ply-3-4', 'Panel')).project
  const id = p.boards[0].id
  p = ok(cutThrough(p, id, facePlane(p.boards[0], 'z', 'max'), { kind: 'circle', c: { x: 5, y: 6 }, r: 0.25 }, -0.75))
  const b = p.boards.find(x => x.id === id)!
  const sk = partPattern(p, b)!
  expect(sk.entities.filter(e => e.kind === 'line')).toHaveLength(4)
  expect(sk.entities.filter(e => e.kind === 'circle')).toHaveLength(1)
  const dxf = toDxf(sk)
  expect(dxf).toContain('CIRCLE')
  expect(toSvg(sk)).toContain('<svg')
})

test('a curved part keeps its true arc in the DXF; a turned part has no flat pattern', () => {
  const r = ok(pullProfile(emptyProject('t'), FLOOR, { kind: 'poly', pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }], bulges: [0, 1] }, 0.75, 'ply-3-4', 'Arch'))
  const sk = partPattern(r.project, r.project.boards.find(b => b.id === r.id)!)!
  expect(toDxf(sk)).toContain('ARC')
  const t = ok(revolveProfile(emptyProject('t'), FRONT, { kind: 'poly', pts: [{ x: 0, y: 0 }, { x: 0.75, y: 0 }, { x: 0.75, y: 20 }, { x: 0, y: 20 }] }, 'hw-8-4', 'Dowel'))
  expect(partPattern(t.project, t.project.boards.find(b => b.id === t.id)!)).toBeNull()
})
