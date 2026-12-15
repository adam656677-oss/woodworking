import { describe, expect, it } from 'vitest'
import { FAMILIES, JOINTS } from '../../src/joinery/school/joints'
import { MODELS, type Solid } from '../../src/joinery/school/models'

type BoxSolid = Extract<Solid, { box: unknown }>
const boxes = (s: Solid[]) => s.filter((x): x is BoxSolid => 'box' in x)
const overlap = (a: BoxSolid, b: BoxSolid) =>
  [0, 1, 2].every(i => Math.min(a.box[i] + a.size[i], b.box[i] + b.size[i]) - Math.max(a.box[i], b.box[i]) > 1e-6)

describe('joinery school', () => {
  it('has a lesson card for every joint in every family', () => {
    expect(JOINTS.length).toBeGreaterThanOrEqual(55)
    expect(new Set(JOINTS.map(j => j.id)).size).toBe(JOINTS.length)
    for (const f of FAMILIES) expect(JOINTS.filter(j => j.family === f).length, f).toBeGreaterThanOrEqual(2)
  })

  it.each(JOINTS.map(j => [j.id, j] as const))('%s has a model, steps, a fix for each mistake and a fair quiz', (_, j) => {
    expect(MODELS[j.model], j.model).toBeDefined()
    expect(j.steps.length).toBeGreaterThanOrEqual(2)
    expect(j.mistakes.length).toBeGreaterThanOrEqual(1)
    for (const [m, fix] of j.mistakes) { expect(m.length).toBeGreaterThan(5); expect(fix.length).toBeGreaterThan(5) }
    expect(j.quiz.choices.length).toBeGreaterThanOrEqual(2)
    expect(j.quiz.right).toBeGreaterThanOrEqual(0)
    expect(j.quiz.right).toBeLessThan(j.quiz.choices.length)
    expect(new Set(j.quiz.choices).size).toBe(j.quiz.choices.length)
    expect(j.tools.length).toBeGreaterThan(0)
  })

  it.each(Object.entries(MODELS))('model %s: the two parts never sit inside each other and part B has a way out', (_, m) => {
    for (const a of boxes(m.a)) for (const b of boxes(m.b)) expect(overlap(a, b)).toBe(false)
    expect(Math.hypot(...m.apart)).toBeGreaterThan(0)
  })

  it('the coopering quiz uses 180° ÷ staves', () => {
    const c = JOINTS.find(j => j.id === 'coopering')!
    expect(c.quiz.choices[c.quiz.right]).toBe('15°')
  })
})
