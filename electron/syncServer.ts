// Sharing projects with the iPad and phone over home Wi-Fi. While sharing is on, the computer answers on the
// local network; a device joins once with a six-digit code shown on the computer and gets its own key. The
// projects shared are the .aaw files in the A&A Woodworking folder (not its sub-folders).
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { networkInterfaces } from 'node:os'
import { mkdir, readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { cleanName, textHash, type RemoteItem } from '../src/sync/core'
import { API, LAN_PORT } from '../src/sync/lan'
import { safeSave } from './fileStore'

export type Device = { id: string; name: string; key: string; added: number; lastSeen: number | null }
export type ShareStatus = { on: boolean; addresses: string[]; port: number; code: string | null; devices: Omit<Device, 'key'>[]; error: string | null }

const MAX_BODY = 64 * 1024 * 1024
const MAX_WRONG = 5
const sha = (s: string) => createHash('sha256').update(s).digest('hex')

/** This computer's addresses on the home network, home-router ones first. */
export function lanAddresses(): string[] {
  const all = Object.values(networkInterfaces()).flat().filter((n): n is NonNullable<typeof n> => !!n && n.family === 'IPv4' && !n.internal).map(n => n.address)
  const home = (a: string) => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a)
  return [...all.filter(home), ...all.filter(a => !home(a))]
}

