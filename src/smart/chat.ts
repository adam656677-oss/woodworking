// The design chat: plain sentences that build and change the design in the 3D view ("make it 36 wide", "add a
// shelf", "make the top walnut", "move the shelf up 2 inches"). Offline, the words are read here; online, the
// helper answers with the same kinds of change. Either way every change is checked before it touches the design,
// and the whole message is one undo step.
import { localAxes, isAxisAligned, worldBox, type Axis } from '../model/geometry'
import { changeWood, deleteBoards, renameBoard, updateBoard } from '../model/ops'
import { formatInches } from '../model/units'
import type { Board, Project, Wood } from '../model/types'
import { SPECIES, type Species } from '../library/species'
import { applyTemplate, findTemplate, resolveParams, TEMPLATES, type ParamDef, type ParamValue, type TemplateDef } from '../templates'
import { inchesOf, LEN, matchTemplate, numberOf, readParams, WORD_NUM } from './describe'
import { planToProject, type PlanPart } from './plan'

export type ChatAction =
  /** Start over from a template. */
  | { kind: 'template'; id: string; params: Record<string, ParamValue> }
  /** Change the live template's settings. */
  | { kind: 'params'; patch: Record<string, ParamValue> }
  /** The whole design this size along an axis (parts that span it stretch; parts past the middle move). */
  | { kind: 'overall'; axis: Axis; size: number }
  | { kind: 'resize'; part: string; width?: number; length?: number; thickness?: number }
  | { kind: 'move'; part: string; dx: number; dy: number; dz: number }
  | { kind: 'remove'; part: string }
  | { kind: 'rename'; part: string; name: string }
  | { kind: 'species'; part: string; species: string }
  | { kind: 'add'; part: PlanPart }

export type ChatTurn = { reply: string; actions: ChatAction[]; undo?: boolean }

const AXIS_NAME: Record<Axis, string> = { x: 'wide', y: 'deep', z: 'tall' }
const inch = (n: number) => formatInches(Math.round(n * 64) / 64)

// ─── Finding parts by what they're called ─────────────────────────────────────────────────────────────────────

const ALL = /^(it|everything|all|all of it|the whole thing|every part|all the parts|the whole (?:piece|project|design))$/i

/** A word's singular ("shelves" → shelf, "sides" → side, "legs" → leg). */
function singular(w: string): string {
  if (/ves$/.test(w)) return w.replace(/ves$/, 'f')
  if (/(ss|us)$/.test(w)) return w
  if (/(sh|ch|x)es$/.test(w)) return w.replace(/es$/, '')
  return w.replace(/s$/, '')
}

/** The parts a name points to: "*" or "everything" is all of them, an id is one, "the shelves" is every shelf. */
export function findParts(p: Project, ref: string): Board[] {
  const r = ref.trim().replace(/^(the|a|an|my|that|this|those|these)\s+/i, '').trim()
  if (!r) return []
  if (r === '*' || ALL.test(r)) return p.boards
  const byId = p.boards.find(b => b.id === r)
  if (byId) return [byId]
  const exact = p.boards.filter(b => b.name.toLowerCase() === r.toLowerCase())
  if (exact.length) return exact
  const words = r.toLowerCase().split(/\s+/).map(singular).map(w => w.replace(/[^a-z0-9]/g, '')).filter(Boolean)
  if (!words.length) return []
  return p.boards.filter(b => {
    const name = b.name.toLowerCase().split(/[^a-z0-9]+/).map(singular)
    return words.every(w => name.includes(w))
  })
}

// ─── What's in the design, in words (also what the online helper is told) ───────────────────────────────────

/** The design's overall size, or null when it has no parts. */
export function overallSize(p: Project): { x: number; y: number; z: number; min: { x: number; y: number; z: number } } | null {
  if (!p.boards.length) return null
  const boxes = p.boards.map(worldBox)
  const lo = (a: Axis) => Math.min(...boxes.map(b => b.min[a])), hi = (a: Axis) => Math.max(...boxes.map(b => b.max[a]))
  return { x: hi('x') - lo('x'), y: hi('y') - lo('y'), z: hi('z') - lo('z'), min: { x: lo('x'), y: lo('y'), z: lo('z') } }
}

