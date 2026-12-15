import { describe, expect, it } from 'vitest'
import { SPECIES } from '../../src/library/species'
import { answersInWords, fitting, nextQuestion, pool, questionsFor, rank, traitOf, type Answers, type Mode } from '../../src/identify/key'
import { BOARD_IDS, QUESTIONS, TELLS, TREE_IDS } from '../../src/identify/traits'

/** A wood's own answer to every question of a mode (its first value each time). */
const ownAnswers = (mode: Mode, id: string): Answers => {
  const sp = SPECIES.find(s => s.id === id)!
  const a: Answers = {}
  for (const q of QUESTIONS.filter(x => x.mode === mode)) { const v = traitOf(sp, q.id); if (v.length) a[q.id] = v[0] }
  return a
}

describe('tree and wood traits', () => {
  it('cover every Library wood for boards, and every wood that grows wild in North America for trees', () => {
    expect(new Set(BOARD_IDS)).toEqual(new Set(SPECIES.map(s => s.id)))
    expect(TREE_IDS.every(id => SPECIES.some(s => s.id === id && s.kind !== 'imported'))).toBe(true)
    expect(SPECIES.filter(s => s.kind !== 'imported').every(s => TREE_IDS.includes(s.id))).toBe(true)
    expect(SPECIES.every(s => TELLS[s.id]?.length > 20)).toBe(true)
  })

  it('uses only values the questions offer', () => {
    for (const mode of ['tree', 'board'] as const) for (const sp of pool(mode)) for (const q of QUESTIONS.filter(x => x.mode === mode)) {
      for (const v of traitOf(sp, q.id)) expect(q.options.map(o => o.value), `${sp.id} ${q.id}`).toContain(v)
    }
  })

  it('every wood fits its own answers and comes out on top', () => {
    for (const mode of ['tree', 'board'] as const) for (const sp of pool(mode)) {
      const a = ownAnswers(mode, sp.id)
      expect(fitting(mode, a).map(s => s.id), `${mode} ${sp.id}`).toContain(sp.id)
      expect(rank(mode, a)[0].misses).toEqual([])
    }
  })

  it('broad leaves get the leaf questions; needles skip them', () => {
    expect(questionsFor('tree', { leaf: 'simple' }).map(q => q.id)).toContain('edge')
    expect(questionsFor('tree', { leaf: 'scales' }).map(q => q.id)).not.toContain('edge')
  })
})

describe('the key', () => {
  it('finds a white oak from its leaves, acorns and bark', () => {
    const f = fitting('tree', { leaf: 'simple', arrange: 'alternate', edge: 'lobed', fruit: 'acorn', bark: 'plates' })
    expect(f.map(s => s.id)).toEqual(['white-oak'])
  })

  it('finds walnut from a board: semi-ring pores and dark brown heartwood', () => {
    const f = fitting('board', { pores: 'semi', colour: 'brown', smell: 'none', weight: 'medium' })
    expect(f.map(s => s.id)).toContain('black-walnut')
  })

  it('tells maples apart from other trees: leaves in pairs', () => {
    const f = fitting('tree', { leaf: 'simple', arrange: 'opposite' }).map(s => s.id).sort()
    expect(f).toEqual(['hard-maple', 'soft-maple'])
  })

  it('picks the question that narrows the most, and stops when nothing is left to tell apart', () => {
    expect(nextQuestion('tree', {})?.id).toBe('leaf')
    expect(nextQuestion('tree', { leaf: 'simple', arrange: 'alternate', edge: 'lobed', fruit: 'acorn', bark: 'plates' })).toBeNull()
    expect(nextQuestion('board', {})?.id).toBe('pores')
    expect(['fruit', 'edge', 'bark', 'arrange']).toContain(nextQuestion('tree', { leaf: 'simple' })?.id)
  })

  it('a wrong answer drops a wood down the list but keeps it in view', () => {
    const r = rank('tree', { leaf: 'simple', fruit: 'acorn', bark: 'smooth' })
    const oak = r.find(m => m.species.id === 'white-oak')!
    expect(oak.misses).toEqual(['bark'])
    expect(r.indexOf(oak)).toBeLessThan(10)
  })

  it('weight and hardness come from the Library figures, with a little slack at the edges', () => {
    const sp = (id: string) => SPECIES.find(s => s.id === id)!
    expect(traitOf(sp('eastern-white-pine'), 'weight')).toEqual(['light'])
    expect(traitOf(sp('hickory'), 'hardness')).toEqual(['hard'])
    expect(traitOf(sp('basswood'), 'hardness')).toEqual(['soft'])
  })

  it('puts the answers in words for the helper', () => {
    expect(answersInWords('tree', { leaf: 'simple', edge: 'lobed' })).toBe('What are the leaves like? Broad leaf, one blade\nWhat is the leaf edge like? Deep lobes')
  })
})

describe('the online helper request', () => {
  it('sends each photo with its label, the answers and the woods to choose from', async () => {
    const { buildRequest } = await import('../../src/smart/request')
    const img = 'data:image/jpeg;base64,AAAA'
    const r = buildRequest({ task: 'treeId', mode: 'tree', photos: [{ part: 'leaf', image: img }, { part: 'bark', image: img }], answers: 'Leaves: lobed', woods: 'White oak, Red oak' }, 'm')
    expect(r.system).toContain('White oak, Red oak')
    expect(r.system).toContain('bark alone is weak')
    const content = (r.messages[0] as { content: { type: string; text?: string }[] }).content
    expect(content.filter(c => c.type === 'image')).toHaveLength(2)
    expect(content.map(c => c.text).filter(Boolean)).toEqual(['Photo of the leaf:', 'Photo of the bark:', 'What I can see:\nLeaves: lobed\nWhat is it?'])
  })
})
