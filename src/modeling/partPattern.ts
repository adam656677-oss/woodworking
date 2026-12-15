// One part's face as a flat drawing at true size: its outline (true curves kept for shaped parts), cutouts and
// drilled holes. Feeds full-size pattern printing and DXF/SVG export for a single part.
import { sketchOf } from '../model/shaped'
import type { Board, Project } from '../model/types'
import { newSketch, type Sketch, type SketchEntity } from '../sketch/types'

/** The part's face pattern, or null for a turned part (its turning sheet is the pattern). */
export function partPattern(p: Project, b: Board): Sketch | null {
  if (b.turning) return null
  const sk = newSketch(`pattern-${b.id}`, b.name, 'precise')
  const src = b.outline ? sketchOf(p, b.outline.sketchId) : undefined
  if (b.outline && src) {
    // Just the shapes that make the outline, its cutouts and its round holes, as drawn (arcs stay arcs).
    const keep = new Set([...b.outline.outer, ...b.outline.holes.flat(), ...b.outline.circles])
    const ents = src.entities.filter(e => keep.has(e.id))
    const pids = new Set(ents.flatMap(e => (e.kind === 'line' ? [e.a, e.b] : e.kind === 'arc' ? [e.center, e.start, e.end] : e.kind === 'circle' ? [e.center] : e.kind === 'spline' ? e.points : [])))
    sk.points = src.points.filter(q => pids.has(q.id)).map(q => ({ ...q }))
    sk.entities = ents.map(e => ({ ...e }))
  } else {
    // A plain board: its rectangle.
    const c = [[0, 0], [b.width, 0], [b.width, b.length], [0, b.length]]
    c.forEach(([x, y], i) => sk.points.push({ id: `c${i}`, x, y }))
    c.forEach((_, i) => sk.entities.push({ id: `e${i}`, kind: 'line', a: `c${i}`, b: `c${(i + 1) % 4}` } as SketchEntity))
  }
  // Drilled holes, measured from the part's corner (only placed on plain parts, where that corner is the drawing's).
  if (!b.outline) {
    b.holes.forEach((h, i) => {
      sk.points.push({ id: `h${i}`, x: h.u, y: h.v })
      sk.entities.push({ id: `hole${i}`, kind: 'circle', center: `h${i}`, r: h.diameter / 2 } as SketchEntity)
    })
  }
  return sk
}
