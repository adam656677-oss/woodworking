import { describe, expect, it } from 'vitest'
import { MOHAWK_COMPAT, MOHAWK_REPAIRS } from '../../src/finish/mohawk'
import { SPECIES } from '../../src/library/species'
import { MACHINES, machinesFor, maskFor, stepSafety } from '../../src/safety/safety'

describe('shop safety', () => {
  it('every machine has a reminder, dangers, a checklist and never-do rules', () => {
    expect(MACHINES.length).toBeGreaterThanOrEqual(10)
    expect(new Set(MACHINES.map(m => m.id)).size).toBe(MACHINES.length)
    for (const m of MACHINES) {
      expect(m.reminder).toContain(':')
      expect(m.dangers.length).toBeGreaterThan(0)
      expect(m.checklist.length).toBeGreaterThan(0)
      expect(m.never.length).toBeGreaterThan(0)
    }
  })

  it('finds the machines a build step uses from its tool names', () => {
    expect(machinesFor(['Table saw or router', 'Dado stack or straight bit']).map(m => m.id)).toEqual(['table-saw', 'router'])
    expect(machinesFor(['Doweling jig', 'Drill']).map(m => m.id)).toEqual([])
    expect(machinesFor(['Dovetail saw', 'Chisels', 'Marking gauge']).map(m => m.id)).toEqual(['hand-tools'])
    expect(stepSafety({ title: 'Cut the dado in Side', text: '', tools: ['Table saw or router'] })[0]).toMatch(/^Table saw: riving knife/)
    expect(stepSafety({ title: 'Finish: Brush on water-based polyurethane', text: '', tools: ['Brush'] })).toEqual([expect.stringMatching(/oily rags/)])
  })

  it('every wood gets a mask recommendation', () => {
    for (const s of SPECIES) expect(maskFor(s.caution)).toMatch(/N95/)
  })
})

describe('Mohawk repair helper', () => {
  it('covers the common damage with steps, products and a generic choice', () => {
    expect(MOHAWK_REPAIRS.length).toBeGreaterThanOrEqual(6)
    for (const r of MOHAWK_REPAIRS) {
      expect(r.steps.length).toBeGreaterThanOrEqual(3)
      expect(r.products.length).toBeGreaterThan(0)
      expect(r.generic.length).toBeGreaterThan(5)
    }
    const gouge = MOHAWK_REPAIRS.find(r => r.id === 'gouge')!
    expect(gouge.steps.join(' ')).toContain('Blendal')
    expect(MOHAWK_COMPAT.join(' ')).toContain('lift or wrinkle')
  })
})