export function summary(p: Project): string {
  const size = overallSize(p)
  if (!size) return 'The design is empty so far. Tell me what to make, such as "a bookshelf 30 wide and 4 feet tall".'
  const tpl = p.template && findTemplate(p.template.templateId)
  const counts = new Map<string, number>()
  for (const b of p.boards) { const k = b.name.replace(/\s*\d+$/, ''); counts.set(k, (counts.get(k) ?? 0) + 1) }
  const list = [...counts].map(([n, k]) => (k > 1 ? `${k} × ${n}` : n)).join(', ')
  return `${tpl ? `A ${tpl.name.toLowerCase()}` : `"${p.name}"`}, ${inch(size.x)} wide, ${inch(size.y)} deep and ${inch(size.z)} tall, with ${p.boards.length} part${p.boards.length === 1 ? '' : 's'}: ${list}.`
}

/** The design as the online helper reads it: every part with its id, sizes, place and wood. */
export function designForHelper(p: Project): string {
  const tpl = p.template
  const woods = p.woods.map(w => `${w.id} (${w.name}, ${w.species}, ${w.kind}, ${inch(w.thickness)} thick)`).join('; ')
  const parts = p.boards.map(b => {
    const box = worldBox(b)
    const r = (n: number) => Math.round(n * 1000) / 1000
    return `${b.id} "${b.name}": ${r(b.width)} wide × ${r(b.length)} long × ${r(b.thickness)} thick, wood ${b.woodId}, fills x ${r(box.min.x)}..${r(box.max.x)}, y ${r(box.min.y)}..${r(box.max.y)}, z ${r(box.min.z)}..${r(box.max.z)}`
  })
  return [
    `Name: ${p.name}`,
    tpl ? `Live template: ${tpl.templateId} with settings ${JSON.stringify(tpl.params)}` : 'Not a template (free parts).',
    `Woods: ${woods}`,
    `Parts (${parts.length}):`, ...parts.slice(0, 120)
  ].join('\n')
}

// ─── Reading a sentence offline ───────────────────────────────────────────────────────────────────────────────

const LEN_RE = `(${LEN})`
const WIDER = /\b(wider|narrower|taller|shorter|higher|lower|deeper|shallower|longer)\b/i
const DIR_AXIS: Record<string, [Axis, 1 | -1]> = {
  wider: ['x', 1], narrower: ['x', -1], longer: ['x', 1], taller: ['z', 1], higher: ['z', 1], shorter: ['z', -1], lower: ['z', -1], deeper: ['y', 1], shallower: ['y', -1]
}
const MOVE_DIR: Record<string, [Axis, 1 | -1]> = { up: ['z', 1], down: ['z', -1], left: ['x', -1], right: ['x', 1], forward: ['y', -1], back: ['y', 1], backward: ['y', 1], toward: ['y', -1], away: ['y', 1] }

/** Which inches setting a size word means on this template ("wide" → W, "tall" → H). */
function paramForAxis(def: TemplateDef, axis: Axis): ParamDef | undefined {
  const inches = def.params.filter(p => p.kind === 'inches')
  if (axis === 'x') return inches.find(p => p.key === 'W') ?? inches.find(p => /^(top |floor )?width|^length/i.test(p.label))
  if (axis === 'y') return inches.find(p => p.key === 'D') ?? inches.find(p => /depth/i.test(p.label))
  return inches.find(p => p.key === 'H') ?? inches.find(p => /^height|^wall height/i.test(p.label))
}

/** The species a sentence names ("walnut", "red oak", "cherry"), longest name first so "red oak" beats "oak". */
export function speciesIn(text: string): Species | undefined {
  const t = ` ${text.toLowerCase().replace(/[^a-z\s-]/g, ' ')} `
  let best: { s: Species; len: number } | undefined
  for (const s of SPECIES) {
    for (const n of [s.name, ...s.aka]) {
      const w = n.toLowerCase().replace(/\s*\(.*\)/, '')
      if (w.length > 2 && t.includes(` ${w} `) && (!best || w.length > best.len)) best = { s, len: w.length }
    }
  }
  return best?.s
}

