// The modeling timeline, the way Fusion keeps one: every modeling step in order, with the numbers it was made with.
// Change an earlier step's number (or delete it, or roll the model back to it) and the design is rebuilt from the
// parts it started with, step by step. Changes made with the other tools between steps (moving a part, a joint,
// a new size) are kept as "changes" steps by part id, so rebuilding doesn't lose them.
import type { OpError } from '../model/ops'
import { formatInches } from '../model/units'
import type { EditSet, ModelHistory, ModelParts, ModelStep, Project } from '../model/types'
import { facePlane, pullProfile, pushPullFace } from './core'
import { cutInto, joinParts, subtractPart } from './solids'

const PARTS = ['boards', 'joints', 'sketches', 'groups'] as const
type PartKey = (typeof PARTS)[number]
type Item = { id: string; name?: string } & Record<string, unknown>
const DEL = '$del'

export const partsOf = (p: Project): ModelParts => ({ boards: p.boards, joints: p.joints, sketches: p.sketches, groups: p.groups })

const nameOf = (p: Project, id: string) => p.boards.find(b => b.id === id)?.name ?? 'a part'

/** One line for the timeline: what the step did, in plain words. */
export function stepLabel(p: Project, s: ModelStep): string {
  switch (s.kind) {
    case 'pull': return `${s.name}: pulled ${fmt(s.distance)}`
    case 'cut': return `Cut into ${nameOf(p, s.on.partId)}: ${fmt(s.depth)} deep`
    case 'pushpull': return `Push/Pull ${nameOf(p, s.on.partId)}: ${fmt(s.distance)}`
    case 'join': return `Joined ${nameOf(p, s.partId)}`
    case 'subtract': return `${nameOf(p, s.toolId)} cut out of ${nameOf(p, s.partId)}`
    case 'edits': return s.label
  }
}
const fmt = (n: number) => formatInches(n, { sixtyFourths: true })

/** Does one step to the design. */
export function runStep(p: Project, s: ModelStep): Project | OpError {
  switch (s.kind) {
    case 'pull': {
      let plane = s.plane
      if (s.on) {
        const b = p.boards.find(x => x.id === s.on!.partId)
        if (!b) return { error: 'The part it was sketched on is gone' }
        plane = facePlane(b, s.on.axis, s.on.side)
      }
      const r = pullProfile(p, plane, s.profile, s.distance, s.woodId, s.name, { partId: s.partId, sketchId: `${s.id}-s` })
      return 'error' in r ? r : r.project
    }
    case 'cut': return cutInto(p, s.on, s.profile, s.depth, s.id)
    case 'pushpull': return pushPullFace(p, s.on.partId, s.on.axis, s.on.side, s.distance)
    case 'join': return joinParts(p, s.partId, s.otherId, `${s.id}-s`)
    case 'subtract': return subtractPart(p, s.partId, s.toolId, s.keepTool, s.id)
    case 'edits': return applyEdits(p, s.edits)
  }
}

/**
 * Rebuilds the parts from the timeline's starting parts through its first `upto` steps. Everything that isn't a part
 * (finish, notes, prices, settings) comes from `current`. Steps that no longer work are skipped and listed.
 */
export function replay(current: Project, h: ModelHistory, upto = h.marker): Project {
  let p: Project = { ...current, ...h.base }
  const problems: Record<string, string> = {}
  for (const s of h.steps.slice(0, upto)) {
    const r = runStep(p, s)
    if ('error' in r) problems[s.id] = r.error
    else p = r
  }
  // A joint whose part a changed step no longer makes goes with it.
  const ids = new Set(p.boards.map(b => b.id))
  const joints = p.joints.filter(j => ids.has(j.hostBoardId) && ids.has(j.partnerBoardId))
  return { ...p, joints, history: { ...h, marker: upto, ...(Object.keys(problems).length ? { problems } : { problems: undefined }) } }
}

