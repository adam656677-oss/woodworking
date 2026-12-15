// Turns a block build into the design's parts (each piece one board, cut from real lumber) and into build steps, layer by layer.
import { FLOOR, boardForBox, pullProfile } from '../../modeling/core'
import { addBoard } from '../../model/ops'
import type { Project, Wood } from '../../model/types'
import { COLORS, PLATE, STUD, pieceSize, toPieces, type BlockBuild, type Piece } from './blocks'

/** The narrowest lumber of the piece's thickness that it can be cut from. */
export function woodFor(woods: Wood[], p: Piece): Wood | null {
  const { thickness, width } = pieceSize(p)
  const fits = woods.filter(w => w.kind === 'lumber' && Math.abs(w.thickness - thickness) < 1e-6 && w.width >= width - 1e-6)
  return fits.sort((a, b) => a.width - b.width)[0] ?? null
}

export type NamedPiece = Piece & { name: string; woodId: string; woodName: string; note?: string }

const SHAPE_WORD = { box: '', slope: ' slope', round: ' round' } as const
/** How a grown-up cuts a piece that isn't a plain square cut. */
export const CUT_NOTE = { slope: 'rip corner to corner on the table saw; one 2x4 makes two', round: 'cut with a 3-1/2" hole saw' } as const

/** Every piece, named by colour and number ("Red 2"), with the lumber it is cut from. */
export function namedPieces(woods: Wood[], build: BlockBuild): NamedPiece[] | { error: string } {
  const count: Record<string, number> = {}
  const out: NamedPiece[] = []
  for (const p of toPieces(build)) {
    const wood = woodFor(woods, p)
    if (!wood) return { error: `No lumber in the wood list is ${pieceSize(p).thickness}" thick and wide enough.` }
    const label = `${COLORS[p.color].name}${SHAPE_WORD[p.shape ?? 'box']}`
    count[label] = (count[label] ?? 0) + 1
    const note = p.shape === 'slope' || p.shape === 'round' ? CUT_NOTE[p.shape] : undefined
    out.push({ ...p, name: `${label} ${count[label]}`, woodId: wood.id, woodName: wood.name, ...(note ? { note } : {}) })
  }
  return out
}

/** The design's parts replaced by the build's pieces; the blocks are kept so the build can be changed and made again. */
export function buildToProject(p: Project, build: BlockBuild): Project | { error: string } {
  if (!build.blocks.length) return { error: 'Put some blocks on the baseplate first.' }
  const pieces = namedPieces(p.woods, build)
  if ('error' in pieces) return pieces
  let next: Project = { ...p, boards: [], joints: [], groups: [], blocks: build }
  for (const n of pieces) {
    const min = { x: n.x * STUD, y: n.y * STUD, z: n.z * PLATE }
    if (n.shape === 'round') {
      // A disc: a round part, its face on a floor plane raised to where it sits.
      const r = (n.w * STUD) / 2
      const plane = { ...FLOOR, origin: { x: 0, y: 0, z: min.z } }
      const made = pullProfile(next, plane, { kind: 'circle', c: { x: min.x + r, y: min.y + r }, r }, n.h * PLATE, n.woodId, n.name)
      if ('error' in made) return made
      next = made.project
      continue
    }
    // A wedge is its blank in the design (the 2x4 piece it is ripped from); the cut note says how to cut it.
    const box = { min, max: { x: min.x + n.w * STUD, y: min.y + n.d * STUD, z: min.z + n.h * PLATE } }
    next = addBoard(next, { woodId: n.woodId, name: n.name, ...boardForBox(box) }).project
  }
  return next
}

/** The build steps: one per layer (the plate the pieces sit on), bottom first. */
export type Layer = { z: number; pieces: NamedPiece[] }
export function layers(pieces: NamedPiece[]): Layer[] {
  const byZ = new Map<number, NamedPiece[]>()
  for (const n of pieces) byZ.set(n.z, [...(byZ.get(n.z) ?? []), n])
  return [...byZ.entries()].sort((a, b) => a[0] - b[0]).map(([z, ps]) => ({ z, pieces: ps }))
}
