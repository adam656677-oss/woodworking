// Ready-made builds a kid can start from and change. Each one is the blocks in the order they are put down,
// so every block drops onto what is already there, just as if the kid had clicked them.
import { KINDS, placeBlock, type BlockBuild, type BlockColor } from './blocks'

type Put = [kind: string, x: number, y: number, turn: boolean | number, color: BlockColor]

const repeat = (times: number, puts: Put[]): Put[] => Array.from({ length: times }, () => puts).flat()

export const STARTERS: { id: string; name: string; puts: Put[] }[] = [
  {
    id: 'stool', name: 'Stool',
    puts: [
      ...repeat(6, [['b2x2', 0, 0, false, 'wood'], ['b2x2', 4, 0, false, 'wood'], ['b2x2', 0, 4, false, 'wood'], ['b2x2', 4, 4, false, 'wood']]),
      ['p2x6', 0, 0, false, 'red'], ['p2x6', 0, 2, false, 'red'], ['p2x6', 0, 4, false, 'red']
    ]
  },
  {
    id: 'car', name: 'Car',
    puts: [
      ['b1x1', 0, 0, false, 'black'], ['b1x1', 5, 0, false, 'black'], ['b1x1', 0, 3, false, 'black'], ['b1x1', 5, 3, false, 'black'],
      ['p2x6', 0, 0, false, 'blue'], ['p2x6', 0, 2, false, 'blue'],
      ['b2x4', 1, 0, false, 'red'], ['b2x4', 1, 2, false, 'red'],
      ['b2x2', 2, 1, false, 'yellow']
    ]
  },
  {
    id: 'house', name: 'House',
    puts: [
      ...repeat(3, [['b1x4', 0, 0, false, 'white'], ['b1x2', 4, 0, false, 'white'], ['b1x4', 0, 5, false, 'white'], ['b1x2', 4, 5, false, 'white'],
        ['b1x4', 0, 1, true, 'yellow'], ['b1x4', 5, 1, true, 'yellow']]),
      ['p2x6', 0, 0, false, 'red'], ['p2x6', 0, 2, false, 'red'], ['p2x6', 0, 4, false, 'red']
    ]
  },
  {
    id: 'cottage', name: 'Cottage',
    puts: [
      ...repeat(2, [['b2x4', 0, 0, false, 'white'], ['b2x4', 4, 0, false, 'white'], ['b2x4', 0, 2, false, 'white'], ['b2x4', 4, 2, false, 'white']]),
      // The roof: a row of slopes rising to the back, and a row rising to the front, meeting at the ridge.
      ['s4x2', 0, 0, 0, 'red'], ['s4x2', 4, 0, 0, 'red'], ['s4x2', 0, 2, 2, 'red'], ['s4x2', 4, 2, 2, 'red']
    ]
  },
  {
    id: 'table', name: 'Table',
    puts: [
      ...repeat(4, [['b1x1', 0, 0, false, 'wood'], ['b1x1', 7, 0, false, 'wood'], ['b1x1', 0, 3, false, 'wood'], ['b1x1', 7, 3, false, 'wood']]),
      ['p2x4', 0, 0, false, 'blue'], ['p2x4', 4, 0, false, 'blue'], ['p2x4', 0, 2, false, 'blue'], ['p2x4', 4, 2, false, 'blue']
    ]
  },
  {
    id: 'tower', name: 'Tower',
    puts: [
      ['p4x4', 0, 0, false, 'green'],
      ...repeat(4, [['r2x2', 1, 1, false, 'yellow'] as Put, ['rp2x2', 1, 1, false, 'orange'] as Put]),
      ['s2x2', 1, 1, 0, 'red']
    ]
  },
  {
    id: 'step', name: 'Step',
    puts: [
      ...repeat(2, [['b2x4', 0, 0, false, 'wood'], ['b2x4', 0, 2, false, 'wood']]),
      ...repeat(2, [['b2x4', 0, 2, false, 'wood']]),
      ['p2x4', 0, 0, false, 'green'], ['p2x4', 0, 2, false, 'green']
    ]
  }
]

/** A starter as a build, with fresh ids. */
export function starterBuild(id: string, makeId: () => string): BlockBuild {
  const s = STARTERS.find(x => x.id === id)
  let build: BlockBuild = { blocks: [] }
  if (!s) return build
  for (const [kindId, x, y, turn, color] of s.puts) {
    const kind = KINDS.find(k => k.id === kindId)!
    const r = placeBlock(build, kind, x, y, turn, color, makeId())
    if ('error' in r) throw new Error(`Starter ${id}: ${r.error}`)
    build = r.build
  }
  return build
}
