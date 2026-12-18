// @vitest-environment node
import { mkdtemp, readFile, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createShareServer } from '../../electron/syncServer'
import { createWebApi } from '../../src/web/webApi'
import { deviceName } from '../../src/web/deviceSync'
import { memoryKv } from '../../src/web/kv'
import type { Fetch } from '../../src/sync/lan'

const f: Fetch = (url, init) => fetch(url, init)
let dir: string
let share: ReturnType<typeof createShareServer>
let address: string
const projects = () => join(dir, 'projects')
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'aa-dev-'))
  share = createShareServer({ folder: projects, devicesFile: join(dir, 'devices.json'), computerName: 'Workshop PC' })
  address = `127.0.0.1:${(await share.start(0)).port}`
  await mkdir(projects(), { recursive: true })
})
afterEach(async () => { await share.stop() })

const device = () => createWebApi({ kv: memoryKv(), syncFetch: f, device: 'iPad' })

test('the device joins with the code and gets the computer\'s projects', async () => {
  await writeFile(join(projects(), 'Bookshelf.aaw'), '{"v":1}')
  const api = device()
  expect(await api.syncStatus!()).toEqual({ joined: false })
  await expect(api.syncJoin!(address, '12')).rejects.toThrow(/six numbers/)
  const st = await api.syncJoin!(address, share.status().code!)
  expect(st).toMatchObject({ joined: true, computer: 'Workshop PC', device: 'iPad' })
  const r = await api.syncNow!()
  expect(r.pulled).toEqual(['Bookshelf'])
  expect((await api.syncProjects!()).map(p => p.name)).toEqual(['Bookshelf'])
  const opened = await api.syncOpen!('Bookshelf')
  expect(opened).toMatchObject({ path: 'sync:Bookshelf', text: '{"v":1}' })
  expect((await api.syncStatus!()).joined && (await api.syncStatus!() as { lastSync: number }).lastSync).toBeGreaterThan(0)
})

test('a join link from the QR code works in the address box', async () => {
  const api = device()
  const st = await api.syncJoin!(`aa-sync://${address}/${share.status().code}`, '')
  expect(st.joined).toBe(true)
})

test('Save As while joined lands in the synced projects and goes up to the computer', async () => {
  const api = device()
  await api.syncJoin!(address, share.status().code!)
  const path = await api.saveAs('{"v":"new"}', 'Step stool')
  expect(path).toBe('sync:Step stool')
  await api.syncNow!()
  expect(await readFile(join(projects(), 'Step stool.aaw'), 'utf8')).toBe('{"v":"new"}')
  // A second one with the same name gets a number, not an overwrite.
  expect(await api.saveAs('{"v":"other"}', 'Step stool')).toBe('sync:Step stool (2)')
})

test('edits go both ways; the project open on the device is not swapped out until closed', async () => {
  await writeFile(join(projects(), 'Desk.aaw'), 'one')
  const api = device()
  await api.syncJoin!(address, share.status().code!)
  await api.syncNow!()
  await api.saveProject('sync:Desk', 'two')
  await api.syncNow!()
  expect(await readFile(join(projects(), 'Desk.aaw'), 'utf8')).toBe('two')

  api.editing!('sync:Desk')
  await writeFile(join(projects(), 'Desk.aaw'), 'three')
  await api.syncNow!()
  expect((await api.syncOpen!('Desk'))!.text).toBe('two')
  api.editing!(null)
  await api.syncNow!()
  expect((await api.syncOpen!('Desk'))!.text).toBe('three')
})

test('changed on both sides: both versions are kept', async () => {
  await writeFile(join(projects(), 'Bench.aaw'), 'a')
  const api = device()
  await api.syncJoin!(address, share.status().code!)
  await api.syncNow!()
  await api.saveProject('sync:Bench', 'mine')
  await writeFile(join(projects(), 'Bench.aaw'), 'theirs')
  const r = await api.syncNow!()
  expect(r.copies).toEqual(['Bench (iPad copy)'])
  expect((await api.syncOpen!('Bench'))!.text).toBe('theirs')
  expect(await readFile(join(projects(), 'Bench (iPad copy).aaw'), 'utf8')).toBe('mine')
})

test('a device the computer forgot is told to join again; leaving forgets the computer', async () => {
  const api = device()
  await api.syncJoin!(address, share.status().code!)
  for (const d of share.status().devices) await share.forget(d.id)
  await expect(api.syncNow!()).rejects.toThrow(/Join again/)
  await api.syncLeave!()
  expect(await api.syncStatus!()).toEqual({ joined: false })
  await expect(api.syncNow!()).rejects.toThrow(/not joined/)
})

test('device names', () => {
  expect(deviceName('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)')).toBe('iPad')
  expect(deviceName('Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari')).toBe('Android phone')
  expect(deviceName('Mozilla/5.0 (Windows NT 10.0)')).toBe('Browser')
})
