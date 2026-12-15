// Fusion-style tools for parts already made: a mirrored copy across the design's centre line, a row of copies
// (a pattern), and rounded or chamfered edges (a fillet, done the woodworking way with a router profile).
import { worldBox, type Axis } from '../model/geometry'
import { duplicateBoards, mirrorBoards, type OpError } from '../model/ops'
import type { Board, Project } from '../model/types'
import { snap64 } from '../model/units'
import { addEdgeProfile } from '../shaping/edges'
import type { ProfileKind } from '../shaping/types'

const MAX_COPIES = 50

/**
 * The mirror line for the picked parts: the middle of the rest of the design (a left side mirrors about the middle of
 * the seat it holds up, so the copy lands on the seat's far end), or of everything when nothing else is there.
 */
export function designMiddle(p: Project, axis: Axis, picked: string[] = []): number {
  const rest = p.boards.filter(b => !picked.includes(b.id))
  const boxes = (rest.length ? rest : p.boards).map(worldBox)
  return (Math.min(...boxes.map(b => b.min[axis])) + Math.max(...boxes.map(b => b.max[axis]))) / 2
}

/** Copies of the parts, put back exactly where the originals are (duplicating nudges them aside). */
function copiesInPlace(p: Project, ids: string[], name: (b: Board, i: number) => string) {
  const r = duplicateBoards(p, ids)
  const orig = new Map(p.boards.filter(b => ids.includes(b.id)).map(b => [b.id, b]))
  const byCopy = new Map<string, Board>()
  ids.forEach((id, i) => { const o = orig.get(id); if (o) byCopy.set(r.ids[i], o) })
  let i = 0
  const project = { ...r.project, boards: r.project.boards.map(b => { const o = byCopy.get(b.id); return o ? { ...b, position: { ...o.position }, name: name(o, i++) } : b }) }
  return { project, ids: r.ids }
}

/**
 * Mirrored copies of the parts across the plane at `about` along `axis` (the design's middle by default): the right
 * side from the left, the other half of a symmetrical piece. Refuses when the copy would sit on the original.
 */
export function mirrorCopy(p: Project, ids: string[], axis: Axis, about = designMiddle(p, axis, ids)): { project: Project; ids: string[] } | OpError {
  const sel = p.boards.filter(b => ids.includes(b.id))
  if (!sel.length) return { error: 'Pick the parts to mirror first' }
  const r = copiesInPlace(p, sel.map(b => b.id), b => `${b.name} (mirror)`)
  const project = mirrorBoards(r.project, r.ids, axis, about)
  const same = r.ids.every((id, i) => {
    const a = worldBox(project.boards.find(b => b.id === id)!), o = worldBox(sel[i])
    return Math.abs(a.min[axis] - o.min[axis]) < 1 / 64 && Math.abs(a.max[axis] - o.max[axis]) < 1 / 64
  })
  if (same) return { error: 'Those parts sit right on the mirror line, so the copy would land on them' }
  return { project, ids: r.ids }
}

/**
 * A row of `count` (originals included) along `axis`, `step` apart (centre to centre; negative goes the other way):
 * slats, spindles, shelf supports. `spreadOver` instead spaces them evenly so the last copy moves that far.
 */
export function patternCopies(p: Project, ids: string[], axis: Axis, count: number, step: number): { project: Project; ids: string[] } | OpError {
  const sel = p.boards.filter(b => ids.includes(b.id))
  if (!sel.length) return { error: 'Pick the parts to repeat first' }
  if (!Number.isInteger(count) || count < 2) return { error: 'Make at least 2 (the part and one copy)' }
  if (count > MAX_COPIES) return { error: `At most ${MAX_COPIES} in a row` }
  const d = snap64(step)
  if (Math.abs(d) < 1 / 64) return { error: 'Type how far apart, like 3' }
  // Copies may not overlap the one before (a gap of zero is fine: boards side by side).
  const span = Math.max(...sel.map(b => { const w = worldBox(b); return w.max[axis] - w.min[axis] }))
  if (sel.length === 1 && Math.abs(d) < span - 1e-6) return { error: `Copies ${Math.abs(d)}" apart would overlap; the part is ${snap64(span)}" that way` }
  let project = p
  const made: string[] = []
  for (let k = 1; k < count; k++) {
    const r = copiesInPlace(project, sel.map(b => b.id), b => `${b.name} ${k + 1}`)
    project = { ...r.project, boards: r.project.boards.map(b => (r.ids.includes(b.id) ? { ...b, position: { ...b.position, [axis]: snap64(b.position[axis] + k * d) } } : b)) }
    made.push(...r.ids)
  }
  return { project, ids: made }
}

/** The step for `count` in a row spread evenly so the last one moves `distance`. */
export const evenStep = (count: number, distance: number) => (count > 1 ? distance / (count - 1) : 0)

/**
 * Rounds (or chamfers) the edges of each part: the top face's edges, or both faces' ("all"), all the way around.
 * A part where it can't be cut (too thin for the size) is skipped and named.
 */
export function filletEdges(p: Project, ids: string[], size: number, which: 'top' | 'all', profile: Extract<ProfileKind, 'roundover' | 'chamfer'> = 'roundover'): { project: Project; done: number; skipped: string[] } | OpError {
  if (!ids.length) return { error: 'Pick the parts to round first' }
  if (!(size > 0)) return { error: 'Pick a size' }
  let project = p
  const skipped: string[] = []
  let done = 0
  for (const id of ids) {
    const b = project.boards.find(x => x.id === id)
    if (!b) continue
    const sides = b.outline ? (['outline'] as const) : (['left', 'right', 'start', 'end'] as const)
    let next: Project | OpError = project
    for (const face of which === 'all' ? (['top', 'bottom'] as const) : (['top'] as const)) {
      if ('error' in next) break
      next = addEdgeProfile(next, id, { profile, size, face, sides: [...sides] })
    }
    if ('error' in next) skipped.push(`${b.name}: ${next.error}`)
    else { project = next; done++ }
  }
  return { project, done, skipped }
}
