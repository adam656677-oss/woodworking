// The web version's storage: one IndexedDB store of keys and values in this browser (projects, autosaves, plans,
// the kids' progress, settings). Where IndexedDB isn't there (a private window on some phones, the tests), it
// falls back to memory for this visit.

export type Kv = {
  get<T = unknown>(key: string): Promise<T | undefined>
  set(key: string, value: unknown): Promise<void>
  del(key: string): Promise<void>
  /** Every key that starts with `prefix`, sorted. */
  keys(prefix?: string): Promise<string[]>
}

export function memoryKv(): Kv {
  const m = new Map<string, unknown>()
  return {
    get: async <T,>(k: string) => (m.has(k) ? structuredClone(m.get(k)) as T : undefined),
    set: async (k, v) => { m.set(k, structuredClone(v)) },
    del: async k => { m.delete(k) },
    keys: async (prefix = '') => [...m.keys()].filter(k => k.startsWith(prefix)).sort()
  }
}

export function indexedKv(name = 'aa-woodworking'): Kv {
  if (typeof indexedDB === 'undefined') return memoryKv()
  let db: Promise<IDBDatabase> | null = null
  const open = () => (db ??= new Promise((res, rej) => {
    const r = indexedDB.open(name, 1)
    r.onupgradeneeded = () => r.result.createObjectStore('kv')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  }))
  const run = async <T,>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> => {
    const d = await open()
    return new Promise<T>((res, rej) => {
      const tx = d.transaction('kv', mode)
      const req = f(tx.objectStore('kv'))
      tx.oncomplete = () => res(req.result as T)
      tx.onerror = () => rej(tx.error ?? new Error("This browser couldn't save. Its storage may be full."))
      tx.onabort = () => rej(tx.error ?? new Error("This browser couldn't save. Its storage may be full."))
    })
  }
  return {
    get: k => run('readonly', s => s.get(k)),
    set: async (k, v) => { await run('readwrite', s => s.put(v, k)) },
    del: async k => { await run('readwrite', s => s.delete(k)) },
    keys: async (prefix = '') => (await run<IDBValidKey[]>('readonly', s => s.getAllKeys())).map(String).filter(k => k.startsWith(prefix)).sort()
  }
}
