// The iPad, phone and browser side of sync: this device joins the computer with a six-digit code, keeps its own
// copy of each shared project, and brings them into step in the background and whenever the person asks.
import { cleanName, runSync, textHash, type SyncLocal, type SyncResult } from '../sync/core'
import { lanAddress, lanRemote, pairWithComputer, parseJoinLink, type Fetch } from '../sync/lan'
import type { DeviceSync, OpenedProject } from '../ui/aa-api'
import type { Kv } from './kv'

/** A synced project's path in the editor: "sync:Bookshelf". */
export const SYNC_PATH = 'sync:'
export const isSyncPath = (path: string | null | undefined): path is string => !!path && path.startsWith(SYNC_PATH)
const nameOf = (path: string) => path.slice(SYNC_PATH.length)

type Joined = { address: string; token: string; computer: string; device: string; lastSync: number | null }
const JOIN = 'sync:join'
const projectKey = (name: string) => `project:${SYNC_PATH}${name}`
const baseKey = (name: string) => `syncbase:${name}`

/** A plain name for this device, from what the browser says it is. */
export function deviceName(ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''): string {
  if (/iPad|Macintosh.*Mobile/.test(ua)) return 'iPad'
  if (/iPhone/.test(ua)) return 'iPhone'
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android phone' : 'Android tablet'
  return 'Browser'
}

/** In the phone apps, requests go through the native side: no browser rules about reaching a computer on the
 *  home network. Elsewhere the browser's own fetch is used. */
export function nativeFetch(): Fetch {
  return async (url, init) => {
    const { CapacitorHttp } = await import('@capacitor/core')
    const r = await CapacitorHttp.request({
      url, method: init?.method ?? 'GET', headers: init?.headers ?? {}, data: init?.body,
      responseType: 'text', shouldEncodeUrlParams: false, connectTimeout: 5000, readTimeout: 30000
    })
    const text = typeof r.data === 'string' ? r.data : JSON.stringify(r.data ?? null)
    return { ok: r.status >= 200 && r.status < 300, status: r.status, text: async () => text, json: async () => JSON.parse(text) }
  }
}

export type DeviceSyncDeps = { kv: Kv; fetch: Fetch; device?: string; now?: () => number }

export function createDeviceSync({ kv, fetch, device = deviceName(), now = Date.now }: DeviceSyncDeps) {
  let open: string | null = null
  let running: Promise<SyncResult> | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  const joined = () => kv.get<Joined>(JOIN)

  const local: SyncLocal = {
    async list() {
      const out: { name: string; hash: string }[] = []
      for (const k of await kv.keys(`project:${SYNC_PATH}`)) {
        const p = await kv.get<{ text: string }>(k)
        if (p) out.push({ name: k.slice(`project:${SYNC_PATH}`.length), hash: textHash(p.text) })
      }
      return out
    },
    async get(name) { return (await kv.get<{ text: string }>(projectKey(name)))?.text ?? null },
    async set(name, text) { await kv.set(projectKey(name), { text, saved: now() }) },
    base: name => kv.get<string>(baseKey(name)).then(b => b ?? null),
    setBase: (name, hash) => kv.set(baseKey(name), hash),
    busy: name => open === name
  }

  const status = async (): Promise<DeviceSync> => {
    const j = await joined()
    return j ? { joined: true, computer: j.computer, address: j.address, device: j.device, lastSync: j.lastSync } : { joined: false }
  }

  const syncNow = (): Promise<SyncResult> => {
    if (running) return running
    running = (async () => {
      const j = await joined()
      if (!j) throw new Error('This device is not joined to a computer yet.')
      const result = await runSync(local, lanRemote(fetch, j.address, j.token), j.device)
      const still = await joined()
      if (still?.token === j.token) await kv.set(JOIN, { ...still, lastSync: now() })
      return result
    })().finally(() => { running = null })
    return running
  }

  /** Sync quietly soon (after a save, or when the app comes back to the front). Failures stay quiet: the
   *  computer may simply be off; "Sync now" says why. */
  const soon = (ms = 1500) => {
    clearTimeout(timer)
    timer = setTimeout(() => { void joined().then(j => j && syncNow()).catch(() => {}) }, ms)
  }

  return {
    status,
    async join(typed: string, code: string): Promise<DeviceSync> {
      const link = parseJoinLink(typed)
      const address = link?.address ?? lanAddress(typed)
      const pin = link?.code ?? code.trim()
      if (!address) throw new Error("That doesn't look like the computer's address. It looks like 192.168.1.20.")
      if (!/^\d{6}$/.test(pin)) throw new Error('The code is the six numbers the computer shows.')
      const { token, name } = await pairWithComputer(fetch, address, pin, device)
      await kv.set(JOIN, { address, token, computer: name, device, lastSync: null } satisfies Joined)
      soon(0)
      return status()
    },
    async leave() { clearTimeout(timer); await kv.del(JOIN) },
    syncNow,
    soon,
    async projects() {
      const out: { name: string; saved: number }[] = []
      for (const k of await kv.keys(`project:${SYNC_PATH}`)) {
        const p = await kv.get<{ saved: number }>(k)
        if (p) out.push({ name: k.slice(`project:${SYNC_PATH}`.length), saved: p.saved })
      }
      return out.sort((a, b) => b.saved - a.saved)
    },
    async openProject(name: string): Promise<OpenedProject | null> {
      const text = await local.get(name)
      if (text === null) return null
      const path = `${SYNC_PATH}${name}`
      const auto = await kv.get<string>(`autosave:${path}`)
      return { path, text, autosaveNewer: !!auto && auto !== text, ...(auto && auto !== text ? { autosaveText: auto } : {}), backupPath: '' }
    },
    /** Where Save As goes while joined: into the synced projects, under a name safe on every device. */
    async savePath(suggested: string): Promise<string | null> {
      if (!(await joined())) return null
      const clean = cleanName(suggested.replace(/\.aaw$/i, '')) ?? 'Design'
      const taken = new Set((await local.list()).map(l => l.name.toLowerCase()))
      let name = clean
      for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${clean} (${i})`
      return `${SYNC_PATH}${name}`
    },
    /** The editor tells which project is open, so it is never replaced while someone works on it. */
    opened(path: string | null) { open = isSyncPath(path) ? nameOf(path) : null },
    saved(path: string) { if (isSyncPath(path)) soon() }
  }
}

export type DeviceSyncApi = ReturnType<typeof createDeviceSync>
