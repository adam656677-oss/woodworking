// The kids' Block Builder: stacking blocks on a stud grid, and turning the stack into real pieces of lumber.
// Blocks sit on whole studs. One stud is 1-3/4", so a block two studs wide is exactly as wide as a 2x4.
// Heights count in plates: a plate is 3/4" (a 1x board) and a full block is two plates, 1-1/2" (a 2x on its flat).

export const STUD = 1.75
export const PLATE = 0.75
/** The baseplate, in studs each way. */
export const GRID = 16
/** How high a build may go, in plates (30"). */
export const MAX_PLATES = 40

export type BlockColor = 'red' | 'blue' | 'yellow' | 'green' | 'orange' | 'white' | 'black' | 'wood'
export const COLORS: Record<BlockColor, { name: string; hex: string }> = {
  wood: { name: 'Natural', hex: '#d9b27c' },
  red: { name: 'Red', hex: '#d63c35' },
  blue: { name: 'Blue', hex: '#2f6fd1' },
  yellow: { name: 'Yellow', hex: '#f2c230' },
  green: { name: 'Green', hex: '#3a9b4a' },
  orange: { name: 'Orange', hex: '#ef8a2c' },
  white: { name: 'White', hex: '#f4f1ea' },
  black: { name: 'Black', hex: '#33302c' }
}

/** One block on the grid: its corner stud (x, y), the plate it sits on (z), its size in studs (w along x, d along y) and plates (h). */
/** box: a plain block. slope: a wedge, high at the back and down to nothing at the front (a roof, a ramp). round: a disc (a wheel, a column). */
export type BlockShape = 'box' | 'slope' | 'round'
/**
 * One block on the grid: its corner stud (x, y), the plate it sits on (z), its size in studs (w along x, d along y) and
 * plates (h). A slope's `facing` is which way it rises: 0 toward the back (+y), 1 right (+x), 2 front (−y), 3 left (−x).
 */
export type Block = { id: string; x: number; y: number; z: number; w: number; d: number; h: 1 | 2; color: BlockColor; shape?: BlockShape; facing?: 0 | 1 | 2 | 3 }
export type BlockBuild = { blocks: Block[] }

/**
 * The blocks a kid can pick. Tall blocks are at most two studs across, so each one fits in a 2x4. A round block is a
 * 3-1/2" disc (a hole saw cuts it from a 2x4 or a 1x4); a slope is a wedge (a 2x4 ripped corner to corner makes two).
 */
export type BlockKind = { id: string; label: string; w: number; d: number; h: 1 | 2; shape?: BlockShape }
export const KINDS: BlockKind[] = [
  { id: 'b1x1', label: '1×1', w: 1, d: 1, h: 2 },
  { id: 'b1x2', label: '1×2', w: 2, d: 1, h: 2 },
  { id: 'b1x4', label: '1×4', w: 4, d: 1, h: 2 },
  { id: 'b2x2', label: '2×2', w: 2, d: 2, h: 2 },
  { id: 'b2x4', label: '2×4', w: 4, d: 2, h: 2 },
  { id: 'p2x2', label: '2×2 flat', w: 2, d: 2, h: 1 },
  { id: 'p2x4', label: '2×4 flat', w: 4, d: 2, h: 1 },
  { id: 'p2x6', label: '2×6 flat', w: 6, d: 2, h: 1 },
  { id: 'p4x4', label: '4×4 flat', w: 4, d: 4, h: 1 },
  { id: 's2x2', label: '2×2 slope', w: 2, d: 2, h: 2, shape: 'slope' },
  { id: 's4x2', label: '4×2 slope', w: 4, d: 2, h: 2, shape: 'slope' },
  { id: 'r2x2', label: 'Round', w: 2, d: 2, h: 2, shape: 'round' },
  { id: 'rp2x2', label: 'Round flat', w: 2, d: 2, h: 1, shape: 'round' }
]

const overlap = (a: Pick<Block, 'x' | 'y' | 'w' | 'd'>, b: Pick<Block, 'x' | 'y' | 'w' | 'd'>) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d

/** Where a block with this footprint lands: on the tallest block under it, or the baseplate. */
export function dropZ(build: BlockBuild, f: Pick<Block, 'x' | 'y' | 'w' | 'd'>): number {
  return build.blocks.filter(b => overlap(b, f)).reduce((z, b) => Math.max(z, b.z + b.h), 0)
}

/**
 * A block at this spot, or why it can't go there. `turn` is quarter turns (or true for one): a slope uses all four to
 * face any way; a plain block only cares whether it is turned or not.
 */
