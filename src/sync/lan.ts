// Sync over home Wi-Fi: the computer's app answers on the local network, and the iPad or phone talks to it.
import type { RemoteItem, SyncRemote } from './core'

export const LAN_PORT = 47811
export const API = '/aa-sync/v1'

export type Fetch = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; text(): Promise<string>; json(): Promise<unknown> }>

/** "192.168.1.20", "192.168.1.20:47811" or "http://192.168.1.20:47811/" → the base address; null if it can't be one. */
export function lanAddress(typed: string): string | null {
  const t = typed.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '')
  const m = /^([a-z0-9.-]+|\[[0-9a-f:]+\])(?::(\d{1,5}))?$/i.exec(t)
  if (!m) return null
  const port = m[2] ? Number(m[2]) : LAN_PORT
  if (port < 1 || port > 65535) return null
  return `http://${m[1]}:${port}`
}

/** What the computer shows to join: its address and a six-digit code, also as one line for a QR code. */
export const joinLink = (address: string, code: string) => `aa-sync://${address.replace(/^http:\/\//, '')}/${code}`
export function parseJoinLink(link: string): { address: string; code: string } | null {
  const m = /^aa-sync:\/\/([^/]+)\/(\d{6})$/.exec(link.trim())
  const address = m && lanAddress(m[1])
  return m && address ? { address, code: m[2] } : null
}

const plain = (status: number) =>
  status === 401 || status === 403 ? 'The computer no longer knows this device. Join again with a new code.'
    : status === 404 ? "That isn't an A&A Woodworking computer."
      : `The computer answered with an error (${status}).`

async function call(f: Fetch, url: string, init?: Parameters<Fetch>[1]) {
  let r: Awaited<ReturnType<Fetch>>
  try { r = await f(url, init) } catch { throw new Error("Can't reach the computer. Check it's on, the app is open with sharing on, and both are on the same Wi-Fi.") }
  return r
}

/** Asks the computer for a device key with the six-digit code it shows. */
export async function pairWithComputer(f: Fetch, address: string, code: string, device: string): Promise<{ token: string; name: string }> {
  const r = await call(f, `${address}${API}/pair`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code.trim(), device }) })
  if (r.status === 403) throw new Error("That code didn't match. Check the code on the computer and try again.")
  if (r.status === 429) throw new Error('Too many wrong codes. The computer shows a new one: use that.')
  if (!r.ok) throw new Error(plain(r.status))
  const j = (await r.json()) as { token?: unknown; name?: unknown }
  if (typeof j.token !== 'string') throw new Error("That isn't an A&A Woodworking computer.")
  return { token: j.token, name: typeof j.name === 'string' ? j.name : 'Computer' }
}

/** The computer's shared projects, as a sync remote. */
export function lanRemote(f: Fetch, address: string, token: string): SyncRemote {
  const auth = { Authorization: `Bearer ${token}` }
  const q = (name: string) => `name=${encodeURIComponent(name)}`
  return {
    async hello() {
      const r = await call(f, `${address}${API}/hello`)
      if (!r.ok) throw new Error(plain(r.status))
      const j = (await r.json()) as { name?: unknown }
      return { name: typeof j.name === 'string' ? j.name : 'Computer' }
    },
    async list() {
      const r = await call(f, `${address}${API}/list`, { headers: auth })
      if (!r.ok) throw new Error(plain(r.status))
      return (await r.json()) as RemoteItem[]
    },
    async get(name) {
      const r = await call(f, `${address}${API}/file?${q(name)}`, { headers: auth })
      if (!r.ok) throw new Error(plain(r.status))
      return r.text()
    },
    async put(name, text, base) {
      const r = await call(f, `${address}${API}/file?${q(name)}${base ? `&base=${encodeURIComponent(base)}` : ''}`, { method: 'PUT', headers: { ...auth, 'Content-Type': 'text/plain; charset=utf-8' }, body: text })
      if (r.status === 409) return false
      if (!r.ok) throw new Error(plain(r.status))
      return true
    }
  }
}
