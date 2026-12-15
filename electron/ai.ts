// The online Smart Helpers: the user's own Anthropic API key, kept encrypted with Windows' own protection, and the
// three requests the helpers make. Nothing is sent unless there is a key and the user presses a helper's button.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { safeSave } from './fileStore'
import { answerJson, buildRequest, DEFAULT_MODEL, statusError, UNREADABLE, type Task } from '../src/smart/request'

export { alternate, answerJson, buildRequest, DEFAULT_MODEL, type Task } from '../src/smart/request'

export type Crypt = { isEncryptionAvailable(): boolean; encryptString(s: string): Buffer; decryptString(b: Buffer): string }
export type AiSettings = { model: string }
const KEY_FILE = 'ai-key.bin', SETTINGS_FILE = 'ai-settings.json'

export async function readKey(dir: string, crypt: Crypt): Promise<string | null> {
  try {
    const text = (await readFile(join(dir, KEY_FILE), 'utf8')).trim()
    return text ? crypt.decryptString(Buffer.from(text, 'base64')) || null : null
  } catch { return null }
}
export async function writeKey(dir: string, crypt: Crypt, key: string | null): Promise<void> {
  if (key === null || !key.trim()) { await safeSave(join(dir, KEY_FILE), ''); return }
  if (!crypt.isEncryptionAvailable()) throw new Error("This computer can't store the key safely, so it wasn't saved.")
  if (!/^sk-ant-[A-Za-z0-9_-]{10,}$/.test(key.trim())) throw new Error("That doesn't look like an Anthropic API key (they start with sk-ant-).")
  // safeSave writes text: the encrypted key goes in as base64.
  await safeSave(join(dir, KEY_FILE), crypt.encryptString(key.trim()).toString('base64'))
}
export async function readSettings(dir: string): Promise<AiSettings> {
  try { const v = JSON.parse(await readFile(join(dir, SETTINGS_FILE), 'utf8')); if (typeof v?.model === 'string' && v.model) return { model: v.model } } catch { /* defaults */ }
  return { model: DEFAULT_MODEL }
}
export const writeSettings = (dir: string, s: AiSettings) => safeSave(join(dir, SETTINGS_FILE), JSON.stringify({ model: s.model.trim() || DEFAULT_MODEL }))

/** The most of an answer that's read (a real one is a few kilobytes). */
const MAX_BODY = 1_000_000

async function readCapped(res: Response): Promise<string> {
  if (!res.body) return await res.text()
  const reader = res.body.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BODY) { void reader.cancel(); throw new Error('The helper\'s answer was too long to use. Try again.') }
    parts.push(value)
  }
  return Buffer.concat(parts).toString('utf8')
}

/** Sends one request; plain messages for the usual problems. The time limit covers reading the whole answer. */
export async function ask(t: Task, key: string, model: string, base = 'https://api.anthropic.com', fetchFn: typeof fetch = fetch, timeoutMs = 90_000): Promise<unknown> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), timeoutMs)
  const slow = (e: unknown) => (e as Error)?.name === 'AbortError' || ctl.signal.aborted
  try {
    let res: Response
    try {
      res = await fetchFn(`${base}/v1/messages`, {
        method: 'POST', signal: ctl.signal,
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify(buildRequest(t, model))
      })
    } catch (e) {
      throw new Error(slow(e) ? 'The helper took too long to answer. Try again.' : "Couldn't reach the online helper. Check the internet connection.")
    }
    if (!res.ok) void res.body?.cancel().catch(() => {})
    const bad = statusError(res.status)
    if (bad) throw new Error(bad)
    let text: string
    try { text = await readCapped(res) } catch (e) {
      if (slow(e)) throw new Error('The helper took too long to answer. Try again.')
      throw e instanceof Error && /too long to use/.test(e.message) ? e : new Error(UNREADABLE)
    }
    let body: unknown
    try { body = JSON.parse(text) } catch { throw new Error(UNREADABLE) }
    return answerJson(body)
  } finally { clearTimeout(timer) }
}
