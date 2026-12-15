import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { SPECIES } from '../../src/library/species'
import { SCIENTIFIC, taxonNames } from '../../src/identify/scientific'
import { chances, cropBox, guessFromPhotos, LABELS, photoIdBuilt, toInput, vectorOf, type Labels } from '../../src/identify/photoId'
import { fetchModel } from '../../src/identify/model/download'
import { WOOD_MODEL, type WoodModelInfo } from '../../src/identify/model/info'
import { TREE_IDS } from '../../src/identify/traits'

const b64 = (v: number[]) => Buffer.from(new Float32Array(v).buffer).toString('base64')
/** Fake labels: each listed wood points along its own axis. */
const fake = (ids: string[], dim = 4): Labels => ({
  model: WOOD_MODEL.name || 'test', dim, scale: 100,
  woods: Object.fromEntries(ids.map((id, i) => [id, b64(Array.from({ length: dim }, (_, j) => (j === i ? 1 : 0)))]))
})
const axis = (i: number, dim = 4, k = 1) => new Float32Array(Array.from({ length: dim }, (_, j) => (j === i ? k : 0.1)))

describe('scientific names for the photo model', () => {
  it('cover every Library wood, each with a full taxonomy from kingdom to species', () => {
    for (const s of SPECIES) {
      expect(SCIENTIFIC[s.id]?.length, s.id).toBeGreaterThan(0)
      for (const t of taxonNames(s.id)) expect(t, s.id).toMatch(/^Plantae Tracheophyta (Magnoliopsida|Pinopsida) \w+ \w+ [A-Z][a-z]+ [a-z]+$/)
    }
    expect(Object.keys(SCIENTIFIC).every(id => SPECIES.some(s => s.id === id))).toBe(true)
    expect(taxonNames('white-oak')[0]).toBe('Plantae Tracheophyta Magnoliopsida Fagales Fagaceae Quercus alba')
  })
})

describe('preparing a photo', () => {
  it('scales the short side to the model size and takes the middle square', () => {
    expect(cropBox(400, 200, 100)).toEqual({ sx: 100, sy: 0, sw: 200, sh: 200, scale: 0.5 })
    expect(cropBox(224, 448, 224)).toMatchObject({ sx: 0, sy: 112, sw: 224, sh: 224 })
  })
  it('splits RGBA into three normalised colour planes', () => {
    const px = new Uint8ClampedArray([255, 0, 128, 255, 0, 255, 0, 255, 10, 20, 30, 255, 255, 255, 255, 255])
    const t = toInput(px, 2, [0.5, 0.5, 0.5], [0.5, 0.5, 0.5])
    expect(t.length).toBe(12)
    expect(t[0]).toBeCloseTo(1) // red of pixel 0
    expect(t[4 + 0]).toBeCloseTo(-1) // green of pixel 0
    expect(t[4 + 1]).toBeCloseTo(1) // green of pixel 1
    expect(t[8 + 3]).toBeCloseTo(1) // blue of pixel 3
    expect(() => toInput(px, 3)).toThrow()
  })
})

describe('matching photos to woods', () => {
  const ids = ['white-oak', 'red-oak', 'hard-maple', 'black-walnut']
  const L = fake(ids)
  it('decodes stored vectors', () => { expect([...vectorOf(L.woods['red-oak'])]).toEqual([0, 1, 0, 0]) })
  it('gives the closest wood the best chance, and the chances add up to 1', () => {
    const c = chances([axis(2)], ids, L)
    expect([...c.entries()].sort((a, b) => b[1] - a[1])[0][0]).toBe('hard-maple')
    expect([...c.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(1)
  })
  it('takes several photos together', () => {
    // One photo leans to white oak, the other is torn between oaks: together white oak wins.
    const c = chances([axis(0), new Float32Array([0.5, 0.5, 0, 0])], ids, L)
    expect(c.get('white-oak')!).toBeGreaterThan(c.get('red-oak')!)
  })
  it('ignores woods it has no vector for', () => { expect([...chances([axis(0)], ['white-oak', 'teak'], L).keys()]).toEqual(['white-oak']) })
  it('lets the answers count: a wood that misses the leaf answer drops', () => {
    const plain = guessFromPhotos([new Float32Array([1, 0, 0.99, 0])], 'tree', {}, L)
    expect(plain[0].species.id).toBe('white-oak')
    // Opposite leaves: maples have them, oaks don't.
    const g = guessFromPhotos([new Float32Array([1, 0, 0.99, 0])], 'tree', { leaf: 'simple', arrange: 'opposite' }, L)
    expect(g[0].species.id).toBe('hard-maple')
    expect(g.find(x => x.species.id === 'white-oak')!.misses).toBe(1)
    expect(g.length).toBeLessThanOrEqual(3)
  })
  it('says how sure it is', () => {
    const g = guessFromPhotos([axis(3, 4, 5)], 'tree', {}, L)
    expect(g[0]).toMatchObject({ sure: 'likely' })
    expect(g[0].chance).toBeGreaterThan(0.6)
  })
})

describe('the built-in labels', () => {
  it('match the model, and cover every tree when a model is built in', () => {
    if (!photoIdBuilt()) { expect(LABELS.woods).toEqual({}); return }
    for (const id of TREE_IDS) expect(LABELS.woods[id], id).toBeTruthy()
    expect(vectorOf(Object.values(LABELS.woods)[0]).length).toBe(LABELS.dim)
    expect(WOOD_MODEL.urls.every(u => u.startsWith('https://'))).toBe(true)
  })
})

describe('downloading the photo model', () => {
  const bytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])
  const info: WoodModelInfo = { ...WOOD_MODEL, name: 'test', urls: ['https://a.example/m.onnx', 'https://b.example/m.onnx'], bytes: 8, sha256: createHash('sha256').update(bytes).digest('hex') }
  const serve = (by: Record<string, Uint8Array | number>) => (async (url: string) => {
    const v = by[url]
    if (v === undefined) throw new TypeError('network')
    return typeof v === 'number' ? new Response('no', { status: v }) : new Response(v as Uint8Array<ArrayBuffer>)
  }) as unknown as typeof fetch

  it('keeps a file only when its size and fingerprint are right, and reports progress', async () => {
    const seen: number[] = []
    expect(await fetchModel(info, serve({ [info.urls[0]]: bytes }), d => seen.push(d))).toEqual(bytes)
    expect(seen.at(-1)).toBe(8)
  })
  it('tries the next address when one fails or gives the wrong file', async () => {
    expect(await fetchModel(info, serve({ [info.urls[0]]: 404, [info.urls[1]]: bytes }))).toEqual(bytes)
    expect(await fetchModel(info, serve({ [info.urls[1]]: bytes }))).toEqual(bytes)
    await expect(fetchModel(info, serve({ [info.urls[0]]: new Uint8Array(8) }))).rejects.toThrow("wasn't the right one")
  })
  it('says so plainly when it cannot', async () => {
    await expect(fetchModel(info, serve({}))).rejects.toThrow('internet connection')
    await expect(fetchModel(info, serve({ [info.urls[0]]: bytes.slice(0, 5) }))).rejects.toThrow('part way')
    await expect(fetchModel({ ...info, urls: [] }, serve({}))).rejects.toThrow('no photo ID')
  })
})
