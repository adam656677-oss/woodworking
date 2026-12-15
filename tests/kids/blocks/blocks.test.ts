import { describe, expect, it } from 'vitest'
import { GRID, KINDS, dropZ, paintBlock, pieceSize, placeBlock, removeBlock, toPieces, type BlockBuild } from '../../../src/kids/blocks/blocks'
import { STARTERS, starterBuild } from '../../../src/kids/blocks/starters'
import { buildToProject, layers, namedPieces, woodFor } from '../../../src/kids/blocks/toWood'
import { emptyProject } from '../../../src/model/woods'
import { serialize, deserialize } from '../../../src/model/fileFormat'
import { worldBox } from '../../../src/model/geometry'

const kind = (id: string) => KINDS.find(k => k.id === id)!
let n = 0
const id = () => `k${++n}`
function put(build: BlockBuild, k: string, x: number, y: number, turned = false, color: 'red' | 'blue' | 'wood' = 'red'): BlockBuild {
  const r = placeBlock(build, kind(k), x, y, turned, color, id())
  if ('error' in r) throw new Error(r.error)
  return r.build
}
const empty: BlockBuild = { blocks: [] }

describe('stacking', () => {
  it('drops a block onto the tallest block under any part of it', () => {
    let b = put(empty, 'p2x2', 0, 0)          // a flat plate, 1 plate high
    b = put(b, 'b2x2', 2, 0)                  // a full block beside it, 2 plates high
    b = put(b, 'b2x4', 0, 0)                  // spans both: lands on the taller one
    expect(b.blocks.at(-1)!.z).toBe(2)
    expect(dropZ(b, { x: 0, y: 0, w: 1, d: 1 })).toBe(4)
  })
  it('turns a block a quarter turn', () => {
    const b = put(empty, 'b1x4', 3, 0, true)
    expect(b.blocks[0]).toMatchObject({ w: 1, d: 4 })
  })
  it('keeps blocks on the baseplate', () => {
    expect(placeBlock(empty, kind('b2x4'), GRID - 3, 0, false, 'red', 'x')).toHaveProperty('error')
    expect(placeBlock(empty, kind('b2x4'), -1, 0, false, 'red', 'x')).toHaveProperty('error')
  })
  it('erases and paints one block', () => {
    let b = put(put(empty, 'b1x1', 0, 0), 'b1x1', 5, 5)
    const [a, c] = b.blocks
    b = paintBlock(b, a.id, 'blue')
    expect(b.blocks[0].color).toBe('blue')
    b = removeBlock(b, c.id)
    expect(b.blocks.map(x => x.id)).toEqual([a.id])
  })
})

describe('blocks into boards', () => {
  it('glues a straight row of same-colour blocks into one board', () => {
    const b = put(put(put(empty, 'b2x4', 0, 0), 'b2x2', 4, 0), 'b2x4', 6, 0) // 10 studs along x, 2 across
    const ps = toPieces(b)
    expect(ps).toHaveLength(1)
    expect(pieceSize(ps[0])).toEqual({ thickness: 1.5, width: 3.5, length: 17.5 })
  })
  it('keeps rows one stud wide as separate short pieces, and stops a board at 48"', () => {
    expect(toPieces(put(put(empty, 'b1x4', 0, 0), 'b1x4', 4, 0))).toHaveLength(2)
    let long: BlockBuild = empty
    for (let x = 0; x < 16; x += 4) long = put(long, 'b2x4', x, 0) // 28 studs would be 49"; 16 studs is 28"
    expect(toPieces(long)).toHaveLength(1)
  })
  it('does not glue blocks side by side, across a row', () => {
    const b = put(put(empty, 'b1x4', 0, 0), 'b1x4', 0, 1) // two 1-wide rows next to each other
    expect(toPieces(b)).toHaveLength(2)
  })
  it('does not glue different heights or different layers', () => {
    let b = put(put(empty, 'b2x2', 0, 0), 'p2x2', 2, 0)
    expect(toPieces(b)).toHaveLength(2)
    b = put(put(empty, 'b2x2', 0, 0), 'b2x2', 0, 0)
    expect(toPieces(b)).toHaveLength(2)
  })
  it('cuts each piece from the narrowest lumber that fits', () => {
    const woods = emptyProject('T').woods
    const [brick] = toPieces(put(empty, 'b2x4', 0, 0))
    expect(woodFor(woods, brick)!.id).toBe('2x4')
    const [narrow] = toPieces(put(empty, 'b1x4', 0, 0))
    expect(woodFor(woods, narrow)!.id).toBe('2x4') // 1-3/4" wide: ripped from a 2x4
    const [plate] = toPieces(put(empty, 'p4x4', 0, 0))
    expect(woodFor(woods, plate)!.id).toBe('1x8') // 7" wide, 3/4" thick
  })
  it('names pieces by colour and makes the design from them, keeping the blocks', () => {
    const b = put(put(empty, 'b2x4', 0, 0, false, 'red'), 'p2x4', 0, 0, false, 'blue')
    const p = buildToProject(emptyProject('T'), b)
    if ('error' in p) throw new Error(p.error)
    expect(p.boards.map(x => x.name)).toEqual(['Red 1', 'Blue 1'])
    const box = worldBox(p.boards[1])
    expect([box.min.z, box.max.z, box.max.x - box.min.x]).toEqual([1.5, 2.25, 7])
    expect(p.blocks).toBe(b)
    expect(buildToProject(emptyProject('T'), empty)).toHaveProperty('error')
  })
  it('lists the build steps layer by layer, bottom first', () => {
    const b = put(put(put(empty, 'b2x2', 0, 0), 'b2x2', 4, 0, false, 'blue'), 'p2x6', 0, 0)
    const named = namedPieces(emptyProject('T').woods, b)
    if ('error' in named) throw new Error(named.error)
    expect(layers(named).map(l => [l.z, l.pieces.length])).toEqual([[0, 2], [2, 1]])
  })
  it('saves and opens the blocks with the design', () => {
    const b = put(empty, 'b2x4', 1, 2, true, 'blue')
    const p = buildToProject(emptyProject('T'), b)
    if ('error' in p) throw new Error(p.error)
    expect(deserialize(serialize(p)).blocks).toEqual(b)
  })
})