export function createShareServer(opts: { folder: () => string; devicesFile: string; computerName: string; onChanged?: (path: string) => void }) {
  let server: Server | null = null
  let port = LAN_PORT
  let code: string | null = null
  let wrong = 0
  let error: string | null = null
  let devices: Device[] = []
  let loaded = false

  const load = async () => {
    if (loaded) return
    try { const d = JSON.parse(await readFile(opts.devicesFile, 'utf8')); if (Array.isArray(d)) devices = d.filter(x => x && typeof x.key === 'string' && typeof x.id === 'string') } catch { devices = [] }
    loaded = true
  }
  const saveDevices = () => safeSave(opts.devicesFile, JSON.stringify(devices, null, 2))
  const newCode = () => { code = String(randomInt(0, 1_000_000)).padStart(6, '0'); wrong = 0 }
  const status = (): ShareStatus => ({ on: !!server, addresses: server ? lanAddresses() : [], port, code: server ? code : null, devices: devices.map(({ key: _k, ...d }) => d), error })

  const send = (res: ServerResponse, statusCode: number, body: unknown, type = 'application/json; charset=utf-8') => {
    res.writeHead(statusCode, {
      'Content-Type': type, 'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS'
    })
    res.end(typeof body === 'string' ? body : JSON.stringify(body))
  }
  const readBody = (req: IncomingMessage) => new Promise<string>((resolve, reject) => {
    const parts: Buffer[] = []
    let size = 0
    req.on('data', (c: Buffer) => { size += c.length; if (size > MAX_BODY) { reject(new Error('too big')); req.destroy() } else parts.push(c) })
    req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')))
    req.on('error', reject)
  })
  const who = (req: IncomingMessage): Device | null => {
    const m = /^Bearer (\S+)$/.exec(String(req.headers.authorization ?? ''))
    if (!m) return null
    const k = Buffer.from(sha(m[1]))
    return devices.find(d => { const b = Buffer.from(d.key); return b.length === k.length && timingSafeEqual(b, k) }) ?? null
  }
  const pathOf = (name: string | null) => {
    const n = name && cleanName(name)
    return n && n === name ? join(opts.folder(), `${n}.aaw`) : null
  }

  async function list(): Promise<RemoteItem[]> {
    const dir = opts.folder()
    let names: string[] = []
    try { names = (await readdir(dir)).filter(f => /\.aaw$/i.test(f)) } catch { return [] }
    const out: RemoteItem[] = []
    for (const f of names) {
      try {
        const p = join(dir, f)
        const s = await stat(p)
        if (!s.isFile()) continue
        out.push({ name: f.replace(/\.aaw$/i, ''), hash: textHash(await readFile(p, 'utf8')), modified: s.mtimeMs, size: s.size })
      } catch { /* a file that vanished or can't be read is left out */ }
    }
    return out
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://x')
    if (req.method === 'OPTIONS') return send(res, 204, '')
    if (!url.pathname.startsWith(API)) return send(res, 404, { error: 'not found' })
    const route = url.pathname.slice(API.length)
    if (route === '/hello' && req.method === 'GET') return send(res, 200, { app: 'A&A Woodworking Studio', name: opts.computerName, version: 1 })
    if (route === '/pair' && req.method === 'POST') {
      if (!code) return send(res, 403, { error: 'not sharing' })
      if (wrong >= MAX_WRONG) return send(res, 429, { error: 'too many tries' })
      let body: { code?: unknown; device?: unknown } = {}
      try { body = JSON.parse(await readBody(req)) } catch { return send(res, 400, { error: 'bad request' }) }
      const given = Buffer.from(String(body.code ?? '')), want = Buffer.from(code)
      if (given.length !== want.length || !timingSafeEqual(given, want)) {
        if (++wrong >= MAX_WRONG) newCode()
        return send(res, 403, { error: 'wrong code' })
      }
      const token = randomBytes(24).toString('base64url')
      const name = String(body.device ?? 'Device').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40) || 'Device'
      devices.push({ id: randomBytes(6).toString('hex'), name, key: sha(token), added: Date.now(), lastSeen: Date.now() })
      await saveDevices()
      newCode()
      return send(res, 200, { token, name: opts.computerName })
    }
    const device = who(req)
    if (!device) return send(res, 401, { error: 'unknown device' })
    device.lastSeen = Date.now()
    if (route === '/list' && req.method === 'GET') return send(res, 200, await list())
    if (route === '/file') {
      const path = pathOf(url.searchParams.get('name'))
      if (!path) return send(res, 400, { error: 'bad name' })
      if (req.method === 'GET') {
        try { return send(res, 200, await readFile(path, 'utf8'), 'text/plain; charset=utf-8') } catch { return send(res, 404, { error: 'no such project' }) }
      }
      if (req.method === 'PUT') {
        let text: string
        try { text = await readBody(req) } catch { return send(res, 413, { error: 'too big' }) }
        // Only replace the version the device last saw; anything else changed here meanwhile.
        const base = url.searchParams.get('base')
        let current: string | null = null
        try { current = await readFile(path, 'utf8') } catch { current = null }
        if (current !== null && textHash(current) !== textHash(text) && (!base || textHash(current) !== base)) return send(res, 409, { error: 'changed', hash: textHash(current) })
        await mkdir(opts.folder(), { recursive: true })
        await safeSave(path, text)
        opts.onChanged?.(path)
        return send(res, 200, { hash: textHash(text) })
      }
    }
    return send(res, 404, { error: 'not found' })
  }

  return {
    status,
    async start(wantPort = LAN_PORT): Promise<ShareStatus> {
      await load()
      if (server) return status()
      newCode()
      error = null
      const s = createServer((req, res) => { handle(req, res).catch(() => { if (!res.headersSent) send(res, 500, { error: 'failed' }) }) })
      await new Promise<void>(resolve => {
        s.once('error', (e: NodeJS.ErrnoException) => {
          error = e.code === 'EADDRINUSE' ? 'Another program is using the sharing port. Close other copies of the app and try again.' : "Sharing couldn't start on this network."
          resolve()
        })
        s.listen(wantPort, '0.0.0.0', () => { server = s; port = (s.address() as { port: number }).port; resolve() })
      })
      return status()
    },
    async stop(): Promise<ShareStatus> {
      const s = server
      server = null
      code = null
      if (s) await new Promise<void>(r => { s.close(() => r()); s.closeAllConnections?.() })
      return status()
    },
    async forget(id: string): Promise<ShareStatus> {
      await load()
      devices = devices.filter(d => d.id !== id)
      await saveDevices()
      return status()
    },
    async devicesNow() { await load(); return status() }
  }
}
