// The pattern maker: a name in a chunky font joined on a bar (a classic scroll saw name sign), or a photo or
// drawing traced into a silhouette. Everything is traced on this computer; nothing is sent anywhere.
import { useEffect, useMemo, useState } from 'react'
import { thumbnail } from '../../tools/store'
import { empty, type Shape } from '../geometry'
import { maskFrom, otsu, traceMask } from '../trace'
import { ShapeSheet } from './ShapeSheet'

export type FontStyle = 'block' | 'serif' | 'script'
const FONTS: Record<FontStyle, [string, string]> = {
  block: ['Bold block letters', '900 {px}px "Arial Black", "Segoe UI Black", Impact, sans-serif'],
  serif: ['Bold serif', 'bold {px}px Georgia, "Times New Roman", serif'],
  script: ['Script', 'bold {px}px "Segoe Script", "Brush Script MT", "Lucida Handwriting", cursive']
}

type Raster = { mask: Uint8Array; w: number; h: number }

/** A name drawn in black on white, with a bar under the letters (so they come out in one piece) when asked. */
export function rasterName(text: string, style: FontStyle, bar: boolean): Raster | null {
  const px = 200
  const c = document.createElement('canvas')
  const g = c.getContext('2d')
  if (!g || !text.trim()) return null
  const font = FONTS[style][1].replace('{px}', String(px))
  g.font = font
  const m = g.measureText(text)
  const pad = Math.round(px * 0.3)
  c.width = Math.ceil(m.width + pad * 2)
  c.height = Math.ceil(px * 1.6)
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = '#000'; g.font = font; g.textBaseline = 'alphabetic'
  const base = Math.round(px * 1.15)
  g.fillText(text, pad, base)
  if (bar) {
    // The bar overlaps the bottom of every letter, and its ends are rounded.
    const top = base - px * 0.08, hgt = px * 0.28, r = hgt / 2, x0 = pad * 0.5, x1 = c.width - pad * 0.5
    g.beginPath(); g.moveTo(x0 + r, top); g.lineTo(x1 - r, top); g.arc(x1 - r, top + r, r, -Math.PI / 2, Math.PI / 2); g.lineTo(x0 + r, top + hgt); g.arc(x0 + r, top + r, r, Math.PI / 2, Math.PI * 1.5); g.fill()
  }
  const d = g.getImageData(0, 0, c.width, c.height).data
  const mask = new Uint8Array(c.width * c.height)
  for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4] < 128 ? 1 : 0
  return { mask, w: c.width, h: c.height }
}

/** A photo in shades of grey (transparent counts as white), at most `max` pixels on its long side. */
async function greyOf(dataUrl: string, max = 480): Promise<{ gray: Uint8Array; w: number; h: number }> {
  const img = await new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("That picture couldn't be opened.")); im.src = dataUrl })
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k))
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h)
  const d = g.getImageData(0, 0, w, h).data
  const gray = new Uint8Array(w * h)
  for (let i = 0; i < gray.length; i++) gray[i] = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2])
  return { gray, w, h }
}

const num = (s: string, lo: number, hi: number, dflt: number) => { const n = Number(s); return Number.isFinite(n) && n >= lo && n <= hi ? n : dflt }

export function PatternMaker() {
  const [mode, setMode] = useState<'name' | 'photo'>('name')
  return (
    <div className="flex max-w-5xl flex-col gap-4">
      <p className="text-sm text-stone-700">Make your own pattern: type a name for a name sign, or choose a photo or drawing to trace into a silhouette. Then check it, print it full size, or save it for a laser or CNC.</p>
      <div role="radiogroup" aria-label="Make a pattern from" className="flex gap-2">
        {([['name', 'A name or word'], ['photo', 'A photo or drawing']] as const).map(([k, l]) => (
          <button key={k} role="radio" aria-checked={mode === k} onClick={() => setMode(k)} className={`rounded-full border px-3 py-1 text-sm ${mode === k ? 'border-amber-700 bg-amber-700 text-white' : 'bg-white'}`}>{l}</button>
        ))}
      </div>
      {mode === 'name' ? <NameMaker /> : <PhotoMaker />}
    </div>
  )
}

