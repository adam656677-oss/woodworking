// Tree & wood ID: answer a few questions about a standing tree or a board (the key narrows the Library's woods
// down, asking the most useful question next), read photos of a tree's leaves, bark or fruit offline once the photo
// model is downloaded, and, with an API key, show the online helper photos of a tree or a board's end grain.
import { useEffect, useMemo, useState } from 'react'
import { SPECIES, type Species } from '../../library/species'
import { cleanError, smart, useSmart } from '../../smart/smartStore'
import { checkWoodAnswer, type WoodGuess } from '../../smart/wood'
import { thumbnail } from '../../tools/store'
import { answersInWords, fromTreeToBoard, nextQuestion, questionsFor, rank, type Answers, type Match, type Mode } from '../key'
import { photoIdBuilt } from '../photoId'
import { QUESTIONS, TELLS, type Q } from '../traits'
import { OfflinePhotoId } from './OfflinePhotoId'

const PHOTO_PARTS: Record<Mode, { id: string; label: string; tip: string }[]> = {
  tree: [
    { id: 'leaf', label: 'Leaf', tip: 'One leaf flat on your hand or the ground, top side up' },
    { id: 'bark', label: 'Bark', tip: 'The trunk at chest height, close enough to see texture' },
    { id: 'fruit or whole tree', label: 'Fruit or whole tree', tip: 'Seeds, nuts or cones, or the whole tree from a distance' }
  ],
  board: [
    { id: 'end grain', label: 'End grain', tip: 'Pare the end clean with a sharp knife, then a close-up in daylight' },
    { id: 'board face', label: 'Board face', tip: 'A freshly sanded or planed face in daylight' },
    { id: 'other side or bark', label: 'Other side or bark', tip: 'The edge, a quartersawn face, or bark left on a log' }
  ]
}

const SHORT: Record<Q, string> = { leaf: 'leaves', arrange: 'leaf pairs', edge: 'leaf edge', fruit: 'fruit', bark: 'bark', region: 'place', pores: 'pores', rays: 'rays', colour: 'colour', smell: 'smell', weight: 'weight', hardness: 'hardness' }

const PRIVACY = 'Pressing the button sends only these photos and your answers to Anthropic’s Claude service, using your API key (a few cents a request). Nothing is sent otherwise.'

function Swatch({ sp }: { sp: Species }) {
  return <span aria-hidden className="inline-block h-5 w-5 shrink-0 rounded border border-stone-300" style={{ background: sp.colour }} />
}

function PhotoSlot({ label, tip, photo, setPhoto }: { label: string; tip: string; photo?: string; setPhoto(p: string | undefined): void }) {
  const [err, setErr] = useState<string | null>(null)
  const pick = async (f?: File) => {
    if (!f) return
    try { setPhoto(await thumbnail(f, 1568)); setErr(null) } catch (x) { setErr(cleanError(x)) }
  }
  const input = (capture: boolean) => (
    <input aria-label={capture ? `Take a photo: ${label}` : `Choose a photo: ${label}`} type="file" accept="image/*,.heic,.heif" className="sr-only"
      {...(capture ? { capture: 'environment' as const } : {})}
      onChange={e => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; void pick(f) }} />
  )
  return (
    <div className="flex flex-col gap-1 rounded border bg-white p-2 text-sm">
      <b>{label}</b>
      <span className="text-xs text-stone-500">{tip}</span>
      {photo
        ? <div className="flex items-center gap-2"><img src={photo} alt={`${label} photo`} className="h-20 rounded border" /><button className="underline" onClick={() => setPhoto(undefined)}>Remove</button></div>
        : <div className="flex flex-wrap gap-2">
            <label className="cursor-pointer rounded border px-2 py-1 focus-within:ring-2 focus-within:ring-amber-600">📷 Take{input(true)}</label>
            <label className="cursor-pointer rounded border px-2 py-1 focus-within:ring-2 focus-within:ring-amber-600">Choose…{input(false)}</label>
          </div>}
      {err && <span role="alert" className="text-xs text-red-700">{err}</span>}
    </div>
  )
}

function WoodCard({ sp, mode, note, onLibrary }: { sp: Species; mode: Mode; note?: React.ReactNode; onLibrary(id: string): void }) {
  const [open, setOpen] = useState(false)
  return (
    <li className="rounded border bg-white p-2 text-sm">
      <div className="flex items-center gap-2">
        <Swatch sp={sp} /><b>{sp.name}</b>{note}
        <button className="ml-auto underline" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Less' : 'How to be sure'}</button>
      </div>
      {open && <div className="mt-1 flex flex-col gap-1 text-stone-700">
        <p>{TELLS[sp.id]}</p>
        {mode === 'tree' && <ul className="list-disc pl-5">{fromTreeToBoard(sp).map(l => <li key={l}>{l}</li>)}</ul>}
        <button className="self-start underline" onClick={() => onLibrary(sp.id)}>Library page</button>
      </div>}
    </li>
  )
}