/** Adds a finished modeling step at the marker (`next` is the design after it, `prev` before). */
export function recordStep(prev: Project, next: Project, step: ModelStep): Project {
  const h = prev.history ?? { base: partsOf(prev), steps: [], marker: 0 }
  const steps = [...h.steps.slice(0, h.marker), step, ...h.steps.slice(h.marker)]
  return { ...next, history: { ...h, steps, marker: h.marker + 1 } }
}

/** Changes one step's numbers and rebuilds the design. */
export function editStep(current: Project, stepId: string, patch: Partial<ModelStep>): Project | OpError {
  const h = current.history
  const s = h?.steps.find(x => x.id === stepId)
  if (!h || !s) return { error: 'That step is gone' }
  const steps = h.steps.map(x => (x.id === stepId ? ({ ...x, ...patch, id: x.id, kind: x.kind } as ModelStep) : x))
  // Rebuild only up to the marker; a rolled-back step is checked when the model rolls forward over it.
  const next = replay(current, { ...h, steps })
  const failed = next.history?.problems?.[stepId]
  if (failed && h.steps.indexOf(s) < h.marker) return { error: failed }
  return next
}

/** Takes a step out of the timeline and rebuilds the design without it. */
export function deleteStep(current: Project, stepId: string): Project | OpError {
  const h = current.history
  const i = h?.steps.findIndex(x => x.id === stepId) ?? -1
  if (!h || i < 0) return { error: 'That step is gone' }
  const steps = h.steps.filter(x => x.id !== stepId)
  return replay(current, { ...h, steps }, i < h.marker ? h.marker - 1 : h.marker)
}

/** Shows the model as it was after `marker` steps (later steps stay on the timeline, rolled back). */
export function rollTo(current: Project, marker: number): Project | OpError {
  const h = current.history
  if (!h) return { error: 'Nothing has been modeled yet' }
  const m = Math.max(0, Math.min(h.steps.length, Math.round(marker)))
  if (m === h.marker) return current
  return replay(current, h, m)
}

// ---- Changes made with other tools, kept by id ----

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

/** What changed in the parts between two versions of the design, or null when nothing did. */
export function diffParts(prev: Project, next: Project): EditSet | null {
  const e: EditSet = { put: {}, patch: {}, remove: {} }
  let any = false
  for (const key of PARTS) {
    const a = (prev[key] ?? []) as unknown as Item[], b = (next[key] ?? []) as unknown as Item[]
    if (a === b) continue
    const old = new Map(a.map(x => [x.id, x]))
    const seen = new Set<string>()
    for (const x of b) {
      seen.add(x.id)
      const o = old.get(x.id)
      if (!o) { (e.put[key] ??= {})[x.id] = x; any = true; continue }
      if (o === x) continue
      const patch: Record<string, unknown> = {}
      const gone: string[] = []
      for (const f of new Set([...Object.keys(o), ...Object.keys(x)])) {
        if (x[f] === undefined && o[f] !== undefined) gone.push(f)
        else if (!same(o[f], x[f])) patch[f] = x[f]
      }
      if (gone.length) patch[DEL] = gone
      if (Object.keys(patch).length) { (e.patch[key] ??= {})[x.id] = patch; any = true }
    }
    const removed = a.filter(x => !seen.has(x.id)).map(x => x.id)
    if (removed.length) { e.remove[key] = removed; any = true }
  }
  return any ? e : null
}

function patchItem<T extends Item>(x: T, patch: Record<string, unknown>): T {
  const n: Record<string, unknown> = { ...x }
  for (const [f, v] of Object.entries(patch)) if (f !== DEL) n[f] = v
  for (const f of (patch[DEL] as string[] | undefined) ?? []) delete n[f]
  return n as T
}

/** Does a set of kept changes to the design (a part a step no longer makes is skipped). */
export function applyEdits(p: Project, e: EditSet): Project {
  const out: Project = { ...p }
  for (const key of PARTS) {
    const put = e.put[key] ?? {}, patch = e.patch[key] ?? {}, remove = new Set(e.remove[key] ?? [])
    if (!Object.keys(put).length && !Object.keys(patch).length && !remove.size) continue
    const list = ((p[key] ?? []) as unknown as Item[]).filter(x => !remove.has(x.id)).map(x => (patch[x.id] ? patchItem(x, patch[x.id]) : x))
    const at = new Map(list.map((x, i) => [x.id, i]))
    for (const [id, x] of Object.entries(put)) {
      const i = at.get(id)
      if (i === undefined) list.push(x as Item)
      else list[i] = x as Item
    }
    ;(out as Record<PartKey, unknown>)[key] = list
  }
  return out
}

