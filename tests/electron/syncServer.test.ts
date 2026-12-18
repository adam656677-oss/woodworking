import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createShareServer } from '../../electron/syncServer'
import { lanRemote, pairWithComputer, type Fetch } from '../../src/sync/lan'
import { runSync, textHash, type SyncLocal } from '../../src/sync/core'

const f: Fetch = (url, init) => fetch(url, init)
let dir: string
let share: ReturnType<typeof createShareServer>
let address: string
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'aa-sync-'))
  share = createShareServer({ folder: () => join(dir, 'projects'), devicesFile: join(dir, 'devices.json'), computerName: 'Workshop PC' })
  const s = await share.start(0)
  address = `http://127.0.0.1:${s.port}`
})
afterEach(async () => { await share.stop() })

test('a device joins with the code, gets its own key, and the code changes after', async () => {
  const code = share.status().code!
  expect(code).toMatch(/^\d{6}$/)
  const { token, name } = await pairWithComputer(f, address, code, 'iPad')
  expect(name).toBe('Workshop PC')
  expect(token.length).toBeGreaterThan(20)
  expect(share.status().code).not.toBe(code)
  expect(share.status().devices.map(d => d.name)).toEqual(['iPad'])
  // The key is kept only as a fingerprint.
  expect(await readFile(join(dir, 'devices.json'), 'utf8')).not.toContain(token)
})

test('wrong codes are refused, and after five the code changes', async () => {
  const code = share.status().code!
  const wrong = code === '000000' ? '111111' : '000000'
  for (let i = 0; i < 5; i++) await expect(pairWithComputer(f, address, wrong, 'Phone')).rejects.toThrow(/didn't match/)
  expect(share.status().code).not.toBe(code)
  await expect(pairWithComputer(f, address, code, 'Phone')).rejects.toThrow()
})

test('without a key nothing is shared; a forgotten device is shut out', async () => {
  const bad = lanRemote(f, address, 'not-a-key')
  await expect(bad.list()).rejects.toThrow(/no longer knows this device/)
  const { token } = await pairWithComputer(f, address, share.status().code!, 'Phone')
  const r = lanRemote(f, address, token)
  expect(await r.list()).toEqual([])
  await share.forget(share.status().devices[0].id)
  await expect(r.list()).rejects.toThrow(/no longer knows/)
})

test('projects in the folder are listed, read and written; a change made meanwhile is not overwritten', async () => {
  const { token } = await pairWithComputer(f, address, share.status().code!, 'iPad')
  const r = lanRemote(f, address, token)
  await r.put('Hall shelf', 'v1', null)
  expect(await readFile(join(dir, 'projects', 'Hall shelf.aaw'), 'utf8')).toBe('v1')
  expect((await r.list()).map(x => [x.name, x.hash])).toEqual([['Hall shelf', textHash('v1')]])
  expect(await r.get('Hall shelf')).toBe('v1')
  expect(await r.put('Hall shelf', 'v2', textHash('v1'))).toBe(true)
  // Edited on the computer meanwhile: the device's write from v1 is refused.
  await writeFile(join(dir, 'projects', 'Hall shelf.aaw'), 'computer edit')
  expect(await r.put('Hall shelf', 'v3', textHash('v2'))).toBe(false)
  // A new project can't silently replace one of the same name.
  expect(await r.put('Hall shelf', 'other', null)).toBe(false)
  // Names that would escape the folder are refused.
  await expect(r.get('../devices')).rejects.toThrow()
  expect((await readdir(join(dir, 'projects'))).filter(n => n.endsWith('.aaw'))).toEqual(['Hall shelf.aaw'])
})

test('a full sync from a device against the computer', async () => {
  await share.stop()
  const { mkdir } = await import('node:fs/promises')
  await mkdir(join(dir, 'projects'), { recursive: true })
  await writeFile(join(dir, 'projects', 'Bench.aaw'), 'bench')
  address = `http://127.0.0.1:${(await share.start(0)).port}`
  const { token } = await pairWithComputer(f, address, share.status().code!, 'iPad')
  const files: Record<string, string> = { Stool: 'stool' }, bases: Record<string, string> = {}
  const local: SyncLocal = {
    async list() { return Object.entries(files).map(([name, t]) => ({ name, hash: textHash(t) })) },
    async get(n) { return files[n] ?? null }, async set(n, t) { files[n] = t },
    async base(n) { return bases[n] ?? null }, async setBase(n, h) { bases[n] = h }
  }
  const res = await runSync(local, lanRemote(f, address, token), 'iPad')
  expect(res).toEqual({ pulled: ['Bench'], pushed: ['Stool'], copies: [], failed: [] })
  expect(await readFile(join(dir, 'projects', 'Stool.aaw'), 'utf8')).toBe('stool')
  expect(files.Bench).toBe('bench')
})