export function Identify({ onLibrary }: { onLibrary(speciesId: string): void }) {
  const hasKey = useSmart(s => s.hasKey)
  useEffect(() => { if (hasKey === null) void smart.getState().refresh() }, [hasKey])
  const [mode, setModeRaw] = useState<Mode>('tree')
  const [answers, setAnswers] = useState<Answers>({})
  const [photos, setPhotos] = useState<Record<string, string | undefined>>({})
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [guesses, setGuesses] = useState<WoodGuess[] | null>(null)

  const setMode = (m: Mode) => { setModeRaw(m); setAnswers({}); setPhotos({}); setGuesses(null); setMsg(null); setSkipped([]); setFocus(null) }
  const answer = (q: Q, v: string | undefined) => setAnswers(a => {
    const next = { ...a, [q]: v }
    // A new leaf type can make the leaf-edge answers meaningless.
    if (q === 'leaf') for (const x of QUESTIONS) if (x.onlyIfLeaf && !(v && x.onlyIfLeaf.includes(v))) delete next[x.id]
    if (!v) delete next[q]
    return next
  })

  const ranked = useMemo(() => rank(mode, answers), [mode, answers])
  const fits = ranked.filter(m => m.misses.length === 0)
  // One answer off, but not the leaves or the end grain: those are too sure a sign to be wrong about.
  const close = ranked.filter(m => m.misses.length === 1 && m.misses[0] !== 'leaf' && m.misses[0] !== 'pores').slice(0, 4)
  const [skipped, setSkipped] = useState<Q[]>([])
  const [focus, setFocus] = useState<Q | null>(null)
  const next = useMemo(() => {
    const chosen = focus && !answers[focus] ? questionsFor(mode, answers).find(q => q.id === focus) : undefined
    return chosen ?? nextQuestion(mode, answers, skipped)
  }, [mode, answers, skipped, focus])
  const answered = questionsFor(mode, answers).filter(q => answers[q.id])
  const others = questionsFor(mode, answers).filter(q => !answers[q.id] && q.id !== next?.id)
  const photoList = PHOTO_PARTS[mode].filter(p => photos[p.id]).map(p => ({ part: p.id, image: photos[p.id]! }))

  const ask = async () => {
    setBusy(true); setMsg(null); setGuesses(null)
    try {
      const woods = (mode === 'tree' ? ranked.map(m => m.species) : SPECIES).map(s => s.name).join(', ')
      const r = checkWoodAnswer(await window.aa.smartAsk({ task: 'treeId', mode, photos: photoList, answers: answersInWords(mode, answers), woods }))
      if ('error' in r) setMsg(r.error); else setGuesses(r)
    } catch (e) { setMsg(cleanError(e)) } finally { setBusy(false) }
  }
  const missesOf = (id: string): Match | undefined => ranked.find(m => m.species.id === id)
  const label = (q: Q) => SHORT[q]

  return (
    <section aria-label="Tree and wood ID" className="flex max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="What did you find?" className="flex gap-2">
          {([['tree', '🌳 A standing tree'], ['board', '🪵 A board or log']] as const).map(([m, l]) => (
            <button key={m} role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
              className={`rounded-full border px-4 py-2 text-sm ${mode === m ? 'border-amber-700 bg-amber-100 font-semibold' : 'bg-white'}`}>{l}</button>
          ))}
        </div>
        {(answered.length > 0 || Object.values(photos).some(Boolean)) && <button className="ml-auto text-sm underline" onClick={() => { setAnswers({}); setPhotos({}); setGuesses(null); setSkipped([]); setFocus(null) }}>Start over</button>}
      </div>
      <p className="rounded bg-sky-50 p-2 text-sm text-sky-900">
        {mode === 'tree'
          ? 'Leaves, fruit and twigs tell trees apart best. Bark alone is often a guess, because it changes as a tree grows. Only woods that grow wild in North America are in the tree key.'
          : 'The end grain tells woods apart best: pare it clean with a sharp knife or razor and look with a 10× magnifier. Colour fades and darkens, so check a fresh cut.'}
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-3">
          {next ? (
            <fieldset aria-label="Next question" className="rounded-lg border-2 border-amber-600 bg-white p-3">
              <legend className="px-1 text-base font-semibold">{next.ask}</legend>
              <p className="mb-2 text-xs text-stone-600">{next.help}</p>
              <div className="flex flex-col gap-1">
                {next.options.map(o => (
                  <button key={o.value} onClick={() => answer(next.id, o.value)} className="rounded border px-3 py-2 text-left text-sm hover:bg-amber-50">
                    <b>{o.label}</b> <span className="text-stone-600">— {o.hint}</span>
                  </button>
                ))}
              </div>
              <button className="mt-2 text-sm underline" onClick={() => { setSkipped(s => [...s, next.id]); setFocus(null) }}>I can't tell, skip it</button>
            </fieldset>
          ) : (
            <p role="status" className="rounded-lg border-2 border-emerald-600 bg-emerald-50 p-3 text-sm">
              {fits.length === 1 ? 'That narrows it to one.' : fits.length === 0 ? 'Nothing fits every answer; the closest are listed. Check an answer you weren\'t sure of.' : 'The questions can\'t tell these apart. Use "How to be sure" on each, or ask the online helper with photos.'}
            </p>
          )}
          {answered.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold">Your answers</h3>
              <ul aria-label="Your answers" className="flex flex-col gap-1 text-sm">
                {answered.map(q => (
                  <li key={q.id} className="flex items-center gap-2">
                    <span className="text-stone-600">{q.ask}</span> <b>{q.options.find(o => o.value === answers[q.id])?.label}</b>
                    <button aria-label={`Change: ${q.ask}`} className="ml-auto underline" onClick={() => { answer(q.id, undefined); setSkipped(s => s.filter(x => x !== q.id)); setFocus(q.id) }}>Change</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {others.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer">Answer another question</summary>
              <div className="mt-1 flex flex-wrap gap-1">
                {others.map(q => <button key={q.id} className="rounded border bg-white px-2 py-1" onClick={() => { setSkipped(s => s.filter(x => x !== q.id)); setFocus(q.id) }}>{q.ask}</button>)}
              </div>
            </details>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="font-semibold">{answered.length ? `Fits your answers (${fits.length})` : `All the woods it could be (${fits.length})`}</h3>
          <ol aria-label="Best matches" className="flex flex-col gap-1">
            {fits.slice(0, 8).map(m => <WoodCard key={m.species.id} sp={m.species} mode={mode} onLibrary={onLibrary} />)}
          </ol>
          {fits.length > 8 && <p className="text-xs text-stone-500">…and {fits.length - 8} more. Answer the next question to narrow it down.</p>}
          {answered.length > 0 && close.length > 0 && <>
            <h3 className="mt-2 text-sm font-semibold">Close, one answer off</h3>
            <ol aria-label="Close matches" className="flex flex-col gap-1">
              {close.map(m => <WoodCard key={m.species.id} sp={m.species} mode={mode} onLibrary={onLibrary} note={<span className="text-xs text-stone-500">(all but the {label(m.misses[0])})</span>} />)}
            </ol>
          </>}
        </div>
      </div>

      <section aria-label="Photos" className="flex flex-col gap-2 rounded-lg border bg-stone-100 p-3">
        <h3 className="font-semibold">📷 Photos</h3>
        <p className="text-sm text-stone-600">Up to three photos. On a phone, 📷 Take opens the camera. {photoIdBuilt() ? 'Read them offline on this device, or with the online helper.' : "The online helper picks from the Library's woods and uses your answers too."}</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {PHOTO_PARTS[mode].map(p => <PhotoSlot key={p.id} label={p.label} tip={p.tip} photo={photos[p.id]} setPhoto={v => setPhotos(ph => ({ ...ph, [p.id]: v }))} />)}
        </div>
        <OfflinePhotoId mode={mode} photos={photoList.map(p => p.image)} answers={answers}
          card={(sp, note) => <WoodCard key={sp.id} sp={sp} mode={mode} onLibrary={onLibrary} note={note} />} />
        {hasKey ? <>
          <button disabled={!photoList.length || busy} onClick={() => void ask()} className="self-start rounded bg-amber-700 px-3 py-1 text-sm font-semibold text-white disabled:opacity-40">{busy ? 'Looking…' : 'Ask the online helper'}</button>
          <p className="text-xs text-stone-500">{PRIVACY}</p>
        </> : (
          <p className="rounded bg-amber-50 p-2 text-sm text-amber-900">{photoIdBuilt() && mode === 'tree' ? 'The online helper (for a second opinion) needs an Anthropic API key.' : 'Reading photos needs the online helper and an Anthropic API key.'} <button className="underline" onClick={() => smart.getState().set({ open: 'settings' })}>Add a key in Smart Helpers settings</button>. The questions above work without one.</p>
        )}
        {guesses && (
          <ol aria-label="Helper's guesses" className="flex flex-col gap-1">
            {guesses.map(g => {
              const m = missesOf(g.species.id)
              const fit = !m ? 'not in the tree key' : m.misses.length === 0 ? 'fits your answers' : `doesn't fit: ${m.misses.map(label).join(', ')}`
              return <WoodCard key={g.species.id} sp={g.species} mode={mode} onLibrary={onLibrary}
                note={<span className="text-xs text-stone-500">({g.sure}; {fit})</span>} />
            })}
          </ol>
        )}
        {guesses?.map(g => g.look && <p key={g.species.id} className="text-sm text-stone-700"><b>{g.species.name}:</b> {g.look}</p>)}
        {msg && <p role="alert" className="text-sm text-red-700">{msg}</p>}
      </section>
    </section>
  )
}
