// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { createWebApi } from '../../src/web/webApi'
import { memoryKv } from '../../src/web/kv'
import { newPlan } from '../../src/plans/types'

const fresh = (fetchFn?: typeof fetch) => { const kv = memoryKv(); return { kv, api: createWebApi({ kv, fetch: fetchFn }) } }

describe('web storage', () => {
  it('memoryKv keeps copies and lists keys by prefix', async () => {
    const kv = memoryKv()
    const v = { a: [1] }
    await kv.set('x:1', v); await kv.set('x:2', 2); await kv.set('y', 3)
    v.a.push(2)
    expect(await kv.get('x:1')).toEqual({ a: [1] })
    expect(await kv.keys('x:')).toEqual(['x:1', 'x:2'])
    await kv.del('x:1')
    expect(await kv.keys('x:')).toEqual(['x:2'])
  })
})

describe('web api', () => {
  it('keeps autosaves per project and for untitled work', async () => {
    const { api } = fresh()
    await api.writeAutosave(null, 'untitled text')
    await api.writeAutosave('browser:Desk', 'desk text')
    expect(await api.readUntitledAutosave()).toBe('untitled text')
    await api.deleteAutosave(null)
    expect(await api.readUntitledAutosave()).toBeNull()
  })

  it('checks the API key and reports smart status', async () => {
    const { api } = fresh()
    expect((await api.smartStatus()).hasKey).toBe(false)
    await expect(api.smartSetKey('not-a-key')).rejects.toThrow(/sk-ant-/)
    await api.smartSetKey('sk-ant-abcdefghijklmnop')
    expect((await api.smartStatus()).hasKey).toBe(true)
    await api.smartSetKey(null)
    expect((await api.smartStatus()).hasKey).toBe(false)
  })

  it('asks the helper straight from the browser, with the browser header', async () => {
    const calls: { url: string; init: RequestInit }[] = []
    const fake = vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init })
      return new Response(JSON.stringify({ content: [{ type: 'text', text: '{"ok":true}' }] }), { status: 200 })
    }) as unknown as typeof fetch
    const { api } = fresh(fake)
    await expect(api.smartAsk({ task: 'describe', text: 'a box', templates: '' })).rejects.toThrow(/API key/)
    await api.smartSetKey('sk-ant-abcdefghijklmnop')
    expect(await api.smartAsk({ task: 'describe', text: 'a box', templates: '' })).toEqual({ ok: true })
    const h = calls[0].init.headers as Record<string, string>
    expect(calls[0].url).toBe('https://api.anthropic.com/v1/messages')
    expect(h['anthropic-dangerous-direct-browser-access']).toBe('true')
    expect(h['x-api-key']).toBe('sk-ant-abcdefghijklmnop')
  })

  it('turns a bad key answer into plain words', async () => {
    const fake = (async () => new Response('{}', { status: 401 })) as unknown as typeof fetch
    const { api } = fresh(fake)
    await api.smartSetKey('sk-ant-abcdefghijklmnop')
    await expect(api.smartAsk({ task: 'describe', text: 'a box', templates: '' })).rejects.toThrow()
  })

  it('keeps the kids PIN as a hash and guards profiles with it', async () => {
    const { api, kv } = fresh()
    expect(await api.kidsPinIsSet()).toBe(false)
    await expect(api.kidsSetPin('12')).rejects.toThrow(/4 digits/)
    await api.kidsSetPin('1234')
    expect(await kv.get('kids:pin')).not.toBe('1234')
    expect(await api.kidsCheckPin('1234')).toBe(true)
    expect(await api.kidsCheckPin('9999')).toBe(false)
    expect(await api.kidsAddProfile('Sam', '9999')).toBeNull()
    const id = await api.kidsAddProfile('Sam', '1234')
    expect(id).toBeTruthy()
    expect((await api.kidsProfiles()).profiles.map(p => p.name)).toEqual(['Me', 'Sam'])
    expect(await api.kidsRemoveProfile(id!, '0000')).toBe(false)
    expect(await api.kidsRemoveProfile(id!, '1234')).toBe(true)
    expect((await api.kidsProfiles()).profiles).toHaveLength(1)
  })

  it('creates, lists, renames and discards plans', async () => {
    const { api } = fresh()
    const a = await api.plansCreate(newPlan('Bird house', 'p1'))
    const b = await api.plansCreate(newPlan('Bird house', 'p2'))
    expect(a).toBe('Bird house')
    expect(b).toBe('Bird house (2)')
    expect((await api.plansList()).map(x => x.folder)).toEqual(['Bird house', 'Bird house (2)'])
    await api.plansAttachDesign(a, '{"design":1}')
    const moved = await api.plansRename(a, 'Wren house')
    expect(moved).toBe('Wren house')
    expect(await api.plansReadDesign(moved)).toBe('{"design":1}')
    expect((await api.plansLoad(moved)).plan.design).toBe('design.aaw')
    await api.plansDiscard(b)
    expect((await api.plansList()).map(x => x.folder)).toEqual(['Wren house'])
    await expect(api.plansSave(moved, { name: 'broken' } as never)).rejects.toThrow(/incomplete/)
  })

  it('refuses plan folders that try to leave My Plans', async () => {
    const { api } = fresh()
    await expect(api.plansLoad('../x')).rejects.toThrow()
  })
})

describe('inside the phone apps', () => {
  it('saves a file through the share sheet instead of a browser download, and refuses to print', async () => {
    const written: { path: string; data: string }[] = []
    const shared: string[][] = []
    vi.doMock('@capacitor/filesystem', () => ({ Directory: { Cache: 'CACHE' }, Filesystem: { writeFile: async (o: { path: string; data: string }) => { written.push(o); return { uri: `file:///cache/${o.path}` } } } }))
    vi.doMock('@capacitor/share', () => ({ Share: { share: async (o: { files: string[] }) => { shared.push(o.files) } } }))
    ;(globalThis as { Capacitor?: unknown }).Capacitor = { isNativePlatform: () => true }
    try {
      const { download, createWebApi: make } = await import('../../src/web/webApi')
      download('Desk.aaw', 'hello')
      await vi.waitFor(() => expect(shared).toEqual([['file:///cache/Desk.aaw']]))
      expect(atob(written[0].data)).toBe('hello')
      await expect(make({ kv: memoryKv() }).printPdf()).rejects.toThrow(/phone app/)
    } finally {
      delete (globalThis as { Capacitor?: unknown }).Capacitor
      vi.doUnmock('@capacitor/filesystem'); vi.doUnmock('@capacitor/share')
    }
  })
})
