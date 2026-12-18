// The web version of the app's link to the computer (window.aa): the same calls the desktop app makes, done in
// the browser. Projects, plans, the kids' progress and settings are kept in this browser's storage; files the user
// saves (projects, cut lists, 3D files, patterns) are downloaded, or written straight to a file where the browser
// allows it; files are opened with the phone's or computer's own file picker.
import { WOOD_MODEL } from '../identify/model/info'
import { fetchModel } from '../identify/model/download'
import type { AaApi, OpenedProject } from '../ui/aa-api'
import { isPlan, type Plan } from '../plans/types'
import { isProgress, newProgress, type Progress } from '../kids/progress'
import type { ProjectPackage } from '../family/package'
import type { Wood } from '../model/types'
import { answerJson, buildRequest, DEFAULT_MODEL, statusError, UNREADABLE, type Task } from '../smart/request'
import { indexedKv, type Kv } from './kv'
import { createDeviceSync, nativeFetch } from './deviceSync'
import type { Fetch } from '../sync/lan'

export const WEB_VERSION = '1.1.0-web'

// ─── Files in and out ─────────────────────────────────────────────────────────────────────────────────────────

/** Opens the device's file picker; the chosen files, or none when cancelled. */
export function pickFiles(accept: string, multiple = false): Promise<File[]> {
  return new Promise(res => {
    const input = document.createElement('input')
    input.type = 'file'; input.accept = accept; input.multiple = multiple
    input.style.display = 'none'
    let done = false
    const finish = (files: File[]) => { if (done) return; done = true; input.remove(); res(files) }
    input.addEventListener('change', () => finish([...(input.files ?? [])]))
    input.addEventListener('cancel', () => finish([]))
    document.body.appendChild(input)
    input.click()
  })
}

/** True inside the App Store or Google Play app (the web version in a native shell). */
export const inNativeApp = () => !!(globalThis as { Capacitor?: { isNativePlatform?(): boolean } }).Capacitor?.isNativePlatform?.()

/** In the phone apps a browser download goes nowhere, so the file is written to the app's cache and handed to
 *  the phone's share sheet (Save to Files, Drive, email, AirDrop…). */
async function shareFile(name: string, blob: Blob): Promise<void> {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
  const data = (await dataUrlOf(blob)).replace(/^data:[^,]*,/, '')
  const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache })
  try { await Share.share({ title: name, files: [uri], dialogTitle: `Save ${name}` }) } catch (e) {
    if (!/cancel/i.test(String((e as Error)?.message ?? e))) throw e
  }
}

/** Hands a file to the browser to download (the Downloads folder, or Files on a phone). */
export function download(name: string, data: Blob | string, type = 'application/octet-stream'): void {
  const blob = typeof data === 'string' ? new Blob([data], { type }) : data
  if (inNativeApp()) { shareFile(name, blob).catch(e => console.error(`[save] ${String((e as Error)?.message ?? e)}`)); return }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name; a.style.display = 'none'
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

const withExt = (name: string, ext: string) => (name.toLowerCase().endsWith(`.${ext}`) ? name : `${name.replace(/\.[a-z0-9]{1,5}$/i, '')}.${ext}`)
const safeName = (name: string) => name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '').trim().slice(0, 80) || 'Untitled'
const dataUrlOf = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(b) })
const bytesOf = async (f: Blob) => new Uint8Array(await f.arrayBuffer())

/** A photo as a JPEG data URL, at most `max` pixels on its long side. */
async function jpegOf(file: Blob, max: number): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("That photo couldn't be read. Try a JPG or PNG.")); im.src = url })
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k))
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.85)
  } finally { URL.revokeObjectURL(url) }
}

async function gzip(text: string): Promise<Blob> {
  if (typeof CompressionStream === 'undefined') return new Blob([text])
  return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).blob()
}
async function gunzip(b: Blob): Promise<string> {
  const head = new Uint8Array(await b.slice(0, 2).arrayBuffer())
  if (head[0] !== 0x1f || head[1] !== 0x8b || typeof DecompressionStream === 'undefined') return b.text()
  return new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).text()
}

type Handle = { createWritable(): Promise<{ write(d: string): Promise<void>; close(): Promise<void> }>; name: string }
type SavePicker = (o: { suggestedName: string; types?: { description: string; accept: Record<string, string[]> }[] }) => Promise<Handle>

// ─── PIN (kept as a hash, as on the desktop) ──────────────────────────────────────────────────────────────────

async function hash(text: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`aa-kids:${text}`))
    return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('')
  }
  return `plain:${text}`
}

