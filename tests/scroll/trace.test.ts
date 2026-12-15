import { describe, expect, it } from 'vitest'
import { area, edgeLoops, maskFrom, otsu, simplify, soften, traceMask } from '../../src/scroll/trace'
import { stats } from '../../src/scroll/geometry'

/** A mask from rows of text: # is wood. */
const grid = (rows: string[]) => {
  const h = rows.length, w = rows[0].length
  const mask = new Uint8Array(w * h)
  rows.forEach((r, j) => [...r].forEach((c, i) => { mask[j * w + i] = c === '#' ? 1 : 0 }))
  return { mask, w, h }
}

describe('tracing a picture into cut lines', () => {
  it('finds the outside of a piece and the gap inside it, running opposite ways', () => {
    const { mask, w, h } = grid(['.......', '.#####.', '.#...#.', '.#...#.', '.#####.', '.......'])
    const loops = edgeLoops(mask, w, h)
    expect(loops).toHaveLength(2)
    expect(loops.map(area).sort((a, b) => a - b)).toEqual([-6, 20])
  })

  it('keeps pixels that only touch at a corner apart', () => {
    const { mask, w, h } = grid(['#..', '.#.', '..#'])
    expect(edgeLoops(mask, w, h)).toHaveLength(3)
  })

  it('scales to the width asked for, with outside and inside cuts', () => {
    const rows = Array.from({ length: 40 }, (_, j) => Array.from({ length: 60 }, (_, i) => {
      const inBlock = i >= 5 && i < 55 && j >= 5 && j < 35
      const inHole = (i - 30) ** 2 + (j - 20) ** 2 < 64
      return inBlock && !inHole ? '#' : '.'
    }).join(''))
    const { mask, w, h } = grid(rows)
    const s = traceMask(mask, w, h, { width: 10 })
    expect(s.outline).toHaveLength(1)
    expect(s.holes).toHaveLength(1)
    const st = stats(s)
    expect(st.width).toBeCloseTo(10, 1)
    expect(st.height).toBeCloseTo(6, 0)
    expect(st.insideCuts).toBe(1)
  })

  it('leaves out specks smaller than asked', () => {
    const { mask, w, h } = grid(['##........', '##........', '.....#####', '.....#####', '.....#####', '.....#####'])
    expect(traceMask(mask, w, h, { width: 4, minArea: 10 }).outline).toHaveLength(1)
    expect(traceMask(mask, w, h, { width: 4, minArea: 1 }).outline).toHaveLength(2)
  })

  it('an empty picture traces to nothing', () => {
    expect(traceMask(new Uint8Array(100), 10, 10, { width: 5 }).outline).toEqual([])
  })

  it('splits a picture into dark and light at the best grey', () => {
    const gray = new Uint8Array([...Array(50).fill(20), ...Array(50).fill(230)])
    const t = otsu(gray)
    expect(t).toBeGreaterThanOrEqual(20)
    expect(t).toBeLessThan(230)
    expect(maskFrom(gray, t).reduce((a, b) => a + b, 0)).toBe(50)
    expect(maskFrom(gray, t, false).reduce((a, b) => a + b, 0)).toBe(50)
  })

  it('smooths pixel steps and drops points it doesn\'t need, staying close to the shape', () => {
    const square = [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]
    expect(simplify(square, 0.1)).toHaveLength(4)
    const round = soften(square, 2)
    expect(round.length).toBeGreaterThan(square.length)
    expect(Math.abs(area(round))).toBeGreaterThan(80)
  })
})
