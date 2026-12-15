import { describe, expect, it } from 'vitest'
import { GROUPS, HUB, hubCalc, runCalc } from '../../src/tools/hub'
import { emc } from '../../src/tools/hub/layout'
import { searchCalcs } from '../../src/tools/hub/search'

const line = (id: string, label: string, raw: Record<string, string> = {}) => {
  const a = runCalc(hubCalc(id)!, raw)
  if ('error' in a) throw new Error(`${id}: ${a.error}`)
  const l = a.lines.find(x => x.label.startsWith(label))
  if (!l) throw new Error(`${id}: no line "${label}" in ${a.lines.map(x => x.label).join(', ')}`)
  return l.value
}

describe('calculator hub', () => {
  it('holds 80+ calculators in every group, each with a unique id', () => {
    expect(HUB.length).toBeGreaterThanOrEqual(80)
    expect(new Set(HUB.map(c => c.id)).size).toBe(HUB.length)
    for (const g of GROUPS) expect(HUB.some(c => c.group === g)).toBe(true)
  })

  it.each(HUB.map(c => [c.id, c] as const))('%s answers on its starting values, with how it worked it out', (_, c) => {
    const a = runCalc(c)
    expect('error' in a ? a.error : '').toBe('')
    if ('error' in a) return
    expect(a.lines.length).toBeGreaterThan(0)
    expect(a.how.length).toBeGreaterThan(10)
    for (const l of a.lines) expect(l.value).not.toMatch(/NaN|Infinity|undefined/)
  })

  it('says which box it cannot read', () => {
    const a = runCalc(hubCalc('stairs')!, { rise: 'abc' })
    expect('error' in a && a.error).toContain('Total rise')
  })

  it('gets known answers right', () => {
    // Doyle: (16 − 4)² × 16 ÷ 16 = 144 board feet.
    expect(line('log-bf', 'Doyle', { d: '16', len: '16' })).toMatch(/^144\b/)
    // USDA Wood Handbook table: about 9.2% at 70 °F and 50% humidity.
    expect(emc(70, 50)).toBeGreaterThan(9)
    expect(emc(70, 50)).toBeLessThan(9.5)
    // A square: 45° miters.
    expect(line('polygon', 'Miter', { sides: '4' })).toContain('45.0°')
    // 108" of rise with 7-3/4" risers: 14 risers of 7-23/32".
    expect(line('stairs', 'Risers')).toMatch(/^14, each 7-23\/32"/)
    // 1:8 dovetails are about 7.1°.
    expect(line('dovetail-angle', 'Angle', { r: '8' })).toBe('7.1°')
    // 3/4" stock takes 1-1/4" pocket screws.
    expect(line('pocket-screw', 'Screw length')).toBe('1-1/4"')
    // 3/4" board: 3 × 3/4 = 2-1/4" → 7d.
    expect(line('nail-size', 'Nail')).toMatch(/^7d/)
    // 40 sq ft, 3 coats, oil stain at 125 sq ft a quart: 0.96 quarts.
    expect(line('finish-amount', 'Finish needed')).toMatch(/^0\.96 quarts/)
    // A 120 V circuit on a 20 A breaker carries 16 A steady.
    expect(line('circuit-load', 'Safe steady')).toBe('16 A')
    // 60 cost, 100 price: 66.7% markup, 40% margin.
    expect(line('markup-margin', 'Markup')).toBe('66.7%')
    expect(line('markup-margin', 'Margin')).toBe('40%')
    // A queen mattress is 60" × 80".
    expect(line('bed-frame', 'Mattress')).toBe('60" × 80"')
  })

  it('search finds calculators by everyday words', () => {
    const top = (q: string) => searchCalcs(HUB, q)[0]?.id
    expect(top('stain')).toBe('finish-amount')
    expect(top('pilot hole')).toBe('screw-holes')
    expect(top('stairs')).toBe('stairs')
    expect(top('dust collector')).toBe('dust-cfm')
    expect(searchCalcs(HUB, 'zzzz')).toEqual([])
    expect(searchCalcs(HUB, '  ')).toHaveLength(HUB.length)
  })
})
