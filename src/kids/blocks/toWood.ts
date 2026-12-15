// Turns a block build into the design's parts (each piece one board, cut from real lumber) and into build steps, layer by layer.
import { boardForBox } from '../../modeling/core'
import { addBoard } from '../../model/ops'
import type { Project, Wood } from '../../model/types'
import { COLORS, PLATE, STUD, pieceSize, toPieces, type BlockBuild, type Piece } from './blocks'

/** The narrowest lumber of the piece's thickness that it can be cut from. */
export function woodFor(woods: Wood[], p: Piece): Wood | null {
  const { thickness, width } = pieceSize(p)
  const fits = woods.filter(w => w.kind === 'lumber' && Math.abs(w.thickness - thickness) < 1e-6 && w.width >= width - 1e-6)
  return fits.sort((a, b) => a.width - b.width)[0] ?? null
}

export type NamedPiece = Piece & { name: string; woodId: string; woodName: string }

/** Every piece, named by colour and number ("Red 2"), with the lumber it is cut from. */
export function namedPieces(woods: Wood[], build: BlockBuild): NamedPiece[] | { error: string } {
  const count: Record<string, number> = {}
  const out: NamedPiece[] = []
  for (const p of toPieces(build)) {
    const wood = woodFor(woods, p)
    if (!wood) return { error: `No lumber in the wood list is ${pieceSize(p).thickness}" thick and wide enough.` }
    const color = COLORS[p.color].name
    count[color] = (count[color] ?? 0) + 1
    out.push({ ...p, name: `${color} ${count[color]}`, woodId: wood.id, woodName: wood.name })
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
