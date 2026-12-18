// The plan library: ready-to-build projects to search and open as a design. Every plan is built by the app's
// own generators (templates, the case generator, the kids' starter designs), so its parts, sizes, joints and
// cut list are always right and can be changed after opening.
import { addCase, CASE_DEFAULTS, type CaseSpec } from '../generator/caseGenerator'
import { buildDesign } from '../kids/content/designs'
import { PROJECTS, TOOLS } from '../kids/content'
import { emptyProject } from '../model/woods'
import type { Project } from '../model/types'
import { worldBox } from '../model/geometry'
import { applyTemplate, type ParamValue, type TemplateDef } from '../templates'

export type Category = 'Storage' | 'Furniture' | 'Kitchen' | 'Shop' | 'Outdoor' | 'Gifts' | 'Toys and games'
export const CATEGORIES: Category[] = ['Storage', 'Furniture', 'Kitchen', 'Shop', 'Outdoor', 'Gifts', 'Toys and games']
/** 1 beginner, 2 some experience, 3 experienced. */
export type Skill = 1 | 2 | 3
export const SKILL_NAMES: Record<Skill, string> = { 1: 'Beginner', 2: 'Some experience', 3: 'Experienced' }

export type Recipe =
  | { kind: 'template'; id: TemplateDef['id']; params?: Record<string, ParamValue> }
  | { kind: 'case'; spec: Partial<CaseSpec> & Pick<CaseSpec, 'kind'> }
  | { kind: 'starter'; id: string }

export type CatalogPlan = {
  id: string
  name: string
  summary: string
  category: Category
  skill: Skill
  /** About how long it takes, in hours. */
  hours: number
  tools: string[]
  tags: string[]
  /** Good for a child to build with a grown-up. */
  kidFriendly: boolean
  recipe: Recipe
  /** Step-by-step instructions, where the plan has its own. */
  steps?: string[]
}

const POWER = ['Tape measure', 'Square', 'Circular saw or table saw', 'Drill', 'Sander', 'Clamps']
const ROUTER = [...POWER, 'Router or dado blade']
const tpl = (id: TemplateDef['id'], params: Record<string, ParamValue> = {}): Recipe => ({ kind: 'template', id, params })
const box = (spec: Partial<CaseSpec> & Pick<CaseSpec, 'kind'>): Recipe => ({ kind: 'case', spec })

