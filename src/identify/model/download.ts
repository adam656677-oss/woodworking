// Fetch the photo model and prove it is the right file (size and SHA-256) before anyone keeps it. Shared by the
// desktop app (Electron's main process) and the web/phone version, which each store the checked bytes their own way.
import type { WoodModelInfo } from './info'

export type Progress = (done: number, total: number) => void

export const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')

export async function sha256(bytes: Uint8Array): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>))
}

async function readAll(res: Response, total: number, progress?: Progress): Promise<Uint8Array> {
  if (!res.body) return new Uint8Array(await res.arrayBuffer())
  const out = new Uint8Array(total)
  const reader = res.body.getReader()
  let done = 0
  for (;;) {
    const r = await reader.read()
    if (r.done) break
    if (done + r.value.length > total) throw new Error('The download was bigger than expected.')
    out.set(r.value, done)
    done += r.value.length
    progress?.(done, total)
  }
  if (done !== total) throw new Error('The download stopped part way. Try again.')
  return out
}

/** The model's bytes, from the first address that gives the right file. Throws a plain-words message otherwise. */
export async function fetchModel(info: WoodModelInfo, fetchFn: typeof fetch = fetch, progress?: Progress): Promise<Uint8Array> {
  if (!info.urls.length || !info.sha256) throw new Error('This version of the app has no photo ID to download yet.')
  let last = "Couldn't reach the download. Check the internet connection and try again."
  for (const url of info.urls) {
    try {
      const res = await fetchFn(url)
      if (!res.ok) { last = `The download address answered ${res.status}. Try again later.`; continue }
      const bytes = await readAll(res, info.bytes, progress)
      if ((await sha256(bytes)) !== info.sha256) { last = "The downloaded file wasn't the right one, so it wasn't kept. Try again later."; continue }
      return bytes
    } catch (e) {
      if (e instanceof Error && /bigger|part way/.test(e.message)) last = e.message
    }
  }
  throw new Error(last)
}
