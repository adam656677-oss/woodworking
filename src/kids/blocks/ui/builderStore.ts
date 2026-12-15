// The Block Builder's picks (which block, which way round, which colour, which tool) and the changes it makes to the design.
// The blocks themselves live in the design (project.blocks), so they save with it and Undo covers them.
import { create } from 'zustand'
import { newId } from '../../../model/ids'
import { studio } from '../../../ui/store'
import { KINDS, paintBlock, placeBlock, removeBlock, type BlockBuild, type BlockColor, type BlockKind } from '../blocks'
import { starterBuild } from '../starters'
import { buildToProject } from '../toWood'

export type BuilderTool = 'build' | 'paint' | 'erase'

type BuilderState = {
  kind: BlockKind
  turned: boolean
  color: BlockColor
  tool: BuilderTool
  /** The stud under the pointer, where a new block would go. */
  hover: { x: number; y: number } | null
  message: { text: string; error?: boolean } | null
  /** Showing the build steps instead of the baseplate. */
  steps: boolean
  pick(kind: BlockKind): void
  turn(): void
  setColor(c: BlockColor): void
  setTool(t: BuilderTool): void
  setHover(h: { x: number; y: number } | null): void
  /** Puts the picked block with its corner at this stud. */
  put(x: number, y: number): void
  /** A click on a block: paint it or erase it (with Build, a new block goes on top of it). */
  touch(id: string): void
  clear(): void
  starter(id: string): void
  makeWood(): boolean
  showSteps(on: boolean): void
}

const blocksOf = (): BlockBuild => studio.getState().project.blocks ?? { blocks: [] }
const setBlocks = (b: BlockBuild) => studio.getState().apply(p => ({ ...p, blocks: b }))

export const builder = create<BuilderState>()((set, get) => ({
  kind: KINDS.find(k => k.id === 'b2x4')!,
  turned: false,
  color: 'red',
  tool: 'build',
  hover: null,
  message: null,
  steps: false,
  pick: kind => set({ kind, tool: 'build', message: null }),
  turn: () => set(s => ({ turned: !s.turned })),
  setColor: color => set(s => ({ color, tool: s.tool === 'erase' ? 'build' : s.tool })),
  setTool: tool => set({ tool, message: null }),
  setHover: hover => { const h = get().hover; if (h?.x !== hover?.x || h?.y !== hover?.y) set({ hover }) },
  put(x, y) {
    const s = get()
    const r = placeBlock(blocksOf(), s.kind, x, y, s.turned, s.color, newId('k'))
    if ('error' in r) { set({ message: { text: r.error, error: true } }); return }
    setBlocks(r.build)
    set({ message: null })
  },
  touch(id) {
    const s = get()
    if (s.tool === 'erase') setBlocks(removeBlock(blocksOf(), id))
    else if (s.tool === 'paint') setBlocks(paintBlock(blocksOf(), id, s.color))
  },
  clear() {
    setBlocks({ blocks: [] })
    set({ message: { text: 'All clear. (Undo brings them back.)' } })
  },
  starter(id) {
    setBlocks(starterBuild(id, () => newId('k')))
    set({ message: { text: 'Change it however you like!' }, steps: false })
  },
  makeWood() {
    let error: string | null = null
    studio.getState().apply(p => { const r = buildToProject(p, blocksOf()); if ('error' in r) { error = r.error; return p } return r })
    if (error) { set({ message: { text: error, error: true } }); return false }
    set({ message: null, steps: false })
    return true
  },
  showSteps: steps => set({ steps })
}))
