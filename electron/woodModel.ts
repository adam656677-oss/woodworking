// The offline photo ID model on Windows: downloaded once into <userData>/wood-id, checked, then read from disk.
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { modelFile, WOOD_MODEL, type WoodModelInfo } from '../src/identify/model/info'
import { fetchModel, type Progress } from '../src/identify/model/download'

export const modelDir = (userData: string) => join(userData, 'wood-id')

export async function modelReady(userData: string, info: WoodModelInfo = WOOD_MODEL): Promise<boolean> {
  if (!info.name) return false
  try { return (await stat(join(modelDir(userData), modelFile(info)))).size === info.bytes } catch { return false }
}

export async function downloadModel(userData: string, progress?: Progress, info: WoodModelInfo = WOOD_MODEL, fetchFn: typeof fetch = fetch): Promise<void> {
  const bytes = await fetchModel(info, fetchFn, progress)
  const dir = modelDir(userData)
  await mkdir(dir, { recursive: true })
  const path = join(dir, modelFile(info))
  await writeFile(`${path}.part`, bytes)
  await rename(`${path}.part`, path)
}

export async function loadModel(userData: string, info: WoodModelInfo = WOOD_MODEL): Promise<Uint8Array | null> {
  if (!(await modelReady(userData, info))) return null
  return new Uint8Array(await readFile(join(modelDir(userData), modelFile(info))))
}

export const removeModel = (userData: string) => rm(modelDir(userData), { recursive: true, force: true })
