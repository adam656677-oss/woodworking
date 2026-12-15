// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyActions, checkChatAnswer, designForHelper, dropsTemplate, findParts, interpretOffline, overallSize, speciesIn, summary } from '../../src/smart/chat'
import { sendChat, undoChat } from '../../src/smart/chatRun'
import { smart } from '../../src/smart/smartStore'
import { alternate, buildRequest } from '../../electron/ai'
import { applyTemplate } from '../../src/templates'
import { emptyProject } from '../../src/model/woods'
import { studio } from '../../src/ui/store'
import type { Project } from '../../src/model/types'

const shelf = (params = {}) => applyTemplate(emptyProject('Test'), 'bookshelf', params)
const run = (p: Project, text: string) => {
  const t = interpretOffline(text, p)
  const r = applyActions(p, t.actions)
  if ('error' in r) throw new Error(r.error)
  return { turn: t, project: r.project }
}

describe('reading a sentence offline', () => {
  it('starts a piece from what it is and its sizes', () => {
    const { turn, project } = run(emptyProject('x'), 'Make a bookshelf 30 inches wide and 4 feet tall with 3 shelves')
    expect(turn.actions[0]).toMatchObject({ kind: 'template', id: 'bookshelf', params: { W: 30, H: 48, shelves: 3 } })
    expect(project.template?.params).toMatchObject({ W: 30, H: 48, shelves: 3 })
    expect(overallSize(project)).toMatchObject({ x: 30, z: 48 })
  })

  it('changes a live template: sizes, relative sizes, more and fewer shelves, a back on or off', () => {
    let p = shelf({ W: 30, H: 48, shelves: 3 })
    p = run(p, 'make it 36 wide').project; expect(p.template!.params.W).toBe(36)
    p = run(p, '6 inches taller').project; expect(p.template!.params.H).toBe(54)
    p = run(p, 'a foot shorter').project; expect(p.template!.params.H).toBe(42)
    p = run(p, 'add a shelf').project; expect(p.template!.params.shelves).toBe(4)
    p = run(p, 'two more shelves').project; expect(p.template!.params.shelves).toBe(6)
    p = run(p, 'one less shelf').project; expect(p.template!.params.shelves).toBe(5)
    p = run(p, 'no back').project; expect(p.template!.params.back).toBe(false)
    p = run(p, 'add a back panel').project; expect(p.template!.params.back).toBe(true)
    expect(p.boards.filter(b => /shelf/i.test(b.name))).toHaveLength(5)
  })

  it('"add two strips" is two more, not two in all', () => {
    const p = applyTemplate(emptyProject('x'), 'cuttingBoard', { n: 7 })
    expect(run(p, 'add two strips').project.template!.params.n).toBe(9)
  })

  it('finds parts by name, plural or singular', () => {
    const p = shelf({ shelves: 3 })
    expect(findParts(p, 'the shelves')).toHaveLength(3)
    expect(findParts(p, 'shelf')).toHaveLength(3)
    expect(findParts(p, 'the top')).toHaveLength(1)
    expect(findParts(p, 'sides')).toHaveLength(2)
    expect(findParts(p, 'everything')).toHaveLength(p.boards.length)
    expect(findParts(p, 'the drawer')).toHaveLength(0)
  })

  it('changes single parts: thickness, moving, removing, renaming (the template becomes plain parts, and says so)', () => {
    const start = shelf({ W: 30, H: 36, shelves: 2 })
    const thick = interpretOffline('make the top 1 inch thick', start)
    expect(dropsTemplate(start, thick.actions)).toBe(true)
    let p = run(start, 'make the top 1 inch thick').project
    expect(p.template).toBeUndefined()
    expect(findParts(p, 'top')[0].thickness).toBe(1)
    const z = findParts(p, 'top')[0].position.z
    p = run(p, 'move the top up 2 inches').project
    expect(findParts(p, 'top')[0].position.z).toBeCloseTo(z + 2)
    p = run(p, 'remove the shelves').project
    expect(findParts(p, 'shelf')).toHaveLength(0)
    p = run(p, 'rename the top to Cap').project
    expect(findParts(p, 'cap')).toHaveLength(1)
  })

  it('stretches plain parts to a new overall size: spanning parts grow, far parts move', () => {
    let p = run(shelf({ W: 30, H: 36, D: 10 }), 'remove the back').project
    p = run(p, 'make it 40 wide').project
    expect(overallSize(p)!.x).toBeCloseTo(40)
    p = run(p, '2 inches deeper').project
    expect(overallSize(p)!.y).toBeCloseTo(12)
    const tops = findParts(p, 'top')
    expect(tops[0].length === 40 - 2 * 0.71875 || tops[0].width > 30 || tops[0].length > 30).toBe(true)
  })

  it('switches species: a live template keeps its woods in its settings so they survive the next change', () => {
    let p = run(shelf(), 'make it walnut').project
    const w = p.woods.find(x => x.id === p.template!.params.wood)!
    expect(w.species).toBe('Black walnut')
    expect(w.kind).toBe('sheet')
    p = run(p, 'make it 40 wide').project
    expect(p.woods.find(x => x.id === p.template!.params.wood)!.species).toBe('Black walnut')
    // A second walnut request doesn't add the wood twice.
    p = run(p, 'make it walnut').project
    expect(p.woods.filter(x => x.species === 'Black walnut' && x.kind === 'sheet' && x.thickness === 0.71875)).toHaveLength(1)
  })

  it('knows species by their common names, longest first', () => {
    expect(speciesIn('make it red oak')?.name).toMatch(/red oak/i)
    expect(speciesIn('in cherry please')?.id).toBe('black-cherry')
    expect(speciesIn('make it 30 wide')).toBeUndefined()
  })

  it('answers questions and undo, and gives examples when it doesn\'t understand', () => {
    const p = shelf()
    expect(interpretOffline('what is it?', p).reply).toBe(summary(p))
    expect(interpretOffline('undo', p).undo).toBe(true)
    const r = interpretOffline('hello there', p)
    expect(r.actions).toEqual([])
    expect(r.reply).toMatch(/didn't catch/)
    expect(interpretOffline('hi', emptyProject('x')).reply).toMatch(/bookshelf/)
  })

  it('refuses to remove every part', () => {
    const p = run(shelf(), 'remove the back').project
    expect(applyActions(p, [{ kind: 'remove', part: '*' }])).toHaveProperty('error')
  })
})

describe('the online helper', () => {
  it('is told every part with its id, size, place and wood', () => {
    const p = shelf()
    const d = designForHelper(p)
    expect(d).toContain('Live template: bookshelf')
    for (const b of p.boards) expect(d).toContain(b.id)
  })

  it('has its changes checked: good ones kept, nonsense left out and said', () => {
    const p = shelf({ shelves: 3 })
    const top = findParts(p, 'top')[0]
    const r = checkChatAnswer({ reply: 'Sure.', actions: [
      { kind: 'params', patch: { W: 40, shelves: 'lots' } },
      { kind: 'resize', part: top.id, thickness: 1 },
      { kind: 'move', part: 'the drawer', dx: 1 },
      { kind: 'species', part: '*', species: 'unobtainium' },
      { kind: 'explode' }
    ] }, p)
    if ('error' in r) throw new Error(r.error)
    expect(r.actions).toEqual([{ kind: 'params', patch: { W: 40 } }, { kind: 'resize', part: top.id, thickness: 1 }])
    expect(r.reply).toMatch(/3 changes didn't fit/)
    expect(checkChatAnswer({ reply: 'x', actions: [{ kind: 'nope' }] }, p)).toHaveProperty('error')
    expect(checkChatAnswer({ reply: 'Glue and screws work well.' }, p)).toEqual({ reply: 'Glue and screws work well.', actions: [] })
  })

  it('sends chat turns starting with the user and alternating', () => {
    const m = alternate([{ role: 'assistant', text: 'hi' }, { role: 'user', text: 'a' }, { role: 'user', text: 'b' }, { role: 'assistant', text: 'c' }])
    expect(m.map(x => x.role)).toEqual(['user', 'assistant'])
    expect(m[0].content[0].text).toBe('a\n\nb')
    const req = buildRequest({ task: 'chat', text: 'make it taller', design: 'D', templates: 'T', species: 'S', history: [{ from: 'helper', text: 'hello' }] }, 'm')
    expect(req.system).toContain('"kind":"params"')
    expect(req.messages).toHaveLength(1)
  })
})

describe('the chat on the open design', () => {
  beforeEach(() => { studio.getState().newBlank(); smart.getState().set({ chat: [] }) })

  it('builds, changes and undoes the design in the studio, one undo step a message', async () => {
    await sendChat('a bookshelf 30 wide and 36 tall', null)
    expect(studio.getState().project.template?.params.W).toBe(30)
    await sendChat('make it 40 wide', null)
    expect(studio.getState().project.template?.params.W).toBe(40)
    expect(smart.getState().chat.at(-1)).toMatchObject({ from: 'helper', changed: true })
    undoChat()
    expect(studio.getState().project.template?.params.W).toBe(30)
    expect(smart.getState().chat.at(-1)?.text).toBe('Undone.')
  })

  it('asks the online helper only when the words aren\'t understood offline', async () => {
    await sendChat('a bookshelf', null)
    const ask = vi.fn()
      .mockResolvedValueOnce({ reply: 'Two of what?' })
      .mockResolvedValueOnce({ reply: 'Added a kick board.', actions: [{ kind: 'add', part: { name: 'Kick', width: 3, length: 28, thickness: 0.75, x: 1, y: 0, z: 0, lies: 'wall-x' } }] })
    await sendChat('make it 40 wide', ask)
    expect(ask).not.toHaveBeenCalled()
    await sendChat('add 2', ask)
    expect(studio.getState().project.template?.params.W).toBe(40)
    await sendChat('put a kick board across the bottom front', ask)
    expect(ask).toHaveBeenCalledTimes(2)
    const sent = (ask.mock.calls[1] as unknown[])[0] as { design: string; history: unknown[] }
    expect(sent.design).toContain('Live template: bookshelf')
    expect(sent.history.length).toBeGreaterThan(0)
    expect(findParts(studio.getState().project, 'kick')).toHaveLength(1)
    expect(smart.getState().chat.at(-1)).toMatchObject({ online: true, changed: true })
  })

  it('without a key, says what works offline', async () => {
    await sendChat('paint it like a rainbow', null)
    expect(smart.getState().chat.at(-1)?.text).toMatch(/API key/)
  })

  it('a helper error is shown in the chat, and the design is left alone', async () => {
    await sendChat('a box', null)
    const before = studio.getState().project
    await sendChat('give it fancy feet', async () => { throw new Error('The helper is busy') })
    expect(studio.getState().project).toBe(before)
    expect(smart.getState().chat.at(-1)?.text).toBe('The helper is busy')
  })
})
