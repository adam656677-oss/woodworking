// A scroll saw pattern at true size, with its facts and checks before cutting, and buttons to print it full size
// or save it for a laser (SVG) or CNC (DXF). Used by the pattern library and the pattern maker.
import { useState, type ReactNode } from 'react'
import { BLADE_SIZES, pickBlade } from '../blade'
import { checks, cutMinutes, inchText, stats, toDxf, toSvg, type Shape } from '../geometry'
import { PatternPages, ShapePreview } from './ShapeView'

export const hours = (min: number) => (min < 60 ? `about ${Math.max(5, Math.round(min / 5) * 5)} min` : `about ${(Math.round(min / 15) / 4).toString()} hr`)

/** The blade a pattern's stock wants by default. */
export const bladeFor = (t: number) => { const a = pickBlade(t, 'medium'); return 'error' in a ? '#5' : a.size }

/** A pattern at true size with its facts and checks, and buttons to print it or save it for a laser or CNC. */
export function ShapeSheet({ shape, name, fileId, thickness, controls }: { shape: Shape; name: string; fileId: string; thickness: number; controls?: ReactNode }) {
  const [thick, setThick] = useState(String(thickness))
  const [blade, setBlade] = useState<string>(bladeFor(thickness))
  const [printing, setPrinting] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)
  const t = Number(thick) > 0 ? Number(thick) : thickness
  const st = stats(shape)
  const list = checks(st, t, blade)
  const notes = [`${name}. ${st.insideCuts} inside cuts; ${inchText(t)} stock; ${blade} blade.`]
  const empty = !shape.outline.length
  const save = async (kind: 'svg' | 'dxf') => {
    const where = await window.aa?.exportShape(kind, kind === 'svg' ? toSvg(shape, name) : toDxf(shape), `${fileId}.${kind}`)
    setSaved(where ? `Saved to ${where}` : null)
  }
  if (printing) return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 print:hidden">
        <button onClick={() => setPrinting(false)} className="rounded border px-3 py-1 text-sm">← Back to the pattern</button>
        <button onClick={() => void window.aa?.print({ landscape: false })} className="rounded bg-amber-700 px-4 py-1.5 font-semibold text-white">Print</button>
        <span className="text-sm text-amber-900">Choose Actual size (100%) in the print box, then check the 1" square.</span>
      </div>
      <div className="print-area flex flex-col items-center gap-6 print:gap-0" data-testid="pattern-pages"><PatternPages s={shape} name={name} notes={notes} /></div>
    </div>
  )
  return (
    <div className="flex flex-wrap gap-6">
      {empty ? <div className="flex h-[380px] w-[380px] items-center justify-center rounded border border-dashed border-stone-300 bg-white p-4 text-center text-sm text-stone-500">Nothing to cut yet.</div> : <ShapePreview s={shape} size={380} label={`${name} pattern`} />}
      <div className="flex min-w-[18rem] flex-1 flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {controls}
          <label className="flex flex-col text-xs">Wood thickness (inches)<input aria-label="Wood thickness" value={thick} onChange={e => setThick(e.target.value)} className="w-28 rounded border border-stone-300 px-2 py-1 text-sm" /></label>
          <label className="flex flex-col text-xs">Blade<select aria-label="Blade" value={blade} onChange={e => setBlade(e.target.value)} className="rounded border border-stone-300 px-2 py-1 text-sm">{BLADE_SIZES.map(b => <option key={b}>{b}</option>)}</select></label>
        </div>
        {!empty && <section role="status" aria-label="Pattern facts" className="rounded bg-white p-3 text-sm shadow-sm">
          <p><b>{inchText(st.width)} × {inchText(st.height)}</b> · {st.insideCuts} inside cut{st.insideCuts === 1 ? '' : 's'} · {Math.round(st.cutLength)}" of cutting · {hours(cutMinutes(st, t))} at the saw</p>
          <ul aria-label="Check before cutting" className="mt-2 space-y-1">{list.map(c => <li key={c.text} className={c.ok ? 'text-stone-700' : 'font-semibold text-red-700'}>{c.ok ? '✓' : '⚠'} {c.text}</li>)}</ul>
        </section>}
        <div className="flex flex-wrap gap-2">
          <button disabled={empty} onClick={() => setPrinting(true)} className="rounded bg-amber-700 px-4 py-2 font-semibold text-white disabled:opacity-40">Print full size</button>
          <button disabled={empty} onClick={() => void save('svg')} className="rounded border px-3 py-2 text-sm disabled:opacity-40">Save SVG (laser)</button>
          <button disabled={empty} onClick={() => void save('dxf')} className="rounded border px-3 py-2 text-sm disabled:opacity-40">Save DXF (CNC)</button>
        </div>
        {saved && <p className="text-xs text-stone-600">{saved}</p>}
      </div>
    </div>
  )
}
