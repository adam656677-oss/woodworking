import { describe, expect, it } from 'vitest'
import { pickBlade } from '../../src/scroll/blade'
import { LEVELS, SCROLL_PROJECTS } from '../../src/scroll/data'
import { checks, inchText, rect, stats, thinnest, toDxf, toSvg, turns, circle, pt, empty } from '../../src/scroll/geometry'
import { clampParams, defaults, PATTERNS, patternById } from '../../src/scroll/patterns'

const size = (a: ReturnType<typeof pickBlade>) => ('error' in a ? a.error : a.size)

describe('scroll saw ladder', () => {
  it('has 32 projects across 6 levels, each with steps, and every pattern it names exists', () => {
    expect(LEVELS).toHaveLength(6)
    expect(SCROLL_PROJECTS).toHaveLength(32)
    expect(new Set(SCROLL_PROJECTS.map(p => p.id)).size).toBe(32)
    expect(LEVELS.map(l => SCROLL_PROJECTS.filter(p => p.level === l.n).length)).toEqual([4, 4, 5, 6, 6, 7])
    for (const p of SCROLL_PROJECTS) {
      expect(p.steps.length, p.id).toBeGreaterThanOrEqual(3)
      if (p.pattern) expect(patternById(p.pattern), p.id).toBeDefined()
    }
    expect(SCROLL_PROJECTS.filter(p => p.who !== 'Adults').length).toBeGreaterThanOrEqual(10)
  })
})

describe('blade helper', () => {
  it('follows the blade guides', () => {
    expect(size(pickBlade(0.75, 'medium'))).toBe('#5')
    expect(size(pickBlade(0.125, 'medium'))).toBe('#2/0')
    expect(['#1', '#2', '#3']).toContain(size(pickBlade(0.2, 'soft')))
    // Eight 1/8" blanks are a 1" stack: #5 or #7.
    expect(['#5', '#7']).toContain(size(pickBlade(0.125, 'medium', 8)))
    expect(size(pickBlade(1.5, 'hard'))).toBe('#9')
    const p = pickBlade(0.125, 'soft', 1, 'portrait')
    expect('error' in p ? '' : p.tooth).toBe('Spiral')
    expect(size(pickBlade(1, 'medium', 3))).toContain('past most scroll saws')
  })
})

describe('pattern geometry', () => {
  it('measures turns, thin strips and cut length', () => {
    const s = empty()
    s.outline.push(rect(0, 0, 4, 4))
    s.holes.push(circle(pt(2, 2), 1, 96))
    const st = stats(s)
    expect(st.insideCuts).toBe(1)
    expect(st.cutLength).toBeCloseTo(16 + 2 * Math.PI, 1)
    expect(turns(s).corners).toBe(4)
    expect(turns(s).tightest).toBeCloseTo(1, 2)
    expect(thinnest(s)).toBeCloseTo(1, 2)
    expect(inchText(0.375)).toBe('3/8"')
    expect(inchText(1.5)).toBe('1-1/2"')
  })

  it('warns when wood between cuts is too thin, or a turn too tight for the blade', () => {
    const s = empty()
    s.outline.push(rect(0, 0, 4, 4))
    s.holes.push(circle(pt(2, 2), 1.95, 96), circle(pt(0.5, 0.5), 0.03, 24))
    const bad = checks(stats(s), 0.75, '#7').filter(c => !c.ok).map(c => c.text).join(' ')
    expect(bad).toContain('only')
    expect(bad).toContain('tighter than a #7')
  })

  it.each(PATTERNS.map(p => [p.id, p] as const))('%s draws cleanly at its starting sizes and passes its own checks', (_, p) => {
    const s = p.make(defaults(p))
    const st = stats(s)
    expect(st.width).toBeGreaterThan(1)
    expect(st.cutLength).toBeGreaterThan(5)
    const a = pickBlade(p.thickness, 'medium')
    const blade = 'error' in a ? '#5' : a.size
    expect(checks(st, p.thickness, blade).filter(c => !c.ok).map(c => c.text)).toEqual([])
    const svg = toSvg(s, p.name)
    expect(svg).toMatch(/width="[\d.]+in"/)
    expect(svg).not.toContain('NaN')
    expect(toDxf(s)).toContain('EOF')
  })

  it('keeps typed sizes inside each pattern\'s range', () => {
    const p = patternById('jigsaw')!
    expect(clampParams(p, { w: 999, h: -5, cols: NaN, rows: 3, seed: 1 })).toEqual({ w: 16, h: 3, cols: 4, rows: 3, seed: 1 })
  })

  it('the stacked-ring bowl uses ring width = thickness × tan(table tilt)', () => {
    const p = patternById('ring-bowl')!
    const s = p.make({ d: 8, t: 0.75, angle: 30 })
    const ring = 0.75 * Math.tan(Math.PI / 6)
    expect(s.labels?.[0].text).toContain(ring.toFixed(3))
    expect(s.holes.length).toBe(Math.floor((4 - Math.max(1, ring * 1.5)) / ring - 1e-9))
  })
})
