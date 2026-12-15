import type { Progress } from '../kids/progress'
import type { Plan, TextLine } from '../plans/types'
import type { Wood } from '../model/types'
import type { SyncResult } from '../sync/core'

export type OpenedProject = {
  path: string
  text: string
  autosaveNewer: boolean
  autosaveText?: string
  backupPath: string
}

export type AaApi = {
  /** Add a problem in the page to the log file (text only). */
  logError?(report: { source: string; message: string; stack?: string }): void
  /** Open the folder holding the log files; false if it couldn't be opened. */
  openLogFolder?(): Promise<boolean>
  appInfo?(): Promise<{ version: string; electron: string; platform: string; logFolder: string }>
  openProject(): Promise<OpenedProject | null>
  saveProject(path: string, text: string): Promise<void>
  saveAs(text: string, suggestedName: string): Promise<string | null>
  writeAutosave(path: string | null, text: string): Promise<void>
  readUntitledAutosave(): Promise<string | null>
  /** Remove the autosave for a file (null: the untitled autosave). */
  deleteAutosave(path: string | null): Promise<void>
  exportCsv(text: string, suggestedName: string): Promise<string | null>
  /** Save a 3D file (OBJ also writes its .mtl beside it). Returns the path, or null when cancelled. */
  exportFile(ext: string, data: Uint8Array | string, suggestedName: string, mtl?: string): Promise<string | null>
  /** Pick a 3D model to bring in as a reference. */
  importModel(): Promise<{ name: string; bytes: Uint8Array } | null>
  /** The shop's stock on hand (shared by every project). */
  loadStock(): Promise<unknown>
  saveStock(items: unknown): Promise<void>
  /** Save a shape for a CNC (DXF) or laser/vinyl cutter (SVG); returns where, or null if cancelled. */
  exportShape(kind: 'dxf' | 'svg', text: string, suggestedName: string): Promise<string | null>
  /** Opens an allowed https link in the system browser. */
  openLink(url: string): Promise<boolean>
  /** The shop journal or inventory from the app's data folder (null if none yet). */
  /** The file's contents (or its last good copy when `damaged`); null data when there's no file yet. */
  loadData(name: 'journal' | 'inventory'): Promise<{ data: unknown; damaged: boolean }>
  saveData(name: 'journal' | 'inventory', data: unknown): Promise<void>
  /** A photo the page can't decode (iPhone HEIC) as a small JPEG data URL, or null. */
  photoThumbnail?(bytes: Uint8Array, max: number): Promise<string | null>
  /** Saves what printing would print as a PDF; the chosen path, or null. */
  savePdf(name: string): Promise<string | null>
  /** Saves a PNG picture (a data URL) where the user picks; the path, or null if cancelled. */
  savePng(name: string, dataUrl: string): Promise<string | null>
  /** Smart Helpers: whether a key is stored (never the key itself), and the model. */
  smartStatus(): Promise<{ hasKey: boolean; model: string; canStore: boolean }>
  smartSetKey(key: string | null): Promise<void>
  smartSetModel(model: string): Promise<void>
  /** One online helper request (only when the user presses its button); the helper's JSON answer, unchecked. */
  smartAsk(task: { task: 'photoPlan'; image: string; known: string; sketch?: boolean } | { task: 'woodId'; image: string } | { task: 'treeId'; mode: 'tree' | 'board'; photos: { part: string; image: string }[]; answers: string; woods: string } | { task: 'describe'; text: string; templates: string } | { task: 'chat'; text: string; design: string; templates: string; species: string; history: { from: 'user' | 'helper'; text: string }[] }): Promise<unknown>
  /** Backs up everything (app data and the projects folder) to a file the user picks. */
  backup(): Promise<{ path: string; files: number; skipped: string[] } | null>
  /** Restores from a backup file the user picks; replaced files are kept aside in a _before-restore folder. */
  restore(pin: string): Promise<{ files: number; keptUser: string | null; keptDocs: string | null } | null>
  /** Opens a folder a restore set replaced files aside in. */
  showFolder?(path: string): Promise<void>
  savePackage(name: string, pkg: import('../family/package').ProjectPackage): Promise<string | null>
  openPackage(): Promise<import('../family/package').ProjectPackage | null>
  /** Makes that PDF in a temporary folder and opens it in the system's PDF viewer to print; false if it couldn't. */
  printPdf(name: string): Promise<boolean>
  /** Print the page; landscape unless told otherwise. */
  print(opts?: { landscape?: boolean; edgeToEdge?: boolean }): Promise<void>
  /** Keep the display awake (Shop Mode). */
  keepAwake(on: boolean): Promise<void>
  loadUserWoods(): Promise<Wood[]>
  saveUserWoods(woods: Wood[]): Promise<void>
  setDirty(dirty: boolean): void
  setTitle(title: string): void
  onSaveRequest(cb: () => void): void
  closeAfterSave(saved: boolean): void
  kidsLoad(): Promise<{ progress: Progress; notice: string | null }>
  /** Saves progress to the child it belongs to (the one working now when not given). */
  kidsSave(p: Progress, profile?: string): Promise<void>
  kidsPinIsSet(): Promise<boolean>
  /** Rejects with 'PIN must be 4 digits' for anything else. */
  kidsSetPin(pin: string): Promise<void>
  kidsCheckPin(pin: string): Promise<boolean>
  kidsPinPath(): Promise<string>
  /** The children in the Kids' Workshop and who's working now. */
  kidsProfiles(): Promise<{ active: string; profiles: { id: string; name: string }[] }>
  kidsSwitch(id: string): Promise<void>
  /** Adds a child (parent PIN); their id, or null if the PIN was wrong. */
  kidsAddProfile(name: string, pin: string): Promise<string | null>
  kidsRemoveProfile(id: string, pin: string): Promise<boolean>
  /** Every child's progress (parent PIN), or null if the PIN was wrong. */
  kidsFamily(pin: string): Promise<{ id: string; name: string; progress: import('../kids/progress').Progress }[] | null>
  /** Opens a file picker; returns the saved photo's file name, or null if cancelled. */
  kidsAddPhoto(projectId: string, profile?: string): Promise<string | null>
  kidsPhotoUrl(name: string): Promise<string | null>
  plansList(): Promise<{ folder: string; plan: Plan | null; error?: string; notice?: string }[]>
  plansLoad(folder: string): Promise<{ plan: Plan; notice: string | null }>
  /** Makes the plan's folder (named after the plan) and returns the folder name. */
  plansCreate(plan: Plan): Promise<string>
  plansSave(folder: string, plan: Plan): Promise<void>
  /** Removes a plan folder; used when an import is cancelled. */
  plansDiscard(folder: string): Promise<void>
  /** Rename a plan's folder to follow its name; returns the folder name now in use. */
  plansRename(folder: string, name: string): Promise<string>
  plansAttachDesign(folder: string, aawText: string): Promise<void>
  /** File picker for an .aaw design; returns its text or null. */
  plansPickDesign(): Promise<string | null>
  plansReadDesign(folder: string): Promise<string | null>
  plansSavePage(folder: string, n: number, png: Uint8Array): Promise<string>
  plansFileUrl(folder: string, rel: string): Promise<string | null>
  plansAddPhoto(folder: string, id: string): Promise<string | null>
  plansPickImport(kind: 'pdf' | 'photos'): Promise<{ name: string; bytes: Uint8Array }[]>
  /** Read the text of a page picture (offline). */
  plansOcr(bytes: Uint8Array, page: number): Promise<TextLine[]>
  /** Open a web page once and save it as a PDF; rejects with 'web' on failure. */
  plansCapture(url: string): Promise<Uint8Array>
  /** Offline photo ID: whether its model is downloaded and kept on this device. */
  woodModelStatus?(): Promise<{ ready: boolean }>
  /** Download and keep the photo ID model (checked before it is kept); rejects with a plain-words message. */
  woodModelDownload?(): Promise<void>
  /** Download progress for woodModelDownload, in bytes. */
  onWoodModelProgress?(cb: (done: number, total: number) => void): void
  /** The kept model's bytes, or null when it isn't downloaded. */
  woodModelLoad?(): Promise<Uint8Array | null>
  /** Delete the kept model to free the space. */
  woodModelRemove?(): Promise<void>

  // ─── Sync: the computer shares its projects over home Wi-Fi; the iPad and phone join it ───
  /** Computer: whether sharing is on, its addresses, the six-digit join code and the joined devices. */
  shareStatus?(): Promise<ShareStatus>
  shareStart?(): Promise<ShareStatus>
  shareStop?(): Promise<ShareStatus>
  /** Shut a joined device out (it has to join again with a new code). */
  shareForget?(id: string): Promise<ShareStatus>
  /** A project file was changed by a device: its full path and new text. */
  onShareChanged?(cb: (path: string, text: string) => void): void
  /** iPad, phone, browser: which computer this device is joined to, and when it last synced. */
  syncStatus?(): Promise<DeviceSync>
  /** Join a computer with its address and the six-digit code it shows. Rejects with a plain-words message. */
  syncJoin?(address: string, code: string): Promise<DeviceSync>
  /** Sync now: projects new or changed on either side move across. */
  syncNow?(): Promise<SyncResult>
  syncLeave?(): Promise<void>
  /** The projects kept in sync on this device, newest first. */
  syncProjects?(): Promise<{ name: string; saved: number }[]>
  /** Open one of them (as openProject would). */
  syncOpen?(name: string): Promise<OpenedProject | null>
  /** The editor says which project file is open (null for none), so sync never swaps it out mid-work. */
  editing?(path: string | null): void
}

export type ShareStatus = {
  on: boolean
  addresses: string[]
  port: number
  code: string | null
  devices: { id: string; name: string; added: number; lastSeen: number | null }[]
  error: string | null
}
export type DeviceSync = { joined: false } | { joined: true; computer: string; address: string; device: string; lastSync: number | null }

declare global {
  interface Window {
    aa: AaApi
    /** Set by the web version (phone, tablet and browser), so text can say "this browser" instead of Windows. */
    aaWeb?: boolean
  }
}
