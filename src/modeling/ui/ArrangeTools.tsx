// The Custom bar's Arrange tools for the selected parts: Mirror copy, Pattern (a row of copies) and Fillet (round the edges).
import { useState } from 'react'
import type { Axis } from '../../model/geometry'
import { studio, useStudio } from '../../ui/store'
import { evenStep, filletEdges, mirrorCopy, patternCopies } from '../arrange'
import { parseSigned } from '../modelStore'

type Panel = 'mirror' | 'pattern' | 'fillet' | null
const AXIS_NAMES: { id: Axis; label: string }[] = [
  { id: 'x', label: 'Left ↔ right' }, { id: 'y', label: 'Front ↔ back' }, { id: 'z', label: 'Up ↔ down' }
]
const SIZES = [0.125, 0.25, 0.375, 0.5]
const SIZE_TEXT: Record<number, string> = { 0.125: '1/8"', 0.25: '1/4"', 0.375: '3/8"', 0.5: '1/2"' }

export function ArrangeTools({ btn }: { btn: string }) {
  const count = useStudio(s => s.selection.length)
  const [panel, setPanel] = useState<Panel>(null)
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null)
  const [axis, setAxis] = useState<Axis>('x')
  const [n, setN] = useState('4')
  const [how, setHow] = useState<'apart' | 'spread'>('apart')
  const [dist, setDist] = useState('6')
  const [size, setSize] = useState(0.25)
  const [shape, setShape] = useState<'roundover' | 'chamfer'>('roundover')
  const [which, setWhich] = useState<'top' | 'all'>('top')

  const open = (p: Panel) => { setPanel(cur => (cur === p ? null : p)); setNote(null) }
  /** Runs one change on the selection; the new parts end up selected so the next tool works on them. */
  const run = (fn: (p: ReturnType<typeof studio.getState>['project'], ids: string[]) => { project: typeof p; ids?: string[]; msg: string } | { error: string }) => {
    const ids = studio.getState().selection
    let out: { text: string; error?: boolean } = { text: '' }
    let pick: string[] | undefined
    studio.getState().apply(p => {
      const r = fn(p, ids)
      if ('error' in r) { out = { text: r.error, error: true }; return p }
      out = { text: r.msg }; pick = r.ids
      return r.project
    })
    if (pick?.length) studio.getState().select(pick)
    setNote(out)
  }

  const axisSelect = (
    <label className="flex items-center gap-1">Direction
      <select aria-label="Direction" value={axis} onChange={e => setAxis(e.target.value as Axis)} className="rounded border border-stone-300 px-1 py-0.5">
        {AXIS_NAMES.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
      </select>
    </label>
  )

  return (
    <>
      <span role="group" aria-label="Arrange" className="flex flex-wrap items-center gap-1 border-l border-stone-300 pl-2">
        <button type="button" className={btn} disabled={!count} aria-pressed={panel === 'mirror'} title="Make a flipped copy of the selected parts across the middle of the design (the right side from the left)" onClick={() => open('mirror')}>Mirror copy…</button>
        <button type="button" className={btn} disabled={!count} aria-pressed={panel === 'pattern'} title="Repeat the selected parts in a row: slats, spindles, shelf supports" onClick={() => open('pattern')}>Pattern…</button>
        <button type="button" className={btn} disabled={!count} aria-pressed={panel === 'fillet'} title="Round or chamfer the edges of the selected parts (a router profile)" onClick={() => open('fillet')}>Fillet…</button>
      </span>
      {panel && (
        <div role="group" aria-label={panel === 'mirror' ? 'Mirror copy' : panel === 'pattern' ? 'Pattern' : 'Fillet'} className="flex w-full flex-wrap items-center gap-2 rounded bg-amber-50 px-2 py-1 text-sm">
          <span className="text-xs text-stone-600">{count} part{count === 1 ? '' : 's'} picked.</span>
          {panel === 'mirror' && <>
            {axisSelect}
            <button type="button" className={btn} onClick={() => run((p, ids) => { const r = mirrorCopy(p, ids, axis); return 'error' in r ? r : { ...r, msg: `Mirrored ${r.ids.length} part${r.ids.length === 1 ? '' : 's'} across the middle.` } })}>Make the mirror copy</button>
          </>}
          {panel === 'pattern' && <>
            {axisSelect}
            <label className="flex items-center gap-1">How many in all
              <input aria-label="How many in all" value={n} onChange={e => setN(e.target.value)} className="w-12 rounded border border-stone-300 px-1 py-0.5" inputMode="numeric" />
            </label>
            <select aria-label="Spacing" value={how} onChange={e => setHow(e.target.value as 'apart' | 'spread')} className="rounded border border-stone-300 px-1 py-0.5">
              <option value="apart">apart (centre to centre)</option>
              <option value="spread">spread evenly over</option>
            </select>
            <input aria-label="Distance" value={dist} onChange={e => setDist(e.target.value)} className="w-20 rounded border border-stone-300 px-1 py-0.5" />
            <button type="button" className={btn} onClick={() => run((p, ids) => {
              const k = Number(n), d = parseSigned(dist)
              if (d === null) return { error: 'Type a distance, like 4-1/2' }
              const r = patternCopies(p, ids, axis, k, how === 'apart' ? d : evenStep(k, d))
              return 'error' in r ? r : { ...r, msg: `${k} in a row.` }
            })}>Make the copies</button>
          </>}
          {panel === 'fillet' && <>
            <select aria-label="Shape" value={shape} onChange={e => setShape(e.target.value as 'roundover' | 'chamfer')} className="rounded border border-stone-300 px-1 py-0.5">
              <option value="roundover">Round over</option><option value="chamfer">Chamfer</option>
            </select>
            <select aria-label="Size" value={size} onChange={e => setSize(Number(e.target.value))} className="rounded border border-stone-300 px-1 py-0.5">
              {SIZES.map(v => <option key={v} value={v}>{SIZE_TEXT[v]}</option>)}
            </select>
            <select aria-label="Edges" value={which} onChange={e => setWhich(e.target.value as 'top' | 'all')} className="rounded border border-stone-300 px-1 py-0.5">
              <option value="top">top edges</option><option value="all">top and bottom edges</option>
            </select>
            <button type="button" className={btn} onClick={() => run((p, ids) => {
              const r = filletEdges(p, ids, size, which, shape)
              if ('error' in r) return r
              if (!r.done) return { error: r.skipped.join('; ') || 'Nothing to round' }
              return { project: r.project, msg: `Rounded ${r.done} part${r.done === 1 ? '' : 's'}.${r.skipped.length ? ` Skipped: ${r.skipped.join('; ')}` : ''} It shows in the cut list notes.` }
            })}>Shape the edges</button>
          </>}
          {note && <span role="status" aria-label="Arrange result" className={note.error ? 'text-red-700' : 'text-stone-700'}>{note.text}</span>}
        </div>
      )}
    </>
  )
}
