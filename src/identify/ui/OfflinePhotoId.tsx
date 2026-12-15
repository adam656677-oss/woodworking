// The offline photo ID panel: download the photo model once, then read leaf, bark and fruit photos on this device
// with no key and no internet. Boards keep the questions and the online helper: the model learned from photos of
// living plants, not of sawn lumber.
import { useEffect, useState } from 'react'
import type { Species } from '../../library/species'
import { cleanError } from '../../smart/smartStore'
import type { Answers, Mode } from '../key'
import { WOOD_MODEL } from '../model/info'
import { guessFromPhotos, photoIdBuilt, type PhotoGuess } from '../photoId'

const MB = (n: number) => Math.round(n / 1e6)

export function OfflinePhotoId({ mode, photos, answers, card }: {
  mode: Mode
  photos: string[]
  answers: Answers
  card(sp: Species, note: React.ReactNode): React.ReactNode
}) {
  const [ready, setReady] = useState<boolean | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [guesses, setGuesses] = useState<PhotoGuess[] | null>(null)
  const api = window.aa
  const supported = photoIdBuilt() && !!api.woodModelStatus

  useEffect(() => { if (supported) void api.woodModelStatus!().then(s => setReady(s.ready)).catch(() => setReady(false)) }, [supported, api])
  useEffect(() => { setGuesses(null) }, [mode, photos.join('|')])
  if (!supported) return null

  const download = async () => {
    setMsg(null); setProgress(0)
    api.onWoodModelProgress?.((d, t) => setProgress(t ? d / t : 0))
    try { await api.woodModelDownload!(); setReady(true) } catch (e) { setMsg(cleanError(e)) } finally { setProgress(null) }
  }
  const remove = async () => {
    const { unload } = await import('../onDevice')
    unload()
    await api.woodModelRemove?.()
    setReady(false); setGuesses(null)
  }
  const look = async () => {
    setBusy(true); setMsg(null); setGuesses(null)
    try {
      const { embed } = await import('../onDevice')
      setGuesses(guessFromPhotos(await embed(photos), mode, answers))
    } catch (e) { setMsg(cleanError(e)) } finally { setBusy(false) }
  }

  return (
    <div aria-label="Offline photo ID" role="group" className="flex flex-col gap-2 rounded border border-emerald-300 bg-emerald-50 p-2 text-sm">
      <b>🌿 Offline photo ID (no key needed)</b>
      {mode === 'board'
        ? <p className="text-stone-700">Offline photo ID reads trees: leaves, bark and fruit. For a board, use the questions above or the online helper.</p>
        : ready === null ? <p className="text-stone-500">Checking…</p>
        : !ready ? <>
          <p className="text-stone-700">Download it once (about {MB(WOOD_MODEL.bytes)} MB) and photos of leaves, bark and fruit are read right here on this device, even with no internet. It picks from the Library's trees and uses your answers too.</p>
          {progress === null
            ? <button onClick={() => void download()} className="self-start rounded bg-emerald-700 px-3 py-1 font-semibold text-white">Download photo ID ({MB(WOOD_MODEL.bytes)} MB)</button>
            : <div className="flex items-center gap-2"><progress aria-label="Download progress" max={1} value={progress} className="w-48" /><span>{Math.round(progress * 100)}%</span></div>}
        </> : <>
          <div className="flex flex-wrap items-center gap-2">
            <button disabled={!photos.length || busy} onClick={() => void look()} className="rounded bg-emerald-700 px-3 py-1 font-semibold text-white disabled:opacity-40">{busy ? 'Looking…' : 'Look at my photos'}</button>
            {!photos.length && <span className="text-stone-600">Add a photo above first.</span>}
            <button onClick={() => void remove()} className="ml-auto text-xs underline">Remove download</button>
          </div>
          <p className="text-xs text-stone-500">Read on this device; the photos aren't sent anywhere. Leaves and fruit are the surest; bark alone is often a guess.</p>
        </>}
      {guesses && (guesses.length
        ? <ol aria-label="Offline guesses" className="flex flex-col gap-1">
            {guesses.filter((g, i) => i === 0 || g.chance >= 0.05).map(g => card(g.species, <span className="text-xs text-stone-500">({g.sure}, {Math.round(g.chance * 100)}%{g.misses ? `; doesn't fit ${g.misses} answer${g.misses > 1 ? 's' : ''}` : ''})</span>))}
          </ol>
        : <p>No tree in the Library matched.</p>)}
      {msg && <p role="alert" className="text-red-700">{msg}</p>}
    </div>
  )
}