function NameMaker() {
  const [text, setText] = useState('EMMA')
  const [style, setStyle] = useState<FontStyle>('block')
  const [bar, setBar] = useState(true)
  const [width, setWidth] = useState('12')
  const w = num(width, 2, 48, 12)
  const shape: Shape = useMemo(() => {
    const r = rasterName(text.slice(0, 24), style, bar)
    return r ? traceMask(r.mask, r.w, r.h, { width: w, minArea: 20 }) : empty()
  }, [text, style, bar, w])
  return (
    <section aria-label="Name sign" className="flex flex-col gap-2">
      <p className="text-xs text-stone-600">{bar ? 'The bar joins the letters so the sign is one piece. The middles of letters like O and A are inside cuts.' : 'Without a bar, each letter is its own piece (good for letters glued onto a board).'}</p>
      <ShapeSheet shape={shape} name={`Name sign: ${text}`} fileId={`name-${text.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase() || 'sign'}`} thickness={0.25} controls={<>
        <label className="flex flex-col text-xs">Name or word<input aria-label="Name or word" value={text} maxLength={24} onChange={e => setText(e.target.value)} className="w-40 rounded border border-stone-300 px-2 py-1 text-sm" /></label>
        <label className="flex flex-col text-xs">Letters<select aria-label="Letters" value={style} onChange={e => setStyle(e.target.value as FontStyle)} className="rounded border border-stone-300 px-2 py-1 text-sm">{(Object.keys(FONTS) as FontStyle[]).map(k => <option key={k} value={k}>{FONTS[k][0]}</option>)}</select></label>
        <label className="flex flex-col text-xs">Width (inches)<input aria-label="Width" value={width} onChange={e => setWidth(e.target.value)} className="w-20 rounded border border-stone-300 px-2 py-1 text-sm" /></label>
        <label className="flex items-center gap-1 self-end pb-1 text-xs"><input type="checkbox" checked={bar} onChange={e => setBar(e.target.checked)} />Join the letters with a bar</label>
      </>} />
    </section>
  )
}

function PhotoMaker() {
  const [photo, setPhoto] = useState<string | null>(null)
  const [grey, setGrey] = useState<{ gray: Uint8Array; w: number; h: number } | null>(null)
  const [cut, setCut] = useState(128)
  const [dark, setDark] = useState(true)
  const [width, setWidth] = useState('8')
  const [specks, setSpecks] = useState('2')
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    if (!photo) return
    let live = true
    greyOf(photo).then(g => { if (live) { setGrey(g); setCut(otsu(g.gray)); setErr(null) } }).catch(e => live && setErr((e as Error).message))
    return () => { live = false }
  }, [photo])
  const w = num(width, 1, 48, 8)
  const minArea = num(specks, 0, 400, 2) * 10
  const shape: Shape = useMemo(() => (grey ? traceMask(maskFrom(grey.gray, cut, dark), grey.w, grey.h, { width: w, minArea, smooth: 1 }) : empty()), [grey, cut, dark, w, minArea])
  return (
    <section aria-label="Trace a photo" className="flex flex-col gap-2">
      <p className="text-xs text-stone-600">Works best with a dark shape on a plain light background: a silhouette, a logo, a cookie-cutter outline, or a bold drawing in marker. Slide "Where to cut" until the preview looks right.</p>
      <div className="flex items-center gap-3">
        <label className="cursor-pointer rounded border bg-white px-3 py-1 text-sm focus-within:ring-2 focus-within:ring-amber-600">Choose a photo or drawing…<input aria-label="Photo to trace" type="file" accept="image/*" className="sr-only" onChange={async e => {
          const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''
          if (!f) return
          try { setPhoto(await thumbnail(f, 1200)) } catch (x) { setErr((x as Error).message) }
        }} /></label>
        {photo && <img src={photo} alt="Chosen picture" className="h-16 rounded border" />}
        {err && <span role="alert" className="text-sm text-red-700">{err}</span>}
      </div>
      <ShapeSheet shape={shape} name="Traced pattern" fileId="traced-pattern" thickness={0.5} controls={<>
        <label className="flex flex-col text-xs">The wood is<select aria-label="The wood is" value={dark ? 'dark' : 'light'} onChange={e => setDark(e.target.value === 'dark')} className="rounded border border-stone-300 px-2 py-1 text-sm"><option value="dark">The dark part</option><option value="light">The light part</option></select></label>
        <label className="flex flex-col text-xs">Where to cut ({cut})<input aria-label="Where to cut" type="range" min={1} max={254} value={cut} onChange={e => setCut(Number(e.target.value))} className="w-40" /></label>
        <label className="flex flex-col text-xs">Width (inches)<input aria-label="Width" value={width} onChange={e => setWidth(e.target.value)} className="w-20 rounded border border-stone-300 px-2 py-1 text-sm" /></label>
        <label className="flex flex-col text-xs">Leave out specks (size)<input aria-label="Leave out specks" value={specks} onChange={e => setSpecks(e.target.value)} className="w-20 rounded border border-stone-300 px-2 py-1 text-sm" /></label>
      </>} />
    </section>
  )
}
