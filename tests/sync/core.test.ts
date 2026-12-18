import { copyName, planSync, runSync, textHash, type RemoteItem, type SyncLocal, type SyncRemote } from '../../src/sync/core'

/** A shared copy kept in memory. */
function memRemote(files: Record<string, string> = {}) {
  const f = { ...files }
  const remote: SyncRemote = {
    async hello() { return { name: 'Computer' } },
    async list() { return Object.entries(f).map(([name, t]): RemoteItem => ({ name, hash: textHash(t), modified: 0, size: t.length })) },
    async get(name) { return f[name] },
    async put(name, text, base) {
      if (f[name] !== undefined && textHash(f[name]) !== textHash(text) && textHash(f[name]) !== base) return false
      f[name] = text
      return true
    }
  }
  return { remote, files: f }
}
function memLocal(files: Record<string, string> = {}, bases: Record<string, string> = {}) {
  const f = { ...files }, b = { ...bases }
  const local: SyncLocal = {
    async list() { return Object.entries(f).map(([name, t]) => ({ name, hash: textHash(t) })) },
    async get(name) { return f[name] ?? null },
    async set(name, text) { f[name] = text },
    async base(name) { return b[name] ?? null },
    async setBase(name, h) { b[name] = h }
  }
  return { local, files: f, bases: b }
}

test('the fingerprint is stable and tells versions apart', () => {
  expect(textHash('abc')).toBe(textHash('abc'))
  expect(textHash('abc')).not.toBe(textHash('abd'))
})

test('planning: new on either side moves across; a change on one side follows it; a change on both keeps both', () => {
  const h = textHash
  const steps = planSync(
    [{ name: 'Mine only', hash: h('m'), base: null }, { name: 'Same', hash: h('s'), base: h('s') }, { name: 'I changed', hash: h('i2'), base: h('i1') },
      { name: 'They changed', hash: h('t1'), base: h('t1') }, { name: 'Both', hash: h('b2'), base: h('b1') }],
    [{ name: 'Theirs only', hash: h('x'), modified: 0, size: 1 }, { name: 'Same', hash: h('s'), modified: 0, size: 1 }, { name: 'I changed', hash: h('i1'), modified: 0, size: 1 },
      { name: 'They changed', hash: h('t2'), modified: 0, size: 1 }, { name: 'Both', hash: h('b3'), modified: 0, size: 1 }]
  )
  expect(steps).toEqual([
    { kind: 'both', name: 'Both' }, { kind: 'push', name: 'I changed' }, { kind: 'push', name: 'Mine only' },
    { kind: 'pull', name: 'Theirs only' }, { kind: 'pull', name: 'They changed' }
  ])
})

test('a copy gets a name not yet taken', () => {
  expect(copyName('Shelf', 'iPad', new Set())).toBe('Shelf (iPad copy)')
  expect(copyName('Shelf', 'iPad', new Set(['shelf (ipad copy)']))).toBe('Shelf (iPad copy 2)')
})

test('a sync round: both sides end up with every project, and nothing is lost when both changed one', async () => {
  const R = memRemote({ Bench: 'bench v1', Shelf: 'shelf computer edit' })
  const L = memLocal({ Shelf: 'shelf ipad edit', Stool: 'stool' }, { Shelf: textHash('shelf v1') })
  const r = await runSync(L.local, R.remote, 'iPad')
  expect(r.failed).toEqual([])
  expect(r.pulled.sort()).toEqual(['Bench', 'Shelf'])
  expect(r.pushed).toEqual(['Stool'])
  expect(r.copies).toEqual(['Shelf (iPad copy)'])
  expect(R.files).toEqual({ Bench: 'bench v1', Shelf: 'shelf computer edit', Stool: 'stool', 'Shelf (iPad copy)': 'shelf ipad edit' })
  expect(L.files).toEqual(R.files)
  // Again: nothing to do.
  const again = await runSync(L.local, R.remote, 'iPad')
  expect(again).toEqual({ pulled: [], pushed: [], copies: [], failed: [] })
  // An edit here goes up; an edit there comes down.
  L.files.Bench = 'bench v2'
  R.files.Stool = 'stool v2'
  const third = await runSync(L.local, R.remote, 'iPad')
  expect(third.pushed).toEqual(['Bench'])
  expect(third.pulled).toEqual(['Stool'])
  expect(R.files.Bench).toBe('bench v2')
  expect(L.files.Stool).toBe('stool v2')
})

test('a project with the same name on both sides the first time is kept twice, not overwritten', async () => {
  const R = memRemote({ Box: 'computer box' })
  const L = memLocal({ Box: 'phone box' })
  const r = await runSync(L.local, R.remote, 'Phone')
  expect(r.copies).toEqual(['Box (Phone copy)'])
  expect(R.files).toEqual({ Box: 'computer box', 'Box (Phone copy)': 'phone box' })
})

test('the connection dropping is reported for that project, and the rest still sync', async () => {
  const R = memRemote({ A: 'a', B: 'b' })
  const get = R.remote.get
  R.remote.get = async n => { if (n === 'A') throw new Error('Connection lost'); return get(n) }
  const L = memLocal()
  const r = await runSync(L.local, R.remote, 'iPad')
  expect(r.failed).toEqual([{ name: 'A', why: 'Connection lost' }])
  expect(r.pulled).toEqual(['B'])
})

test('a project open in the editor is not replaced; once changed there it is kept as a copy on the next sync', async () => {
  const R = memRemote({ Desk: 'desk v1' })
  const L = memLocal({ Desk: 'desk v1' }, { Desk: textHash('desk v1') })
  R.files.Desk = 'desk computer edit'
  L.local.busy = n => n === 'Desk'
  expect((await runSync(L.local, R.remote, 'iPad')).pulled).toEqual([])
  expect(L.files.Desk).toBe('desk v1')
  L.files.Desk = 'desk ipad edit'
  L.local.busy = undefined
  const r = await runSync(L.local, R.remote, 'iPad')
  expect(r.copies).toEqual(['Desk (iPad copy)'])
  expect(R.files['Desk (iPad copy)']).toBe('desk ipad edit')
  expect(L.files.Desk).toBe('desk computer edit')
})