const BUILT: Omit<CatalogPlan, 'id' | 'kidFriendly'>[] = [
  // Storage
  { name: 'Small bookshelf', summary: 'A 2-foot bookshelf with one shelf and a plywood back, its shelves let into the sides.', category: 'Storage', skill: 1, hours: 4, tools: ROUTER, tags: ['bookcase', 'books', 'plywood', 'dado'], recipe: tpl('bookshelf', { W: 24, H: 30, D: 10, shelves: 1 }) },
  { name: 'Bookshelf', summary: 'A 30" wide, 3-foot bookshelf with three shelves.', category: 'Storage', skill: 2, hours: 5, tools: ROUTER, tags: ['bookcase', 'books', 'plywood', 'dado'], recipe: tpl('bookshelf') },
  { name: 'Tall bookcase', summary: 'A 6-foot bookcase with adjustable shelves on pins, dadoed top and bottom.', category: 'Storage', skill: 2, hours: 8, tools: [...ROUTER, 'Shelf pin jig'], tags: ['bookcase', 'books', 'plywood', 'shelf pins', 'tall'], recipe: box({ kind: 'bookcase', W: 30, H: 72, D: 11.25, shelves: 4 }) },
  { name: 'Wide bookcase', summary: 'A low 4-foot wide bookcase for under a window, with two fixed shelves.', category: 'Storage', skill: 2, hours: 6, tools: ROUTER, tags: ['bookcase', 'books', 'plywood', 'low', 'window seat'], recipe: box({ kind: 'bookcase', W: 48, H: 36, D: 12, shelves: 2, shelfMode: 'fixed' }) },
  { name: 'Garage shelving unit', summary: 'A sturdy open-back shelving unit screwed together, 16" deep for bins.', category: 'Storage', skill: 1, hours: 5, tools: POWER, tags: ['garage', 'shelves', 'bins', 'screws', 'utility'], recipe: box({ kind: 'bookcase', W: 36, H: 72, D: 16, back: null, shelves: 4, shelfMode: 'fixed', construction: 'screws' }) },
  { name: 'Cubby shoe rack', summary: 'A low bench-height rack for shoes or baskets by the door.', category: 'Storage', skill: 1, hours: 3, tools: ROUTER, tags: ['shoes', 'entry', 'mudroom', 'cubby', 'baskets'], recipe: tpl('bookshelf', { W: 36, H: 18, D: 12, shelves: 1 }) },
  { name: 'Media console', summary: 'A 5-foot low cabinet for a TV and the boxes under it, pocket-screwed.', category: 'Storage', skill: 2, hours: 7, tools: [...POWER, 'Pocket hole jig'], tags: ['tv', 'living room', 'console', 'pocket screws'], recipe: box({ kind: 'bookcase', W: 60, H: 24, D: 16, shelves: 1, shelfMode: 'fixed', construction: 'pocket' }) },
  { name: 'Wall shelf', summary: 'Three shelves on a hanging rail, from 1x6 boards.', category: 'Storage', skill: 1, hours: 2, tools: POWER, tags: ['wall', 'hanging', 'shelf', 'pine'], recipe: tpl('wallShelf') },
  { name: 'Spice shelf', summary: 'A small three-tier shelf for spice jars on a kitchen wall.', category: 'Kitchen', skill: 1, hours: 2, tools: POWER, tags: ['spices', 'jars', 'wall', 'small'], recipe: tpl('wallShelf', { W: 16, H: 20, n: 3, wood: '1x4' }) },
  { name: 'Keepsake box', summary: 'A hardwood box with a lid and rabbeted corners.', category: 'Gifts', skill: 2, hours: 4, tools: [...ROUTER, 'Hinges'], tags: ['box', 'lid', 'jewelry', 'hardwood', 'rabbet'], recipe: tpl('box', { W: 10, D: 6, H: 4, lid: true, corners: 'rabbet' }) },
  { name: 'Recipe card box', summary: 'A small lidded box sized for 4x6 recipe cards.', category: 'Kitchen', skill: 2, hours: 3, tools: [...ROUTER, 'Hinges'], tags: ['box', 'recipes', 'cards', 'lid', 'gift'], recipe: tpl('box', { W: 7.5, D: 5, H: 5.5, lid: true, corners: 'rabbet' }) },
  { name: 'Toy chest', summary: 'A big plywood chest with a lid for toys or blankets.', category: 'Storage', skill: 2, hours: 6, tools: [...POWER, 'Lid stay hinges'], tags: ['toys', 'blankets', 'chest', 'lid', 'plywood'], recipe: tpl('box', { W: 32, D: 16, H: 18, lid: true, wood: 'ply-3-4' }) },
  { name: 'Open storage crate', summary: 'A simple crate with butt corners for tools, toys or produce.', category: 'Storage', skill: 1, hours: 1.5, tools: ['Tape measure', 'Square', 'Saw', 'Drill'], tags: ['crate', 'box', 'open', 'quick'], recipe: tpl('box', { W: 16, D: 12, H: 9, wood: '1x6' }) },

  // Kitchen cabinets
  { name: 'Kitchen base cabinet', summary: 'A standard 24" base cabinet box with toe kick and an adjustable shelf.', category: 'Kitchen', skill: 2, hours: 6, tools: [...POWER, 'Shelf pin jig'], tags: ['cabinet', 'kitchen', 'base', 'frameless', 'toe kick'], recipe: tpl('cabinet') },
  { name: 'Narrow base cabinet', summary: 'A 15" base cabinet for trays or a pull-out, screwed together.', category: 'Kitchen', skill: 2, hours: 5, tools: POWER, tags: ['cabinet', 'kitchen', 'base', 'narrow'], recipe: box({ kind: 'base', W: 15 }) },
  { name: 'Sink base cabinet', summary: 'A 36" base cabinet with no shelf, to leave room for the plumbing.', category: 'Kitchen', skill: 2, hours: 6, tools: POWER, tags: ['cabinet', 'kitchen', 'base', 'sink', 'bathroom'], recipe: box({ kind: 'base', W: 36, shelves: 0 }) },
  { name: 'Wall cabinet', summary: 'A 30" square upper cabinet with two adjustable shelves.', category: 'Kitchen', skill: 2, hours: 6, tools: ROUTER, tags: ['cabinet', 'kitchen', 'upper', 'wall'], recipe: box({ kind: 'wall' }) },
  { name: 'Over-the-fridge cabinet', summary: 'A short, deep wall cabinet for the space above a refrigerator.', category: 'Kitchen', skill: 2, hours: 5, tools: ROUTER, tags: ['cabinet', 'kitchen', 'upper', 'fridge'], recipe: box({ kind: 'wall', W: 36, H: 15, D: 24, shelves: 0 }) },
  { name: 'Laundry room cabinet', summary: 'A wall cabinet for detergent and supplies, screwed together.', category: 'Storage', skill: 1, hours: 4, tools: POWER, tags: ['cabinet', 'laundry', 'upper', 'utility'], recipe: box({ kind: 'wall', W: 24, H: 30, D: 12, construction: 'screws' }) },

  // Furniture
  { name: 'Side table', summary: 'A hardwood side table: four legs, aprons and a glued-up top.', category: 'Furniture', skill: 3, hours: 10, tools: [...ROUTER, 'Chisels', 'Mortiser or drill'], tags: ['table', 'end table', 'legs', 'aprons', 'hardwood'], recipe: tpl('table') },
  { name: 'Nightstand table', summary: 'A small, tall table for beside a bed.', category: 'Furniture', skill: 3, hours: 9, tools: [...ROUTER, 'Chisels'], tags: ['table', 'bedroom', 'nightstand', 'legs'], recipe: tpl('table', { W: 18, D: 16, H: 26 }) },
  { name: 'Coffee table', summary: 'A 42" long, low table with a four-board top.', category: 'Furniture', skill: 3, hours: 12, tools: [...ROUTER, 'Chisels'], tags: ['table', 'living room', 'coffee table', 'low'], recipe: tpl('table', { W: 42, D: 22, H: 18, boards: 4 }) },
  { name: 'Hall console table', summary: 'A long, narrow table for an entry hall or behind a sofa.', category: 'Furniture', skill: 3, hours: 12, tools: [...ROUTER, 'Chisels'], tags: ['table', 'entry', 'console', 'sofa table', 'narrow'], recipe: tpl('table', { W: 48, D: 14, H: 30, boards: 2 }) },
  { name: 'Kitchen table', summary: 'A 5-foot table that seats four to six.', category: 'Furniture', skill: 3, hours: 20, tools: [...ROUTER, 'Chisels', 'Planer'], tags: ['table', 'dining', 'kitchen', 'farmhouse'], recipe: tpl('table', { W: 60, D: 36, H: 30, boards: 6 }) },
  { name: 'Two-step stool', summary: 'A two-step stool from 1x12 sides and 1x6 steps.', category: 'Furniture', skill: 1, hours: 3, tools: POWER, tags: ['stool', 'step', 'kitchen', 'bathroom', 'pine'], recipe: tpl('stepStool') },

  // Shop
  { name: 'Workbench', summary: 'A 5-foot 2x4 workbench with a plywood top and a lower shelf.', category: 'Shop', skill: 1, hours: 6, tools: POWER, tags: ['bench', 'garage', '2x4', 'shop'], recipe: tpl('workbench') },
  { name: 'Compact workbench', summary: 'A 4-foot bench for a small garage or a corner.', category: 'Shop', skill: 1, hours: 5, tools: POWER, tags: ['bench', 'garage', '2x4', 'small'], recipe: tpl('workbench', { W: 48, D: 20 }) },
  { name: 'Standing assembly table', summary: 'A taller bench for standing work, with no shelf in the way of your knees.', category: 'Shop', skill: 1, hours: 5, tools: POWER, tags: ['bench', 'assembly', 'tall', '2x4'], recipe: tpl('workbench', { W: 60, D: 30, H: 38, shelf: false }) },
  { name: 'Shop wall cabinet', summary: 'A plywood wall cabinet for hand tools and hardware.', category: 'Shop', skill: 1, hours: 5, tools: POWER, tags: ['cabinet', 'tools', 'garage', 'wall'], recipe: box({ kind: 'wall', W: 30, H: 24, D: 10, construction: 'screws' }) },

  // Kitchen and gifts
  { name: 'Cutting board', summary: 'An edge-grain board of six glued strips, two woods if you like.', category: 'Kitchen', skill: 1, hours: 3, tools: ['Table saw', 'Clamps', 'Planer or sander', 'Food-safe oil'], tags: ['cutting board', 'glue-up', 'hardwood', 'gift', 'maple', 'walnut'], recipe: tpl('cuttingBoard') },
  { name: 'Large cutting board', summary: 'A 20" board of ten strips for carving and big jobs.', category: 'Kitchen', skill: 2, hours: 4, tools: ['Table saw', 'Clamps', 'Planer or sander', 'Food-safe oil'], tags: ['cutting board', 'butcher block', 'glue-up', 'hardwood'], recipe: tpl('cuttingBoard', { L: 20, n: 10 }) },
  { name: 'Cheese board', summary: 'A small serving board of four strips.', category: 'Gifts', skill: 1, hours: 2, tools: ['Table saw', 'Clamps', 'Sander', 'Food-safe oil'], tags: ['cheese', 'serving', 'gift', 'small', 'hardwood'], recipe: tpl('cuttingBoard', { L: 10, n: 4 }) },

  // Outdoor
  { name: 'Bluebird house', summary: 'A nest box sized for bluebirds: 5x5 floor and a 1-1/2" hole.', category: 'Outdoor', skill: 1, hours: 2, tools: ['Saw', 'Drill', 'Hole saw or spade bit', 'Screwdriver'], tags: ['birdhouse', 'birds', 'bluebird', 'garden', 'cedar'], recipe: tpl('birdhouse', { hole: 1.5 }) },
  { name: 'Wren house', summary: 'A small nest box for wrens and chickadees, with a 1-1/8" hole.', category: 'Outdoor', skill: 1, hours: 2, tools: ['Saw', 'Drill', 'Spade bit', 'Screwdriver'], tags: ['birdhouse', 'birds', 'wren', 'chickadee', 'garden'], recipe: tpl('birdhouse', { floorW: 4, floorD: 4, height: 7, hole: 1.125 }) }
]

