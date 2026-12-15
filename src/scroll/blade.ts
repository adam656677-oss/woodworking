// The blade helper: which scroll saw blade for the wood, from blade makers' and Scroll Sawer's guides.
// Blades are sized by the total thickness being cut (a stack counts as one thick board), then one size up for very
// hard wood and one size down for fine detail.

export const BLADE_SIZES = ['#2/0', '#1', '#2', '#3', '#5', '#7', '#9', '#12'] as const
export type BladeSize = typeof BLADE_SIZES[number]
export type Hardness = 'soft' | 'medium' | 'hard'
export type Work = 'general' | 'fine' | 'portrait' | 'fast'

export type BladeAdvice = { size: BladeSize; range: string; tooth: string; why: string[] }

export const TOOTH_TYPES: { name: string; about: string }[] = [
  { name: 'Skip-tooth', about: 'Every other tooth missing. Clears dust fast, cuts quickly and stays cool; the bottom edge is a bit rough. Good for beginners and thick softwood.' },
  { name: 'Reverse-tooth', about: 'The last few teeth point up, so the bottom edge comes out clean with little sanding. Can burn hard woods like cherry and maple if fed slowly.' },
  { name: 'Double-tooth', about: 'Teeth in pairs. Cuts smoothly and a little faster than reverse-tooth; a good all-round blade for hardwood.' },
  { name: 'Crown-tooth', about: 'Teeth point both ways. Very smooth both sides, slowest cut; you can flip it over when one end dulls.' },
  { name: 'Spiral', about: 'A twisted blade with teeth all round, so it cuts in any direction without turning the wood. For portraits and big pieces that won\'t swing past the arm. Leaves a wider, rougher kerf.' }
]

const TABLE: [number, BladeSize, string][] = [
  [1 / 8, '#2/0', '#2/0 to #1'], [1 / 4, '#2', '#1 to #3'], [1 / 2, '#3', '#3 to #5'], [1, '#5', '#5 to #7'], [1.5, '#7', '#7 to #9'], [Infinity, '#9', '#9 to #12']
]

export function pickBlade(thickness: number, hard: Hardness, stack = 1, work: Work = 'general'): BladeAdvice | { error: string } {
  if (!(thickness > 0) || !(stack >= 1)) return { error: 'Thickness must be more than 0 and the stack at least 1 piece.' }
  const total = thickness * stack
  if (total > 2.25) return { error: `A ${total.toFixed(2)}" cut is past most scroll saws (about 2"). Use a band saw, or cut fewer pieces in the stack.` }
  const row = TABLE.find(r => total <= r[0] + 1e-9)!
  let i = BLADE_SIZES.indexOf(row[1])
  const why = [stack > 1 ? `${stack} pieces of ${thickness}" make a ${total.toFixed(3).replace(/0+$/, '')}" stack, and blades are sized by the whole stack.` : `${total}" thick wood takes a ${row[2]}.`]
  if (hard === 'hard') { i++; why.push('Very hard wood: one size bigger so the blade lasts and doesn\'t burn.') }
  if (hard === 'soft' && total >= 0.75) why.push('Softwood cuts easily, so the smaller end of the range works well.')
  if (work === 'fine') { i--; why.push('Fine detail: one size smaller for tight turns.') }
  i = Math.max(0, Math.min(BLADE_SIZES.length - 1, i))
  const tooth = work === 'portrait' ? 'Spiral' : work === 'fast' ? 'Skip-tooth' : hard === 'hard' ? 'Double-tooth or reverse-tooth' : 'Reverse-tooth'
  if (work === 'portrait') why.push('Portraits have hundreds of cuts in every direction: a spiral blade cuts any way without turning the board.')
  return { size: BLADE_SIZES[i], range: row[2], tooth, why }
}

/** Signs it's time for a new blade. */
export const DULL_SIGNS = ['You have to push harder than before.', 'The wood burns or smokes, even with a steady feed.', 'The blade drifts off to one side of the line.', 'The cut edge gets rough or fuzzy.', 'It has been an hour or so of cutting hardwood. Blades are cheap; change them often.']
