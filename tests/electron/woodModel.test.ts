import { createHash } from 'node:crypto'
import { mkdtemp, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { downloadModel, loadModel, modelReady, removeModel } from '../../electron/woodModel'
import { WOOD_MODEL, type WoodModelInfo } from '../../src/identify/model/info'

describe('the photo model on Windows', () => {
  it('downloads once into the app data folder, loads from there, and can be removed', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'aa-wood-'))
    const bytes = new Uint8Array(1000).map((_, i) => i % 251)
    const info: WoodModelInfo = { ...WOOD_MODEL, name: 't1', urls: ['https://x.example/m'], bytes: 1000, sha256: createHash('sha256').update(bytes).digest('hex') }
    const fetchFn = (async () => new Response(bytes as Uint8Array<ArrayBuffer>)) as unknown as typeof fetch
    expect(await modelReady(dir, info)).toBe(false)
    expect(await loadModel(dir, info)).toBeNull()
    await downloadModel(dir, undefined, info, fetchFn)
    expect(await modelReady(dir, info)).toBe(true)
    expect(await loadModel(dir, info)).toEqual(bytes)
    expect(await readdir(join(dir, 'wood-id'))).toEqual(['wood-id-t1.onnx'])
    await removeModel(dir)
    expect(await modelReady(dir, info)).toBe(false)
  })
  it('keeps nothing when the download is wrong', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'aa-wood-'))
    const info: WoodModelInfo = { ...WOOD_MODEL, name: 't2', urls: ['https://x.example/m'], bytes: 4, sha256: '00' }
    await expect(downloadModel(dir, undefined, info, (async () => new Response(new Uint8Array(4))) as unknown as typeof fetch)).rejects.toThrow()
    expect(await modelReady(dir, info)).toBe(false)
  })
})
