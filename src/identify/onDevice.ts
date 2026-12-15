// Offline photo ID, the model half: load the downloaded BioCLIP picture model into ONNX Runtime (WebAssembly, the
// same on Windows, phones, tablets and browsers) and turn photos into the vectors photoId.ts compares. The
// runtime's own files ship inside the app, so nothing but the one-time model download ever needs the internet.
import * as ort from 'onnxruntime-web/wasm'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import mjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url'
import { WOOD_MODEL } from './model/info'
import { cropBox, toInput } from './photoId'

ort.env.wasm.wasmPaths = { wasm: wasmUrl, mjs: mjsUrl }
// One thread: more need a cross-origin-isolated page, which the app's file:// and phone builds can't promise.
ort.env.wasm.numThreads = 1

let session: Promise<ort.InferenceSession> | null = null

/** The model, loaded once per run of the app. Throws when it hasn't been downloaded. */
function load(): Promise<ort.InferenceSession> {
  session ??= (async () => {
    const bytes = await window.aa.woodModelLoad?.()
    if (!bytes) throw new Error('Download the photo ID first.')
    return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] })
  })()
  session.catch(() => { session = null })
  return session
}

/** Forget the loaded model (after it is removed). */
export const unload = () => { void session?.then(s => s.release()).catch(() => {}); session = null }

/** A photo (data URL) → the middle square at the model's size, as RGBA pixels. */
async function pixels(dataUrl: string, size: number): Promise<Uint8ClampedArray> {
  const img = new Image()
  img.src = dataUrl
  await img.decode()
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  const b = cropBox(img.naturalWidth, img.naturalHeight, size)
  g.drawImage(img, b.sx, b.sy, b.sw, b.sh, 0, 0, size, size)
  return g.getImageData(0, 0, size, size).data
}

/** Each photo's vector from the model. */
export async function embed(photos: string[]): Promise<Float32Array[]> {
  const s = await load()
  const size = WOOD_MODEL.size
  const out: Float32Array[] = []
  for (const p of photos) {
    const input = new ort.Tensor('float32', toInput(await pixels(p, size), size), [1, 3, size, size])
    const r = await s.run({ [s.inputNames[0]]: input })
    out.push(new Float32Array(r[s.outputNames[0]].data as Float32Array))
  }
  return out
}