const NUMW = String.raw`(\d+|${Object.keys(WORD_NUM).join('|')}|a|an|another|one more)`
const count = (w: string) => (/^(a|an|another|one more)$/i.test(w) ? 1 : numberOf(w) ?? 1)

/** Changes a live template can make from the words: sizes, more or fewer shelves, a back or lid on or off. */
function templateEdits(text: string, p: Project, def: TemplateDef): { patch: Record<string, ParamValue>; said: string[] } {
  const cur = resolveParams(def, p.template!.params)
  const { params, read } = readParams(text, def)
  const patch: Record<string, ParamValue> = { ...params }
  const said = [...read]
  // "6 inches taller", "wider by 4", "a foot shorter"
  const rel = new RegExp(String.raw`(?:${LEN_RE}|a foot|an inch|half an inch)\s*${WIDER.source}|${WIDER.source}\s*by\s*${LEN_RE}`, 'gi')
  for (const m of text.matchAll(rel)) {
    const amount = m[1] ? inchesOf(m[1]) : m[0].match(/^a foot/i) ? 12 : m[0].match(/^an inch/i) ? 1 : m[0].match(/^half an inch/i) ? 0.5 : m[4] ? inchesOf(m[4]) : null
    const dir = DIR_AXIS[(m[2] ?? m[3]).toLowerCase()]
    const prm = dir && paramForAxis(def, dir[0])
    if (amount && prm && !(prm.key in patch)) { patch[prm.key] = (cur[prm.key] as number) + dir[1] * amount; said.push(`${prm.label}: ${inch(patch[prm.key] as number)}`) }
  }
  // "add a shelf", "two more shelves", "one less shelf", "remove a shelf"
  for (const prm of def.params.filter(x => x.kind === 'count')) {
    const one = singular(prm.label.toLowerCase().split(/\s+/)[0])
    const noun = one.endsWith('f') ? `${one.slice(0, -1)}(?:f|ves)` : `${one}(?:e?s)?`
    const more = new RegExp(String.raw`\b(?:add|put in)\s+${NUMW}\s+(?:more\s+)?${noun}|\b${NUMW}\s+more\s+${noun}`, 'i').exec(text)
    const less = new RegExp(String.raw`\b(?:remove|take out|take away|drop)\s+${NUMW}\s+${noun}|\b${NUMW}\s+(?:less|fewer)\s+${noun}`, 'i').exec(text)
    // "add two strips" is two more, not two in all.
    if ((more || less) && prm.key in params) { delete patch[prm.key]; said.splice(said.findIndex(x => x.startsWith(`${prm.label}:`)), 1) }
    if (prm.key in patch) continue
    if (more) patch[prm.key] = (cur[prm.key] as number) + count(more[1] ?? more[2])
    else if (less) patch[prm.key] = (cur[prm.key] as number) - count(less[1] ?? less[2])
    if (prm.key in patch) said.push(`${prm.label}: ${patch[prm.key]}`)
  }
  // "no back", "without a lid", "add a lower shelf"
  for (const prm of def.params.filter(x => x.kind === 'bool')) {
    const noun = prm.label.toLowerCase().split(/\s+/).filter(w => !/^(lower|adjustable)$/.test(w))[0]
    if (prm.key in patch && prm.key !== 'lid') continue
    if (new RegExp(String.raw`\b(no|without|remove|take off|take out|drop)\s+(?:the\s+|a\s+)?(?:\w+\s+)?${noun}\b`, 'i').test(text)) patch[prm.key] = false
    else if (new RegExp(String.raw`\b(with|add|put on|put in)\s+(?:a\s+|the\s+|an\s+)?(?:\w+\s+)?${noun}\b`, 'i').test(text)) patch[prm.key] = true
    else continue
    said.push(`${prm.label}: ${patch[prm.key] ? 'yes' : 'no'}`)
  }
  for (const k of Object.keys(patch)) if (patch[k] === cur[k]) delete patch[k]
  return { patch, said }
}

const PART = String.raw`((?:the\s+)?[a-z][a-z0-9 -]*?)`