/** One set of changes followed by another, as one set. */
export function composeEdits(a: EditSet, b: EditSet): EditSet {
  const out: EditSet = { put: {}, patch: {}, remove: {} }
  for (const key of PARTS) {
    const put = { ...(a.put[key] ?? {}) } as Record<string, Item>
    const patch = { ...(a.patch[key] ?? {}) }
    const remove = new Set(a.remove[key] ?? [])
    for (const id of b.remove[key] ?? []) {
      const madeHere = id in put
      delete put[id]
      delete patch[id]
      if (!madeHere) remove.add(id)
    }
    for (const [id, x] of Object.entries(b.put[key] ?? {})) { put[id] = x as Item; delete patch[id]; remove.delete(id) }
    for (const [id, pt] of Object.entries(b.patch[key] ?? {})) {
      if (put[id]) { put[id] = patchItem(put[id], pt); continue }
      const before = { ...(patch[id] ?? {}) }
      const del = new Set((before[DEL] as string[] | undefined) ?? [])
      for (const [f, v] of Object.entries(pt)) if (f !== DEL) { before[f] = v; del.delete(f) }
      for (const f of (pt[DEL] as string[] | undefined) ?? []) { delete before[f]; del.add(f) }
      if (del.size) before[DEL] = [...del]
      else delete before[DEL]
      patch[id] = before
    }
    if (Object.keys(put).length) out.put[key] = put
    if (Object.keys(patch).length) out.patch[key] = patch
    if (remove.size) out.remove[key] = [...remove]
  }
  return out
}

/** Plain words for a set of changes: which parts were added, removed or changed. */
function editsLabel(p: Project, e: EditSet): string {
  const name = (id: string) => (e.put.boards?.[id] as Item | undefined)?.name ?? p.boards.find(b => b.id === id)?.name ?? 'a part'
  const list = (ids: string[]) => (ids.length > 2 ? `${ids.slice(0, 2).map(name).join(', ')} and ${ids.length - 2} more` : ids.map(name).join(' and '))
  const added = Object.keys(e.put.boards ?? {}), changed = Object.keys(e.patch.boards ?? {}), removed = e.remove.boards ?? []
  const parts = [
    added.length ? `added ${list(added)}` : '',
    changed.length ? `changed ${list(changed)}` : '',
    removed.length ? `removed ${removed.length} part${removed.length === 1 ? '' : 's'}` : '',
    e.put.joints || e.patch.joints || e.remove.joints ? 'joints' : ''
  ].filter(Boolean)
  const text = parts.length ? parts.join(', ') : 'drawings and groups'
  return `Other changes: ${text}`
}

/**
 * Keeps a change made with the other tools on the timeline (called on every change to a design that has one). A
 * change from the timeline itself brings a new timeline, so it is left alone. Changes in a row are kept as one step.
 */
export function trackEdits(prev: Project, next: Project): Project {
  const h = next.history
  if (!h || h !== prev.history) return next
  const diff = diffParts(prev, next)
  if (!diff) return next
  const last = h.marker > 0 ? h.steps[h.marker - 1] : undefined
  let steps: ModelStep[]
  if (last?.kind === 'edits') {
    const edits = composeEdits(last.edits, diff)
    steps = h.steps.map(s => (s === last ? { ...last, edits, label: editsLabel(next, edits) } : s))
    return { ...next, history: { ...h, steps } }
  }
  const step: ModelStep = { id: `m_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, kind: 'edits', label: editsLabel(next, diff), edits: diff }
  steps = [...h.steps.slice(0, h.marker), step, ...h.steps.slice(h.marker)]
  return { ...next, history: { ...h, steps, marker: h.marker + 1 } }
}