describe('slopes and round blocks', () => {
  it('a slope faces the way it was turned, and joins only along its length', () => {
    const along = put(put(empty, 's4x2', 0, 0), 's4x2', 4, 0) // both rise to the back, end to end along x
    expect(along.blocks.map(b => b.facing)).toEqual([0, 0])
    expect(toPieces(along)).toHaveLength(1)
    let up: BlockBuild = empty
    for (const [y, t] of [[0, 0], [2, 0]] as const) { const r = placeBlock(up, kind('s4x2'), 0, y, t, 'red', id()); if ('error' in r) throw new Error(r.error); up = r.build }
    expect(toPieces(up)).toHaveLength(2) // one behind the other: never glued up the slope
    const r = placeBlock(empty, kind('s2x2'), 0, 0, 3, 'red', id())
    expect('block' in r && r.block.facing).toBe(3)
  })
  it('round blocks stay single and become discs cut with a hole saw, at their height', () => {
    const b = put(put(put(empty, 'b2x2', 0, 0), 'r2x2', 0, 0), 'rp2x2', 2, 0)
    const pieces = namedPieces(emptyProject('T').woods, b)
    if ('error' in pieces) throw new Error(pieces.error)
    expect(pieces.map(x => [x.name, x.woodName, x.note ?? ''])).toEqual([
      ['Red 1', '2x4', ''], ['Red round 1', '1x4', 'cut with a 3-1/2" hole saw'], ['Red round 2', '2x4', 'cut with a 3-1/2" hole saw']
    ])
    const p = buildToProject(emptyProject('T'), b)
    if ('error' in p) throw new Error(p.error)
    const disc = p.boards.find(x => x.name === 'Red round 2')!
    expect(disc.outline).toBeDefined()
    const w = worldBox(disc)
    expect([w.min.z, w.max.z, w.max.x - w.min.x]).toEqual([1.5, 3, 3.5])
  })
  it('a slope is cut from a 2x4 ripped corner to corner, and saves with its facing', () => {
    const b = put(empty, 's2x2', 3, 3)
    const pieces = namedPieces(emptyProject('T').woods, b)
    if ('error' in pieces) throw new Error(pieces.error)
    expect(pieces[0]).toMatchObject({ name: 'Red slope 1', woodName: '2x4', note: expect.stringContaining('corner to corner') })
    const p = buildToProject(emptyProject('T'), b)
    if ('error' in p) throw new Error(p.error)
    expect(deserialize(serialize(p)).blocks).toEqual(b)
  })
})

describe('starter builds', () => {
  it.each(STARTERS.map(s => s.id))('%s builds on the baseplate and becomes wood', sid => {
    const b = starterBuild(sid, id)
    expect(b.blocks.length).toBeGreaterThan(3)
    const p = buildToProject(emptyProject('T'), b)
    if ('error' in p) throw new Error(p.error)
    expect(p.boards.length).toBeGreaterThan(0)
  })
})