const NO_PRINT = "Printing isn't in the phone app yet. Open the same project in the web version or the computer app to print or save a PDF."
const printNow = () => { if (inNativeApp()) throw new Error(NO_PRINT); window.print() }

// ─── The API ──────────────────────────────────────────────────────────────────────────────────────────────────

// The offline photo ID model is kept in this browser's storage under one key (it is never put in a backup).
const WOOD_PREFIX = 'wood:model:'
const woodKey = () => `${WOOD_PREFIX}${WOOD_MODEL.name}`
let woodProgress: ((done: number, total: number) => void) | undefined

export type WebDeps = { kv?: Kv; fetch?: typeof fetch; aiBase?: string; syncFetch?: Fetch; device?: string }

export function createWebApi(deps: WebDeps = {}): AaApi {
  const kv = deps.kv ?? indexedKv()
  const fetchFn = deps.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a))
  const aiBase = deps.aiBase ?? 'https://api.anthropic.com'
  const handles = new Map<string, Handle>()
  let dirty = false
  if (typeof window !== 'undefined') window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = '' } })
  let wake: { release(): Promise<void> } | null = null
  const sync = createDeviceSync({ kv, fetch: deps.syncFetch ?? (inNativeApp() ? nativeFetch() : (url, init) => fetchFn(url, init)), ...(deps.device ? { device: deps.device } : {}) })
  if (typeof document !== 'undefined') {
    // Catch up whenever the app comes back to the front, and shortly after it starts.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync.soon(500) })
    if (!deps.kv) sync.soon(2000)
  }

  const profiles = async () => (await kv.get<{ active: string; profiles: { id: string; name: string }[] }>('kids:profiles')) ?? { active: 'main', profiles: [{ id: 'main', name: 'Me' }] }
  const progressOf = async (id: string) => { const p = await kv.get(`kids:progress:${id}`); return isProgress(p) ? p : newProgress() }
  const pinOk = async (pin: string) => { const h = await kv.get<string>('kids:pin'); return !h || h === (await hash(pin)) }
  const planFolders = async () => (await kv.keys('plan:')).filter(k => k.endsWith('/plan')).map(k => k.slice(5, -5))
  const planKey = (folder: string, rel: string) => {
    if (typeof folder !== 'string' || !folder || /[\\/]/.test(folder)) throw new Error('That plan folder is not inside My Plans')
    return `plan:${folder}/${rel}`
  }
  const uniqueFolder = async (name: string) => {
    const taken = new Set((await planFolders()).map(f => f.toLowerCase()))
    const clean = safeName(name).slice(0, 72) || 'Plan'
    if (!taken.has(clean.toLowerCase())) return clean
    for (let n = 2; ; n++) if (!taken.has(`${clean} (${n})`.toLowerCase())) return `${clean} (${n})`
  }

  const saveProjectText = async (path: string, text: string) => {
    const h = handles.get(path)
    if (h) { const w = await h.createWritable(); await w.write(text); await w.close() }
    await kv.set(`project:${path}`, { text, saved: Date.now() })
    sync.saved(path)
  }

  const api: AaApi = {
    logError: r => { console.error(`[${r.source}] ${r.message}`) },
    openLogFolder: async () => false,
    appInfo: async () => ({ version: WEB_VERSION, electron: 'web', platform: typeof navigator !== 'undefined' ? navigator.userAgent : 'web', logFolder: '' }),

    openProject: async (): Promise<OpenedProject | null> => {
      const [f] = await pickFiles('.aaw,application/json')
      if (!f) return null
      const text = await f.text()
      const path = `browser:${f.name}`
      const auto = await kv.get<string>(`autosave:${path}`)
      await kv.set(`project:${path}`, { text, saved: Date.now() })
      return { path, text, autosaveNewer: !!auto && auto !== text, ...(auto && auto !== text ? { autosaveText: auto } : {}), backupPath: '' }
    },
    saveProject: async (path, text) => saveProjectText(path, text),
    saveAs: async (text, suggestedName) => {
      // Joined to a computer: new projects go into the synced ones, and on to the computer.
      const synced = await sync.savePath(suggestedName)
      if (synced) { await saveProjectText(synced, text); return synced }
      const name = withExt(safeName(suggestedName), 'aaw')
      const picker = (globalThis as unknown as { showSaveFilePicker?: SavePicker }).showSaveFilePicker
      if (picker) {
        try {
          const h = await picker({ suggestedName: name, types: [{ description: 'A&A Woodworking design', accept: { 'application/json': ['.aaw'] } }] })
          const path = `file:${h.name}`
          handles.set(path, h)
          await saveProjectText(path, text)
          return path
        } catch (e) { if ((e as Error).name === 'AbortError') return null }
      }
      const path = `browser:${name}`
      await saveProjectText(path, text)
      download(name, text, 'application/json')
      return path
    },
    syncStatus: () => sync.status(),
    syncJoin: (address, code) => sync.join(address, code),
    syncNow: () => sync.syncNow(),
    syncLeave: () => sync.leave(),
    syncProjects: () => sync.projects(),
    syncOpen: name => sync.openProject(name),
    editing: path => sync.opened(path),

    writeAutosave: (path, text) => kv.set(`autosave:${path ?? 'untitled'}`, text),
    readUntitledAutosave: async () => (await kv.get<string>('autosave:untitled')) ?? null,
    deleteAutosave: path => kv.del(`autosave:${path ?? 'untitled'}`),

    exportCsv: async (text, name) => { const n = withExt(safeName(name), 'csv'); download(n, text, 'text/csv'); return n },
    exportFile: async (ext, data, name, mtl) => {
      const n = withExt(safeName(name), ext)
      download(n, typeof data === 'string' ? data : new Blob([data as BlobPart]))
      if (mtl !== undefined) download(withExt(n, 'mtl'), mtl, 'text/plain')
      return n
    },
    importModel: async () => {
      const [f] = await pickFiles('.stl,.obj,.3mf,.glb,.gltf,.step,.stp')
      return f ? { name: f.name, bytes: await bytesOf(f) } : null
    },
    loadStock: async () => (await kv.get('data:stock')) ?? [],
    saveStock: items => kv.set('data:stock', items),
    exportShape: async (kind, text, name) => { const n = withExt(safeName(name), kind); download(n, text, kind === 'svg' ? 'image/svg+xml' : 'application/dxf'); return n },
    openLink: async url => { if (!/^https:\/\//.test(url)) return false; window.open(url, '_blank', 'noopener'); return true },
    loadData: async name => ({ data: (await kv.get(`data:${name}`)) ?? null, damaged: false }),
    saveData: (name, data) => kv.set(`data:${name}`, data),
    savePdf: async name => { printNow(); return withExt(safeName(name), 'pdf') },
    savePng: async (name, dataUrl) => { const n = withExt(safeName(name), 'png'); download(n, await (await fetch(dataUrl)).blob()); return n },

    smartStatus: async () => ({ hasKey: !!(await kv.get<string>('smart:key')), model: (await kv.get<string>('smart:model')) ?? DEFAULT_MODEL, canStore: true }),
    smartSetKey: async key => {
      if (key === null || !key.trim()) return kv.del('smart:key')
      if (!/^sk-ant-[A-Za-z0-9_-]{10,}$/.test(key.trim())) throw new Error("That doesn't look like an Anthropic API key (they start with sk-ant-).")
      await kv.set('smart:key', key.trim())
    },
    smartSetModel: model => kv.set('smart:model', model.trim() || DEFAULT_MODEL),
    smartAsk: async task => {
      const key = await kv.get<string>('smart:key')
      if (!key) throw new Error('Add an Anthropic API key in Smart Helpers settings to use this.')
      const model = (await kv.get<string>('smart:model')) ?? DEFAULT_MODEL
      const ctl = new AbortController()
      const timer = setTimeout(() => ctl.abort(), 90_000)
      try {
        let res: Response
        try {
          res = await fetchFn(`${aiBase}/v1/messages`, {
            method: 'POST', signal: ctl.signal,
            headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
            body: JSON.stringify(buildRequest(task as Task, model))
          })
        } catch {
          throw new Error(ctl.signal.aborted ? 'The helper took too long to answer. Try again.' : "Couldn't reach the online helper. Check the internet connection.")
        }
        const bad = statusError(res.status)
        if (bad) throw new Error(bad)
        let body: unknown
        try { body = JSON.parse(await res.text()) } catch { throw new Error(UNREADABLE) }
        return answerJson(body)
      } finally { clearTimeout(timer) }
    },

    woodModelStatus: async () => ({ ready: !!WOOD_MODEL.name && (await kv.keys(woodKey())).includes(woodKey()) }),
    woodModelDownload: async () => {
      const bytes = await fetchModel(WOOD_MODEL, fetchFn, (d, t) => woodProgress?.(d, t))
      void navigator.storage?.persist?.().catch(() => false)
      for (const k of await kv.keys(WOOD_PREFIX)) await kv.del(k)
      await kv.set(woodKey(), bytes)
    },
    onWoodModelProgress: cb => { woodProgress = cb },
    woodModelLoad: async () => (WOOD_MODEL.name && (await kv.get<Uint8Array>(woodKey()))) || null,
    woodModelRemove: async () => { for (const k of await kv.keys(WOOD_PREFIX)) await kv.del(k) },

    backup: async () => {
      const keys = await kv.keys()
      const entries: Record<string, unknown> = {}
      for (const k of keys) if (k !== 'smart:key' && k !== 'sync:join' && !k.startsWith(WOOD_PREFIX)) entries[k] = await kv.get(k)
      const day = new Date().toISOString().slice(0, 10)
      const name = `A&A Woodworking backup ${day}.aawebbackup`
      download(name, await gzip(JSON.stringify({ format: 'aa-web-backup', version: 1, entries })))
      return { path: name, files: keys.length, skipped: [] }
    },
    restore: async pin => {
      if (!(await pinOk(pin))) throw new Error('That PIN is not right.')
      const [f] = await pickFiles('.aawebbackup')
      if (!f) return null
      let b: { format?: string; entries?: Record<string, unknown> }
      try { b = JSON.parse(await gunzip(f)) } catch { b = {} }
      if (b.format !== 'aa-web-backup' || !b.entries || typeof b.entries !== 'object') throw new Error("That file isn't a backup from the web version.")
      for (const k of await kv.keys()) if (k !== 'smart:key' && k !== 'sync:join') await kv.del(k)
      for (const [k, v] of Object.entries(b.entries)) await kv.set(k, v)
      return { files: Object.keys(b.entries).length, keptUser: null, keptDocs: null }
    },
    savePackage: async (name, pkg) => { const n = withExt(safeName(name), 'aapkg'); download(n, await gzip(JSON.stringify(pkg))); return n },
    openPackage: async () => {
      const [f] = await pickFiles('.aapkg')
      if (!f) return null
      let p: ProjectPackage | null
      try { p = JSON.parse(await gunzip(f)) } catch { p = null }
      if (!p || (p as { format?: string }).format !== 'aa-package') throw new Error("That file isn't an A&A Woodworking project package, or it's damaged.")
      return p
    },
    printPdf: async () => { printNow(); return true },
    print: async () => { printNow() },
    keepAwake: async on => {
      try {
        if (on && !wake) wake = await (navigator as unknown as { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen') ?? null
        else if (!on && wake) { await wake.release(); wake = null }
      } catch { /* the screen may sleep: not every browser allows keeping it on */ }
    },
    loadUserWoods: async () => (await kv.get<Wood[]>('data:woods')) ?? [],
    saveUserWoods: woods => kv.set('data:woods', woods),
    setDirty: d => { dirty = d },
    setTitle: t => { document.title = t },
    onSaveRequest: () => {},
    closeAfterSave: () => {},

    kidsLoad: async () => ({ progress: await progressOf((await profiles()).active), notice: null }),
    kidsSave: async (p: Progress, profile?: string) => {
      const ps = await profiles()
      const who = profile && ps.profiles.some(x => x.id === profile) ? profile : ps.active
      await kv.set(`kids:progress:${who}`, p)
    },
    kidsPinIsSet: async () => !!(await kv.get('kids:pin')),
    kidsSetPin: async pin => { if (!/^\d{4}$/.test(pin)) throw new Error('PIN must be 4 digits'); await kv.set('kids:pin', await hash(pin)) },
    kidsCheckPin: async pin => { const h = await kv.get<string>('kids:pin'); return !!h && h === (await hash(pin)) },
    kidsPinPath: async () => 'this browser',
    kidsProfiles: profiles,
    kidsSwitch: async id => { const ps = await profiles(); if (ps.profiles.some(x => x.id === id)) await kv.set('kids:profiles', { ...ps, active: id }) },
    kidsAddProfile: async (name, pin) => {
      if (!name.trim() || !(await api.kidsCheckPin(pin))) return null
      const ps = await profiles()
      const base = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'child'
      let id = base
      for (let n = 2; ps.profiles.some(x => x.id === id) || id === 'main'; n++) id = `${base}-${n}`
      await kv.set('kids:profiles', { ...ps, profiles: [...ps.profiles, { id, name: name.trim().slice(0, 40) }] })
      return id
    },
    kidsRemoveProfile: async (id, pin) => {
      if (!(await api.kidsCheckPin(pin))) return false
      const ps = await profiles()
      if (id === 'main' || !ps.profiles.some(x => x.id === id)) return true
      await kv.set('kids:profiles', { active: ps.active === id ? 'main' : ps.active, profiles: ps.profiles.filter(x => x.id !== id) })
      await kv.del(`kids:progress:${id}`)
      return true
    },
    kidsFamily: async pin => {
      if (!(await api.kidsCheckPin(pin))) return null
      const ps = await profiles()
      return Promise.all(ps.profiles.map(async x => ({ id: x.id, name: x.name, progress: await progressOf(x.id) })))
    },
    kidsAddPhoto: async (projectId, profile) => {
      if (!/^[a-z0-9-]+$/.test(projectId)) return null
      const [f] = await pickFiles('image/*')
      if (!f) return null
      const ps = await profiles()
      const who = profile && ps.profiles.some(x => x.id === profile) ? profile : ps.active
      const name = who === 'main' ? `${projectId}.jpg` : `${who}-${projectId}.jpg`
      await kv.set(`kids:photo:${name}`, await jpegOf(f, 1600))
      return name
    },
    kidsPhotoUrl: async name => (/^[a-z0-9-]+\.jpg$/.test(name) ? (await kv.get<string>(`kids:photo:${name}`)) ?? null : null),

    plansList: async () => {
      const out: { folder: string; plan: Plan | null; error?: string }[] = []
      for (const folder of (await planFolders()).sort((a, b) => a.localeCompare(b))) {
        const p = await kv.get(planKey(folder, 'plan'))
        out.push(isPlan(p) ? { folder, plan: p } : { folder, plan: null, error: "This plan can't be opened." })
      }
      return out
    },
    plansLoad: async folder => {
      const p = await kv.get(planKey(folder, 'plan'))
      if (!isPlan(p)) throw new Error("This plan can't be opened.")
      return { plan: p, notice: null }
    },
    plansCreate: async plan => { const folder = await uniqueFolder(plan.name); await kv.set(planKey(folder, 'plan'), plan); return folder },
    plansSave: async (folder, plan) => { if (!isPlan(plan)) throw new Error('This plan is incomplete and was not saved'); await kv.set(planKey(folder, 'plan'), plan) },
    plansDiscard: async folder => { for (const k of await kv.keys(`plan:${folder}/`)) await kv.del(k) },
    plansRename: async (folder, name) => {
      if (safeName(name) === folder) return folder
      const to = await uniqueFolder(name)
      for (const k of await kv.keys(`plan:${folder}/`)) { await kv.set(`plan:${to}/${k.slice(`plan:${folder}/`.length)}`, await kv.get(k)); await kv.del(k) }
      return to
    },
    plansAttachDesign: async (folder, text) => {
      await kv.set(planKey(folder, 'design.aaw'), text)
      const { plan } = await api.plansLoad(folder)
      if (plan.design !== 'design.aaw') await api.plansSave(folder, { ...plan, design: 'design.aaw' })
    },
    plansPickDesign: async () => { const [f] = await pickFiles('.aaw'); return f ? f.text() : null },
    plansReadDesign: async folder => (await kv.get<string>(planKey(folder, 'design.aaw'))) ?? null,
    plansSavePage: async (folder, n, png) => {
      if (!Number.isInteger(n) || n < 1 || n > 9999) throw new Error('Bad page number')
      const rel = `pages/page-${String(n).padStart(3, '0')}.png`
      await kv.set(planKey(folder, rel), await dataUrlOf(new Blob([png as BlobPart], { type: 'image/png' })))
      return rel
    },
    plansFileUrl: async (folder, rel) => (/^(pages|photos)\/[\w.-]+\.(png|jpg)$/.test(rel) ? (await kv.get<string>(planKey(folder, rel))) ?? null : null),
    plansAddPhoto: async (folder, id) => {
      if (!/^[\w-]+$/.test(id)) throw new Error('Bad photo name')
      const [f] = await pickFiles('image/*')
      if (!f) return null
      const rel = `photos/${id}.jpg`
      await kv.set(planKey(folder, rel), await jpegOf(f, 2000))
      return rel
    },
    plansPickImport: async kind => {
      const files = await pickFiles(kind === 'pdf' ? '.pdf,application/pdf' : 'image/*', kind !== 'pdf')
      return Promise.all(files.map(async f => ({ name: f.name, bytes: await bytesOf(f) })))
    },
    plansOcr: async () => { throw new Error('Reading the words on a page works in the desktop app. In the browser, type the steps in instead.') },
    plansCapture: async () => { throw new Error('web') }
  }
  return api
}