export function placeBlock(build: BlockBuild, kind: BlockKind, x: number, y: number, turn: boolean | number, color: BlockColor, id: string): { build: BlockBuild; block: Block } | { error: string } {
  const q = (((Number(turn) % 4) + 4) % 4) as 0 | 1 | 2 | 3
  const turned = q % 2 === 1
  const w = turned ? kind.d : kind.w, d = turned ? kind.w : kind.d
  if (x < 0 || y < 0 || x + w > GRID || y + d > GRID) return { error: 'That block would hang off the baseplate.' }
  const z = dropZ(build, { x, y, w, d })
  if (z + kind.h > MAX_PLATES) return { error: 'That is as tall as it goes!' }
  const block: Block = { id, x, y, z, w, d, h: kind.h, color, ...(kind.shape && kind.shape !== 'box' ? { shape: kind.shape } : {}), ...(kind.shape === 'slope' ? { facing: q } : {}) }
  return { build: { blocks: [...build.blocks, block] }, block }
}

/** Takes a block away; the blocks resting on it stay where they are (glue holds them). */
export function removeBlock(build: BlockBuild, id: string): BlockBuild {
  return { blocks: build.blocks.filter(b => b.id !== id) }
}

export function paintBlock(build: BlockBuild, id: string, color: BlockColor): BlockBuild {
  return { blocks: build.blocks.map(b => (b.id === id ? { ...b, color } : b)) }
}

// ------------------------------------------------------------------ Turning blocks into lumber

/** A piece of wood: one block, or a straight row of blocks glued end to end. */
export type Piece = { x: number; y: number; z: number; w: number; d: number; h: 1 | 2; color: BlockColor; blockIds: string[]; shape?: BlockShape; facing?: 0 | 1 | 2 | 3 }

/**
 * Whether two pieces lying end to end on the same layer become one longer board.
 * They already share the same cross-section (same height, and the same side where they touch); this decides the rest.
 *
 * Default (Adam, Dec 2026): same colour only (each board gets one paint), at most 48" long (easy for a kid to handle),
 * and rows one stud wide stay as separate short pieces (they are ripped from a 2x4, and short rips are safer to cut).
 */
export function canGlue(a: Piece, b: Piece): boolean {
  const longest = Math.max(a.w, a.d) + Math.max(b.w, b.d)
  const oneStudWide = Math.min(a.w, a.d) === 1
  return a.color === b.color && !oneStudWide && longest * STUD <= 48
}

const toPiece = (b: Block): Piece => ({ x: b.x, y: b.y, z: b.z, w: b.w, d: b.d, h: b.h, color: b.color, blockIds: [b.id], ...(b.shape ? { shape: b.shape } : {}), ...(b.facing !== undefined ? { facing: b.facing } : {}) })

/** a and b joined into one piece when they lie end to end along x or y with the same cross-section; otherwise null. */
function join(a: Piece, b: Piece): Piece | null {
  if (a.z !== b.z || a.h !== b.h || (a.shape ?? 'box') !== (b.shape ?? 'box') || a.facing !== b.facing) return null
  // A disc is always its own piece. Wedges join only along their length (a long roof), never up their slope.
  if (a.shape === 'round') return null
  const alongX = a.y === b.y && a.d === b.d
  if (a.shape === 'slope' && alongX !== (a.facing === 0 || a.facing === 2)) return null
  const [p, q] = a.x < b.x || (a.x === b.x && a.y < b.y) ? [a, b] : [b, a]
  let joined: Piece | null = null
  if (p.y === q.y && p.d === q.d && p.x + p.w === q.x && p.w >= p.d && q.w >= q.d) joined = { ...p, w: p.w + q.w }
  else if (p.x === q.x && p.w === q.w && p.y + p.d === q.y && p.d >= p.w && q.d >= q.w) joined = { ...p, d: p.d + q.d }
  if (!joined || !canGlue(a, b)) return null
  return { ...joined, blockIds: [...p.blockIds, ...q.blockIds] }
}

/** The build as pieces of wood: rows of blocks glued into longer boards where canGlue allows. */
export function toPieces(build: BlockBuild): Piece[] {
  let pieces = build.blocks.map(toPiece)
  for (let changed = true; changed; ) {
    changed = false
    outer: for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++) {
      const m = join(pieces[i], pieces[j])
      if (!m) continue
      pieces = [...pieces.slice(0, i), m, ...pieces.slice(i + 1, j), ...pieces.slice(j + 1)]
      changed = true
      break outer
    }
  }
  return pieces.sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x)
}

/** The piece's size in inches: thickness, the width across, and the length along its longer side. */
export function pieceSize(p: Piece): { thickness: number; width: number; length: number } {
  const a = p.w * STUD, b = p.d * STUD
  return { thickness: p.h * PLATE, width: Math.min(a, b), length: Math.max(a, b) }
}
