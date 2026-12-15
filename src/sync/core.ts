// Syncing projects between devices. One device holds the shared copy (the computer, over home Wi-Fi today; an
// online account later); the others keep their own copies and, for each project, the version they last agreed
// on. Comparing the three says what to do, and nothing is ever thrown away: when both sides changed the same
// project, this device's version is kept as a copy beside the other.

/** A short fingerprint of a project's text (the same on every device). */
export function textHash(text: string): string {
  // cyrb53: fast, and plenty to tell two versions of one project apart.
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 2654435761)
    h2 = Math.imul(h2 ^ c, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

/** One project as the shared copy lists it. */
export type RemoteItem = { name: string; hash: string; modified: number; size: number }

/** Where the shared copies are kept: the computer over Wi-Fi, or (later) an online account. */
export interface SyncRemote {
  /** A name for the other side, to show ("Adam's computer"). */
  hello(): Promise<{ name: string }>
  list(): Promise<RemoteItem[]>
  get(name: string): Promise<string>
  /** Stores a project; `base` is the version this device last saw there (null for a new one). False if it changed meanwhile. */
  put(name: string, text: string, base: string | null): Promise<boolean>
}

/** This device's own copies, and the version of each it last agreed on with the shared copy. */
export interface SyncLocal {
  list(): Promise<{ name: string; hash: string }[]>
  get(name: string): Promise<string | null>
  set(name: string, text: string): Promise<void>
  base(name: string): Promise<string | null>
  setBase(name: string, hash: string): Promise<void>
  /** True for a project open in the editor right now: it isn't replaced under the person's hands (it syncs once closed, or is kept as a copy if they change it). */
  busy?(name: string): boolean
}

export type Step =
  | { kind: 'pull'; name: string }
  | { kind: 'push'; name: string }
  /** Both changed: this device's version goes up as a copy, then the shared one comes down. */
  | { kind: 'both'; name: string }

/** What to do for each project, from this device's copies, the shared ones, and what was last agreed. */
export function planSync(local: { name: string; hash: string; base: string | null }[], remote: RemoteItem[]): Step[] {
  const steps: Step[] = []
  const there = new Map(remote.map(r => [r.name, r]))
  const here = new Map(local.map(l => [l.name, l]))
  for (const r of remote) {
    const l = here.get(r.name)
    if (!l) { steps.push({ kind: 'pull', name: r.name }); continue }
    if (l.hash === r.hash) continue
    const mine = l.hash !== l.base, theirs = r.hash !== l.base
    if (mine && theirs) steps.push({ kind: 'both', name: r.name })
    else if (mine) steps.push({ kind: 'push', name: r.name })
    else steps.push({ kind: 'pull', name: r.name })
  }
  for (const l of local) if (!there.has(l.name)) steps.push({ kind: 'push', name: l.name })
  return steps.sort((a, b) => a.name.localeCompare(b.name))
}

/** A name not yet taken, for keeping this device's version beside the other. */
export function copyName(name: string, device: string, taken: Set<string>): string {
  const base = `${name} (${device} copy)`
  let n = base, i = 2
  while (taken.has(n.toLowerCase())) n = `${base.slice(0, -1)} ${i++})`
  return n
}

export type SyncResult = { pulled: string[]; pushed: string[]; copies: string[]; failed: { name: string; why: string }[] }

/** Brings this device and the shared copy into step. Safe to run again at any time. */
export async function runSync(local: SyncLocal, remote: SyncRemote, device: string): Promise<SyncResult> {
  const result: SyncResult = { pulled: [], pushed: [], copies: [], failed: [] }
  const remoteList = await remote.list()
  const mine = await Promise.all((await local.list()).map(async l => ({ ...l, base: await local.base(l.name) })))
  const taken = new Set([...remoteList.map(r => r.name.toLowerCase()), ...mine.map(l => l.name.toLowerCase())])
  const byName = new Map(remoteList.map(r => [r.name, r]))
  for (const step of planSync(mine, remoteList)) {
    if (step.kind !== 'push' && local.busy?.(step.name)) continue
    try {
      if (step.kind === 'pull') {
        const text = await remote.get(step.name)
        await local.set(step.name, text)
        await local.setBase(step.name, textHash(text))
        result.pulled.push(step.name)
      } else if (step.kind === 'push') {
        const text = await local.get(step.name)
        if (text === null) continue
        const base = byName.has(step.name) ? (mine.find(l => l.name === step.name)?.base ?? null) : null
        if (await remote.put(step.name, text, base)) {
          await local.setBase(step.name, textHash(text))
          result.pushed.push(step.name)
        } else result.failed.push({ name: step.name, why: 'it changed on the other side while syncing; sync again' })
      } else {
        const text = await local.get(step.name)
        if (text === null) continue
        const copy = copyName(step.name, device, taken)
        taken.add(copy.toLowerCase())
        if (!(await remote.put(copy, text, null))) { result.failed.push({ name: step.name, why: 'its copy could not be stored' }); continue }
        await local.set(copy, text)
        await local.setBase(copy, textHash(text))
        const theirs = await remote.get(step.name)
        await local.set(step.name, theirs)
        await local.setBase(step.name, textHash(theirs))
        result.copies.push(copy)
        result.pulled.push(step.name)
      }
    } catch (e) {
      result.failed.push({ name: step.name, why: (e as Error)?.message || 'the connection dropped' })
    }
  }
  return result
}

/** A project name that is safe as a file name on Windows, Mac, iPad and Android. */
export function cleanName(n: string): string | null {
  const s = n.replace(/[\u0000-\u001f\\/:*?"<>|]/g, '-').replace(/[. ]+$/, '').trim().slice(0, 120)
  if (!s || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s)) return null
  return s
}