const KIND_CATEGORY: Record<string, Category> = { useful: 'Storage', outdoors: 'Outdoor', toy: 'Toys and games', gift: 'Gifts' }
const toolName = (id: string) => TOOLS[id]?.name ?? id.replace(/-/g, ' ')

/** Every plan in the library. */
export const CATALOG: CatalogPlan[] = [
  ...BUILT.map(p => ({ ...p, id: `lib-${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, kidFriendly: false })),
  ...PROJECTS.map((k): CatalogPlan => ({
    id: `kids-${k.id}`, name: k.name, summary: k.blurb, category: KIND_CATEGORY[k.kind] ?? 'Gifts',
    skill: Math.min(3, Math.max(1, k.level)) as Skill, hours: Math.round((k.minutes / 60) * 2) / 2, tools: k.tools.map(toolName),
    tags: ['kids', 'family', 'starter', k.kind], kidFriendly: true, recipe: { kind: 'starter', id: k.id }, steps: k.steps.map(s => s.text)
  }))
]

/** The plan as a new project, ready to open. */
export function buildPlan(plan: CatalogPlan): Project {
  const r = plan.recipe
  if (r.kind === 'starter') return { ...buildDesign(r.id, plan.name), name: plan.name }
  if (r.kind === 'template') return { ...applyTemplate(emptyProject(plan.name), r.id, r.params ?? {}), name: plan.name }
  const res = addCase(emptyProject(plan.name), { ...CASE_DEFAULTS[r.spec.kind], ...r.spec })
  if ('error' in res) throw new Error(res.error)
  return { ...res.project, name: plan.name }
}

/** Outside size of the built plan: width × depth × height, in inches (z is up). */
export function planSize(p: Project): { w: number; d: number; h: number } | null {
  if (!p.boards.length) return null
  const boxes = p.boards.map(worldBox)
  const span = (k: 'x' | 'y' | 'z') => Math.max(...boxes.map(b => b.max[k])) - Math.min(...boxes.map(b => b.min[k]))
  return { w: span('x'), d: span('y'), h: span('z') }
}

export type Filters = { category?: Category | null; maxSkill?: Skill | null; maxHours?: number | null; kidFriendly?: boolean }

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9/"-]+/).filter(Boolean)

/**
 * Plans matching the search words and filters, best first. Every word must match the start of a word somewhere
 * in the plan (name, tags, summary, category or tools); a match in the name counts most.
 */
export function searchCatalog(query: string, f: Filters = {}, all: CatalogPlan[] = CATALOG): CatalogPlan[] {
  const q = words(query).map(w => w.replace(/s$/, ''))
  const scored: { p: CatalogPlan; score: number }[] = []
  for (const p of all) {
    if (f.category && p.category !== f.category) continue
    if (f.maxSkill && p.skill > f.maxSkill) continue
    if (f.maxHours && p.hours > f.maxHours) continue
    if (f.kidFriendly && !p.kidFriendly) continue
    const fields: [string[], number][] = [[words(p.name), 4], [p.tags.flatMap(words), 3], [words(p.category), 2], [words(p.summary), 1], [p.tools.flatMap(words), 1]]
    let score = 0, ok = true
    for (const w of q) {
      const best = Math.max(0, ...fields.map(([ws, weight]) => (ws.some(x => x.startsWith(w)) ? weight : 0)))
      if (!best) { ok = false; break }
      score += best
    }
    if (ok) scored.push({ p, score })
  }
  return scored.sort((a, b) => b.score - a.score || a.p.skill - b.p.skill || a.p.name.localeCompare(b.p.name)).map(s => s.p)
}
