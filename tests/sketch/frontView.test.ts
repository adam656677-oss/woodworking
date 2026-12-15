import { describe, expect, it } from 'vitest'
import { frontViewToPlan, readFrontView } from '../../src/sketch/frontView'
import { newSketch, type Sketch } from '../../src/sketch/types'

/** A drawing from line segments [x1, y1, x2, y2]. */
function drawing(lines: number[][], extra: Sketch['entities'] = []): Sketch {
  const sk = newSketch('s', 'Test', 'precise')
  lines.forEach(([ax, ay, bx, by], i) => {
    sk.points.push({ id: `a${i}`, x: ax, y: ay }, { id: `b${i}`, x: bx, y: by })
    sk.entities.push({ id: `l${i}`, kind: 'line', a: `a${i}`, b: `b${i}` })
  })
  sk.entities.push(...extra)
  return sk
}
const rect = (x0: number, y0: number, x1: number, y1: number) => [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]
const names = (v: ReturnType<typeof readFrontView>) => v.pieces.map(p => p.name).sort()

describe('a drawing read as the front of a piece', () => {
  it('plain lines: a rectangle with two lines across is a case with two shelves', () => {
    const v = readFrontView(drawing([...rect(0, 0, 30, 36), [0, 12, 30, 12], [0, 24, 30, 24]]))
    expect(v.style).toBe('lines')
    expect(names(v)).toEqual(['Bottom', 'Shelf', 'Shelf 2', 'Side', 'Side 2', 'Top'])
    const top = v.pieces.find(p => p.name === 'Top')!
    expect([top.x0, top.x1, top.y0, top.y1]).toEqual([0.75, 29.25, 35.25, 36]) // between the sides, inside the outline
    const right = v.pieces.find(p => p.name === 'Side 2')!
    expect([right.x0, right.x1]).toEqual([29.25, 30])
  })

  it('boards at real thickness: thin rectangles are boards, the spaces between are openings', () => {
    const v = readFrontView(drawing([
      ...rect(0, 0, 0.75, 30), ...rect(23.25, 0, 24, 30), // sides
      ...rect(0.75, 29.25, 23.25, 30), ...rect(0.75, 0, 23.25, 0.75), // top, bottom
      ...rect(0.75, 14.625, 23.25, 15.375) // shelf
    ]))
    expect(v.style).toBe('thickness')
    expect(v.pieces.filter(p => p.kind === 'board').map(p => p.name).sort()).toEqual(['Bottom', 'Shelf', 'Side', 'Side 2', 'Top'])
    expect(v.pieces.filter(p => p.kind === 'opening')).toHaveLength(2)
  })

  it('leaves out curves and slanted lines, and counts them', () => {
    const sk = drawing([...rect(0, 0, 10, 10), [0, 0, 10, 10]])
    sk.points.push({ id: 'c', x: 5, y: 5 })
    sk.entities.push({ id: 'circ', kind: 'circle', center: 'c', r: 1 })
    expect(readFrontView(sk).skipped).toBe(2)
    expect(readFrontView(newSketch('e', 'E', 'precise')).style).toBe('empty')
  })

  it('turns into parts the given depth, standing on the floor at x = 0', () => {
    const v = readFrontView(drawing([...rect(10, 5, 40, 41), [10, 23, 40, 23]]))
    const plan = frontViewToPlan('Shelf unit', v.pieces, 11.25)
    const side = plan.parts.find(p => p.name === 'Side')!
    expect(side).toMatchObject({ x: 0, y: 0, z: 0, width: 11.25, length: 36, thickness: 0.75, lies: 'upright-y' })
    const shelf = plan.parts.find(p => p.name === 'Shelf')!
    expect(shelf).toMatchObject({ length: 28.5, width: 11.25, lies: 'flat-x', z: 18 })
  })

  it('a door sits in front and a back behind; openings make no part', () => {
    const v = readFrontView(drawing([
      ...rect(0, 0, 0.75, 20), ...rect(17.25, 0, 18, 20), ...rect(0.75, 19.25, 17.25, 20), ...rect(0.75, 0, 17.25, 0.75)
    ]))
    const opening = v.pieces.find(p => p.kind === 'opening')!
    const plan = frontViewToPlan('Cabinet', v.pieces.map(p => (p === opening ? { ...p, kind: 'door' as const, name: 'Door' } : p)).concat({ ...opening, id: 'b', kind: 'back', name: 'Back' }), 12)
    expect(plan.parts.find(p => p.name === 'Door')).toMatchObject({ y: -0.75, lies: 'wall-x', length: 16.5, width: 18.5 })
    expect(plan.parts.find(p => p.name === 'Back')).toMatchObject({ y: 12, thickness: 0.25 })
    expect(plan.parts).toHaveLength(6)
  })
})
