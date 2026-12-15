// The identification key: the answers given so far narrow the Library's woods down, and the next question is
// the one that splits what is left best.
import { SPECIES, speciesById, type Species } from '../library/species'
import { boardTraits, QUESTIONS, treeTraits, type BoardQ, type Q, type Question, type TreeQ } from './traits'

export type Mode = 'tree' | 'board'
export type Answers = Partial<Record<Q, string>>
export type Match = { species: Species; fits: number; misses: Q[] }

const band = (v: number, cuts: [number, number], slack: number, names: [string, string, string]) => {
  const out = new Set<string>()
  for (const x of [v - slack, v, v + slack]) out.add(x < cuts[0] ? names[0] : x <= cuts[1] ? names[1] : names[2])
  return [...out]
}

/** Every value that is right for this wood and question (empty when the question doesn't apply to it). */
export function traitOf(sp: Species, q: Q): string[] {
  if (q === 'weight') return band(sp.density, [31, 42], 1.5, ['light', 'medium', 'heavy'])
  if (q === 'hardness') return band(sp.janka, [700, 1300], 60, ['soft', 'medium', 'hard'])
  const qn = QUESTIONS.find(x => x.id === q)!
  if (qn.mode === 'tree') return treeTraits(sp.id)?.[q as TreeQ] ?? []
  return boardTraits(sp.id)?.[q as Exclude<BoardQ, 'weight' | 'hardness'>] ?? []
}

/** The woods this mode can find: trees that grow wild in North America, or every wood for a board. */
export function pool(mode: Mode): Species[] {
  return SPECIES.filter(s => (mode === 'tree' ? !!treeTraits(s.id) : !!boardTraits(s.id)))
}

/** The questions for a mode that make sense with the answers so far (leaf edge only once the leaves are broad). */
export function questionsFor(mode: Mode, a: Answers): Question[] {
  return QUESTIONS.filter(q => q.mode === mode && (!q.onlyIfLeaf || (!!a.leaf && q.onlyIfLeaf.includes(a.leaf))))
}

/** Every wood in the pool, best first: fewest answers it misses, then most it fits, then by name. */
export function rank(mode: Mode, a: Answers): Match[] {
  const asked = (Object.entries(a) as [Q, string][]).filter(([q, v]) => v && QUESTIONS.some(x => x.id === q && x.mode === mode))
  return pool(mode).map(species => {
    const misses: Q[] = []
    let fits = 0
    for (const [q, v] of asked) (traitOf(species, q).includes(v) ? fits++ : misses.push(q))
    return { species, fits, misses }
  }).sort((x, y) => x.misses.length - y.misses.length || y.fits - x.fits || x.species.name.localeCompare(y.species.name))
}

/** The woods that fit every answer. */
export const fitting = (mode: Mode, a: Answers) => rank(mode, a).filter(m => m.misses.length === 0).map(m => m.species)

/**
 * The unanswered question that narrows the fitting woods the most, whatever the answer turns out to be (the
 * one whose worst answer leaves the fewest woods), or null when no question would tell them apart.
 */
export function nextQuestion(mode: Mode, a: Answers, skip: Q[] = []): Question | null {
  const left = fitting(mode, a)
  if (left.length < 2) return null
  // Leaves (for a tree) and the end grain (for a board) are the surest signs, so they come first.
  const lead = questionsFor(mode, a)[0]
  if (lead && !a[lead.id] && !skip.includes(lead.id)) return lead
  let best: Question | null = null
  let bestWorst = left.length
  for (const q of questionsFor(mode, a)) {
    if (a[q.id] || skip.includes(q.id)) continue
    const worst = Math.max(...q.options.map(o => left.filter(s => { const t = traitOf(s, q.id); return !t.length || t.includes(o.value) }).length))
    if (worst < bestWorst) { best = q; bestWorst = worst }
  }
  return best
}

/** The answers in words, for the online helper and for the result card. */
export function answersInWords(mode: Mode, a: Answers): string {
  return questionsFor(mode, a).filter(q => a[q.id]).map(q => `${q.ask} ${q.options.find(o => o.value === a[q.id])?.label ?? a[q.id]}`).join('\n')
}

/** What to tell someone about a wood they found as a tree: what the lumber is like and what it's good for. */
export function fromTreeToBoard(sp: Species): string[] {
  const out = [`Wood: ${sp.work}`, `Good for: ${sp.uses}`]
  if (sp.outdoor) out.push('Holds up outdoors.')
  if (sp.food) out.push('A common choice for cutting boards and spoons.')
  if (sp.caution) out.push(`Careful: ${sp.caution}`)
  return out
}

export const byId = (id: string) => speciesById(id)