/** Reads one sentence into changes, with no internet. */
export function interpretOffline(text: string, p: Project): ChatTurn {
  const t = text.trim().replace(/[.!?]+$/, '')
  if (!t) return { reply: 'Tell me what to make or what to change.', actions: [] }
  if (/^(undo|undo that|take that back|go back|put it back)$/i.test(t)) return { reply: 'Undone.', actions: [], undo: true }
  if (/\b(what('s| is) (it|this|in it)|list (the )?parts|how big|what size|describe it)\b/i.test(t)) return { reply: summary(p), actions: [] }

  const tpl = p.template && findTemplate(p.template.templateId)
  // A new design: an empty project, or words like "start", "new" or "instead", or a different kind of piece.
  const named = matchTemplate(t)
  if (named && (!p.boards.length || /\b(new|start|instead|start over|begin)\b/i.test(t) || (tpl && named.def.id !== tpl.id && /\b(make|build|design|want)\b/i.test(t)))) {
    const sp = speciesIn(t)
    const extra = sp ? ` I'll make it in ${sp.name.toLowerCase()}.` : ''
    const actions: ChatAction[] = [{ kind: 'template', id: named.def.id, params: named.params }]
    if (sp) actions.push({ kind: 'species', part: '*', species: sp.id })
    return { reply: `Here's a ${named.def.name.toLowerCase()}${named.read.length ? ` (${named.read.join(', ')})` : ''}.${extra} Tell me what to change: sizes, shelves, wood, or a part by name.`, actions }
  }

  const actions: ChatAction[] = []
  const said: string[] = []

  // Live template settings first: they rebuild the whole piece properly (joints and all).
  if (tpl) {
    const { patch, said: s } = templateEdits(t, p, tpl)
    if (Object.keys(patch).length) { actions.push({ kind: 'params', patch }); said.push(...s) }
  }

  // "rename the top to Tabletop"
  const rn = new RegExp(String.raw`\brename\s+${PART}\s+(?:to|as)\s+["']?([^"']{1,60})["']?$`, 'i').exec(t)
  if (rn && findParts(p, rn[1]).length) { actions.push({ kind: 'rename', part: rn[1], name: rn[2].trim() }); said.push(`renamed ${rn[1].replace(/^the\s+/i, '')} to ${rn[2].trim()}`) }

  // "remove the back", "delete the stretchers" (unless the template already took it out)
  const rm = new RegExp(String.raw`\b(?:remove|delete|take off|take out|get rid of)\s+${PART}$`, 'i').exec(t)
  if (rm && !actions.some(a => a.kind === 'params') && findParts(p, rm[1]).length && !ALL.test(rm[1].replace(/^the\s+/i, ''))) {
    actions.push({ kind: 'remove', part: rm[1] }); said.push(`removed ${rm[1].replace(/^the\s+/i, '')}`)
  }

  // "move the shelf up 2 inches", "move the top left 1/2"
  const mv = new RegExp(String.raw`\b(?:move|slide|raise|lower|shift)\s+${PART}\s+(up|down|left|right|forward|back|backward|toward me|away)\s+(?:by\s+)?${LEN_RE}`, 'i').exec(t)
    ?? new RegExp(String.raw`\b(?:move|slide|shift)\s+${PART}\s+${LEN_RE}\s+(up|down|left|right|forward|back|backward)`, 'i').exec(t)
  if (mv) {
    const [ref, dirWord, amountText] = /^\d/.test(mv[2]) ? [mv[1], mv[3], mv[2]] : [mv[1], mv[2], mv[3]]
    const d = MOVE_DIR[dirWord.toLowerCase().split(/\s+/)[0]]
    const amount = inchesOf(amountText)
    if (d && amount && findParts(p, ref).length) {
      actions.push({ kind: 'move', part: ref, dx: d[0] === 'x' ? d[1] * amount : 0, dy: d[0] === 'y' ? d[1] * amount : 0, dz: d[0] === 'z' ? d[1] * amount : 0 })
      said.push(`moved ${ref.replace(/^the\s+/i, '')} ${dirWord} ${inch(amount)}`)
    }
  }

  // "make the top 1 inch thick", "the shelves 28 long", "make the legs 2 wide"
  const sizeRe = new RegExp(String.raw`\b(?:make|set|cut|change)\s+${PART}\s+(?:to\s+|be\s+)?${LEN_RE}\s*(thick|thickness|wide|width|long|length)\b`, 'gi')
  for (const m of t.matchAll(sizeRe)) {
    const ref = m[1]
    if (ALL.test(ref.replace(/^the\s+/i, '')) || !findParts(p, ref).length) continue
    const v = inchesOf(m[2])
    if (!v) continue
    const field = /^thick/i.test(m[3]) ? 'thickness' : /^wid/i.test(m[3]) ? 'width' : 'length'
    actions.push({ kind: 'resize', part: ref, [field]: v })
    said.push(`${ref.replace(/^the\s+/i, '')} ${inch(v)} ${field === 'thickness' ? 'thick' : field === 'width' ? 'wide' : 'long'}`)
  }

  // The whole piece's size on free parts: "make it 36 wide", "6 inches taller"
  if (!tpl && p.boards.length) {
    const size = overallSize(p)!
    const abs = new RegExp(String.raw`\b(?:make\s+)?(?:it|everything|the whole thing)\s+(?:to\s+|be\s+)?${LEN_RE}\s*(wide|tall|high|deep)\b`, 'gi')
    for (const m of t.matchAll(abs)) {
      const v = inchesOf(m[1]); const ax: Axis = /wide/i.test(m[2]) ? 'x' : /deep/i.test(m[2]) ? 'y' : 'z'
      if (v) { actions.push({ kind: 'overall', axis: ax, size: v }); said.push(`${inch(v)} ${AXIS_NAME[ax]}`) }
    }
    const rel = new RegExp(String.raw`${LEN_RE}\s*${WIDER.source}|${WIDER.source}\s*by\s*${LEN_RE}`, 'gi')
    for (const m of t.matchAll(rel)) {
      const amount = inchesOf(m[1] ?? m[4]); const dir = DIR_AXIS[(m[2] ?? m[3]).toLowerCase()]
      if (amount && dir && !actions.some(a => a.kind === 'overall' && a.axis === dir[0])) {
        const v = size[dir[0]] + dir[1] * amount
        actions.push({ kind: 'overall', axis: dir[0], size: v }); said.push(`${inch(v)} ${AXIS_NAME[dir[0]]}`)
      }
    }
  }

  // "make it walnut", "make the top cherry"
  const sp = speciesIn(t)
  if (sp && p.boards.length) {
    const which = new RegExp(String.raw`\b(?:make|build|change|do|switch)\s+${PART}\s+(?:in\s+|out of\s+|from\s+|to\s+)?(?:\w+\s+)?${sp.name.split(' ').pop()}`, 'i').exec(t)
      ?? new RegExp(String.raw`\b(?:make|build|change|do|switch)\s+${PART}\s+(?:in|out of|from|to)\b`, 'i').exec(t)
    let ref = which?.[1]?.trim() ?? '*'
    if (ALL.test(ref.replace(/^the\s+/i, '')) || !findParts(p, ref).length) ref = '*'
    actions.push({ kind: 'species', part: ref, species: sp.id })
    said.push(`${ref === '*' ? 'everything' : ref.replace(/^the\s+/i, '')} in ${sp.name.toLowerCase()}`)
  }

  if (!actions.length) {
    const hint = tpl
      ? `Try "make it 36 wide", "6 inches taller", "add a shelf", "no back", "make it walnut", or a part by name such as "move the ${p.boards[0]?.name.toLowerCase() ?? 'top'} up 2 inches".`
      : p.boards.length
        ? `Try "make it 36 wide", "6 inches taller", "make the ${p.boards[0].name.toLowerCase()} 1 inch thick", "move the ${p.boards[0].name.toLowerCase()} up 2 inches", "remove the ${p.boards[0].name.toLowerCase()}" or "make it cherry".`
        : `Start with what to make, such as "a bookshelf 30 wide and 4 feet tall with 3 shelves" or "a cutting board 12 wide". I know ${TEMPLATES.map(x => x.name.toLowerCase()).join(', ')}.`
    return { reply: `I didn't catch a change in that. ${hint}`, actions: [] }
  }
  return { reply: `Done: ${said.join('; ')}.`, actions }
}

// ─── Checking the online helper's answer ──────────────────────────────────────────────────────────────────────

const isNum = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const isStr = (v: unknown, max = 80): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const LIES = ['flat-x', 'flat-y', 'wall-x', 'wall-y', 'upright-x', 'upright-y']

/** The helper's answer as changes, each checked; anything that doesn't make sense is left out and said so. */
export function checkChatAnswer(raw: unknown, p: Project): ChatTurn | { error: string } {
  const r = raw as any
  if (!r || typeof r !== 'object') return { error: "The helper's answer couldn't be read. Try again." }
  const reply = isStr(r.reply, 2000) ? r.reply.trim() : 'Done.'
  const list: unknown[] = Array.isArray(r.actions) ? r.actions.slice(0, 80) : []
  const actions: ChatAction[] = []
  let skipped = 0
  const part = (v: unknown) => isStr(v, 80) && (v === '*' || findParts(p, v).length > 0)
  for (const a of list as any[]) {
    const k = a?.kind
    if (k === 'template' && findTemplate(a.id)) {
      const def = findTemplate(a.id)!
      const params: Record<string, ParamValue> = {}
      for (const d of def.params) {
        const v = a.params?.[d.key]
        if ((d.kind === 'inches' || d.kind === 'count') && isNum(v, -1e6, 1e6)) params[d.key] = v
        else if (d.kind === 'bool' && typeof v === 'boolean') params[d.key] = v
        else if ((d.kind === 'choice' && d.options?.includes(v)) || (d.kind === 'wood' && p.woods.some(w => w.id === v))) params[d.key] = v
      }
      actions.push({ kind: 'template', id: def.id, params })
    } else if (k === 'params' && a.patch && typeof a.patch === 'object') {
      const started = [...actions].reverse().find((x): x is Extract<ChatAction, { kind: 'template' }> => x.kind === 'template')
      const tplId = started?.id ?? p.template?.templateId
      const def = tplId && findTemplate(tplId)
      if (!def) { skipped++; continue }
      const patch: Record<string, ParamValue> = {}
      for (const d of def.params) {
        const v = a.patch[d.key]
        if ((d.kind === 'inches' || d.kind === 'count') && isNum(v, -1e6, 1e6)) patch[d.key] = v
        else if (d.kind === 'bool' && typeof v === 'boolean') patch[d.key] = v
        else if ((d.kind === 'choice' && d.options?.includes(v)) || (d.kind === 'wood' && p.woods.some(w => w.id === v))) patch[d.key] = v
      }
      if (Object.keys(patch).length) actions.push({ kind: 'params', patch }); else skipped++
    } else if (k === 'overall' && ['x', 'y', 'z'].includes(a.axis) && isNum(a.size, 1, 200)) actions.push({ kind: 'overall', axis: a.axis, size: a.size })
    else if (k === 'resize' && part(a.part) && [a.width, a.length, a.thickness].some(v => v !== undefined) && [a.width, a.length, a.thickness].every(v => v === undefined || isNum(v, 0.0625, 144))) {
      actions.push({ kind: 'resize', part: a.part, ...(a.width !== undefined ? { width: a.width } : {}), ...(a.length !== undefined ? { length: a.length } : {}), ...(a.thickness !== undefined ? { thickness: a.thickness } : {}) })
    } else if (k === 'move' && part(a.part) && [a.dx ?? 0, a.dy ?? 0, a.dz ?? 0].every(v => isNum(v, -200, 200))) actions.push({ kind: 'move', part: a.part, dx: a.dx ?? 0, dy: a.dy ?? 0, dz: a.dz ?? 0 })
    else if (k === 'remove' && part(a.part)) actions.push({ kind: 'remove', part: a.part })
    else if (k === 'rename' && part(a.part) && isStr(a.name, 60)) actions.push({ kind: 'rename', part: a.part, name: a.name.trim() })
    else if (k === 'species' && part(a.part) && SPECIES.some(s => s.id === a.species)) actions.push({ kind: 'species', part: a.part, species: a.species })
    else if (k === 'add' && a.part && isStr(a.part.name, 60) && isNum(a.part.width, 0.1, 120) && isNum(a.part.length, 0.1, 144) && isNum(a.part.thickness, 0.1, 8) &&
      isNum(a.part.x, -200, 200) && isNum(a.part.y, -200, 200) && isNum(a.part.z, -200, 200) && LIES.includes(a.part.lies)) {
      const q = a.part
      actions.push({ kind: 'add', part: { name: q.name.trim(), width: q.width, length: q.length, thickness: q.thickness, x: q.x, y: q.y, z: q.z, lies: q.lies } })
    } else skipped++
  }
  if (!actions.length && list.length) return { error: "The helper's changes didn't fit this design, so nothing was changed. Try saying it another way." }
  return { reply: skipped ? `${reply} (${skipped} change${skipped === 1 ? '' : 's'} didn't fit the design and ${skipped === 1 ? 'was' : 'were'} left out.)` : reply, actions }
}

// ─── Making the changes ───────────────────────────────────────────────────────────────────────────────────────

/** A copy of a stock wood in another species ("3/4" Plywood" → "Black cherry 3/4" plywood"), added once. */
function woodIn(p: Project, w: Wood, s: Species): { project: Project; id: string } {
  if (w.species.toLowerCase() === s.name.toLowerCase()) return { project: p, id: w.id }
  const base = w.id.replace(/~[a-z-]+$/, '')
  const id = `${base}~${s.id}`
  if (p.woods.some(x => x.id === id)) return { project: p, id }
  const from = p.woods.find(x => x.id === base) ?? w
  const label = from.name.replace(/\bhardwood\s*/i, '').replace(/\bplywood\b/i, 'plywood').trim()
  const wood: Wood = {
    ...from, id, name: `${s.name} ${label}`.trim(), species: s.name, builtIn: false,
    ...(from.kind !== 'sheet' ? { pricePerBoardFoot: (s.price[0] + s.price[1]) / 2, pricePerPiece: undefined } : {})
  }
  return { project: { ...p, woods: [...p.woods, wood] }, id }
}

/** A board stretched or moved so the whole design is this size along an axis. */
function stretch(p: Project, axis: Axis, size: number): Project | string {
  const all = overallSize(p)
  if (!all) return 'There are no parts to size yet.'
  const span = all[axis], lo = all.min[axis], delta = size - span
  if (Math.abs(delta) < 1e-6) return p
  const mid = lo + span / 2, tol = 1 / 32
  let next = p
  for (const b of p.boards) {
    const box = worldBox(b)
    if (box.min[axis] <= lo + tol && box.max[axis] >= lo + span - tol) {
      if (!isAxisAligned(b)) return `${b.name} is turned at an angle, so I can't stretch it. Change its size by hand.`
      const ax = localAxes(b)
      const field = (['width', 'length', 'thickness'] as const).find(f => ax[f].axis === axis)!
      if (field === 'thickness') continue
      const v = b[field] + delta
      if (v < 0.25) return `That would make ${b.name} too small.`
      next = updateBoard(next, b.id, { [field]: v })
      const moved = worldBox(next.boards.find(x => x.id === b.id)!)
      if (Math.abs(moved.min[axis] - box.min[axis]) > 1e-9) next = updateBoard(next, b.id, { position: { ...b.position, [axis]: b.position[axis] - (moved.min[axis] - box.min[axis]) } })
    } else if (box.min[axis] > mid) {
      next = updateBoard(next, b.id, { position: { ...b.position, [axis]: b.position[axis] + delta } })
    }
  }
  return next
}

/** A board's formulas for the fields the chat set are dropped, so the recalculation doesn't put them back. */
const unformula = (b: Board, keys: string[]): Partial<Board> => {
  if (!b.formulas) return {}
  const f = { ...b.formulas }
  for (const k of keys) delete f[k]
  return { formulas: f }
}

/** Makes the changes, in order; the first one that can't be made stops it and nothing is changed. */
export function applyActions(p: Project, actions: ChatAction[]): { project: Project } | { error: string } {
  let q = p
  for (const a of actions) {
    try {
      if (a.kind === 'template') {
        const { template: _t, ...rest } = q
        q = applyTemplate({ ...rest, boards: [], joints: [] }, a.id, a.params)
      } else if (a.kind === 'params') {
        if (!q.template) return { error: 'This design is no longer a template, so its settings can’t change. Change its parts by name instead.' }
        q = applyTemplate(q, q.template.templateId, { ...q.template.params, ...a.patch })
      } else if (a.kind === 'overall') {
        const r = stretch(q, a.axis, a.size)
        if (typeof r === 'string') return { error: r }
        q = r
      } else if (a.kind === 'species') {
        const s = SPECIES.find(x => x.id === a.species)!
        const targets = findParts(q, a.part)
        if (q.template && a.part === '*') {
          // A live template keeps its woods in its settings: switch each one so it survives the next size change.
          const def = findTemplate(q.template.templateId)!
          const patch: Record<string, ParamValue> = {}
          for (const d of def.params.filter(x => x.kind === 'wood')) {
            const w = q.woods.find(x => x.id === q.template!.params[d.key])
            if (!w || (w.kind === 'sheet' && /(plywood|mdf)/i.test(w.name) && d.key.toLowerCase().includes('back'))) continue
            const r = woodIn(q, w, s); q = r.project; patch[d.key] = r.id
          }
          q = applyTemplate(q, q.template!.templateId, { ...q.template!.params, ...patch })
        } else {
          if (q.template) q = dropTemplate(q)
          for (const b of targets) {
            const w = q.woods.find(x => x.id === b.woodId)
            if (!w) continue
            const r = woodIn(q, w, s); q = changeWood(r.project, b.id, r.id)
          }
        }
      } else if (a.kind === 'add') {
        if (q.template) q = dropTemplate(q)
        const one = planToProject({ name: q.name, parts: [a.part], steps: [] }, { ...q, boards: [] })
        q = { ...q, boards: [...q.boards, ...one.boards] }
      } else {
        if (q.template) q = dropTemplate(q)
        const targets = findParts(q, a.part)
        if (!targets.length) return { error: `I couldn't find a part called "${a.part}".` }
        if (a.kind === 'remove') {
          if (targets.length === q.boards.length) return { error: 'That would remove every part. Say "start over" with what to make instead.' }
          q = deleteBoards(q, targets.map(b => b.id))
        } else if (a.kind === 'rename') {
          for (const [i, b] of targets.entries()) q = renameBoard(q, b.id, targets.length > 1 ? `${a.name} ${i + 1}` : a.name)
        } else if (a.kind === 'move') {
          for (const b of targets) q = updateBoard(q, b.id, { position: { x: b.position.x + a.dx, y: b.position.y + a.dy, z: b.position.z + a.dz }, ...unformula(b, ['x', 'y', 'z']) })
        } else if (a.kind === 'resize') {
          for (const b of targets) {
            const patch: Partial<Board> = {}
            if (a.width !== undefined) patch.width = a.width
            if (a.length !== undefined) patch.length = a.length
            if (a.thickness !== undefined) patch.thickness = a.thickness
            q = updateBoard(q, b.id, { ...patch, ...unformula(b, Object.keys(patch)) })
          }
        }
      }
    } catch (e) { return { error: (e as Error).message } }
  }
  return { project: q }
}

/** A template turned into plain parts, so single parts can change (its settings no longer resize it). */
function dropTemplate(p: Project): Project {
  const { template: _t, ...rest } = p
  return rest
}

/** Whether the changes turn a live template into plain parts (said in the reply, so it isn't a surprise). */
export const dropsTemplate = (p: Project, actions: ChatAction[]) => {
  let live = !!p.template
  for (const a of actions) {
    if (a.kind === 'template') live = true
    else if (live && (a.kind === 'add' || a.kind === 'remove' || a.kind === 'move' || a.kind === 'resize' || a.kind === 'rename' || (a.kind === 'species' && a.part !== '*'))) return true
  }
  return false
}

