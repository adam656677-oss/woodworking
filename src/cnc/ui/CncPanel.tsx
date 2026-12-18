// The CNC part of the Export dialog: bit and speed settings, a picture of each sheet's toolpaths, and a G-code
// file for each sheet.
import { useEffect, useMemo, useState } from 'react'
import { formatInches, parseInches } from '../../model/units'
import type { Project } from '../../model/types'
import { gcode } from '../gcode'
import { PREVIEW_KEY, previewSvg } from '../preview'
import { CNC_DEFAULTS, cncPlan, type CncSettings } from '../toolpaths'

const KEY = 'aa.cnc.settings'
function loadSettings(): CncSettings {
  try { return { ...CNC_DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<CncSettings>) } } catch { return CNC_DEFAULTS }
}

/** A size box that takes inches the usual ways (1/4, 0.25, 3/4"), keeping the last good value. */
function Size({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const [text, setText] = useState(formatInches(value))
  const [bad, setBad] = useState(false)
  useEffect(() => { setText(formatInches(value)) }, [value])
  return <label className="flex flex-col gap-0.5 text-xs">{label}
    <input aria-label={label} value={text} aria-invalid={bad} className="w-24 rounded border border-stone-300 px-1 py-0.5 text-sm aria-invalid:border-red-600"
      onChange={e => setText(e.target.value)}
      onBlur={() => { const r = parseInches(text); setBad(!r.ok); if (r.ok) onChange(r.value) }} />
  </label>
}
function Num({ label, value, onChange, min = 1 }: { label: string; value: number; onChange: (v: number) => void; min?: number }) {
  return <label className="flex flex-col gap-0.5 text-xs">{label}
    <input aria-label={label} type="number" min={min} value={value} className="w-24 rounded border border-stone-300 px-1 py-0.5 text-sm"
      onChange={e => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= min) onChange(v) }} />
  </label>
}

export function CncPanel({ project, ids }: { project: Project; ids?: string[] }) {
  const [s, setS] = useState<CncSettings>(loadSettings)
  const [sheet, setSheet] = useState(0)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const set = (patch: Partial<CncSettings>) => setS(old => { const next = { ...old, ...patch }; try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private window */ } return next })
  const plan = useMemo(() => cncPlan(project, s, ids), [project, s, ids])
  const at = Math.min(sheet, Math.max(0, plan.sheets.length - 1))
  const current = plan.sheets[at]
  const svg = useMemo(() => (current ? previewSvg(current) : ''), [current])
  const save = async () => {
    if (!current) return
    setBusy(true)
    try {
      const of = plan.sheets.length
      const name = of > 1 ? `${project.name} - sheet ${at + 1} of ${of}` : project.name
      const path = await window.aa.exportFile('nc', gcode(current, s, project.name, at + 1, of), name)
      if (path) setMsg(`Saved sheet ${at + 1} to ${path.split(/[\\/]/).pop()}`)
    } catch (e) { setMsg(`That couldn't be saved: ${(e as Error).message}`) }
    setBusy(false)
  }
  return <section aria-label="CNC toolpaths" className="flex flex-col gap-2">
    <p className="text-xs text-stone-600">G-code in inches for a CNC router. Set zero at the front-left corner of the sheet, on top of the sheet. Parts are held in by small tabs; cut them free and sand them flush.</p>
    <div className="flex flex-wrap gap-2">
      <Size label="Bit (flat end mill)" value={s.bit} onChange={bit => set({ bit })} />
      <Size label="Depth per pass" value={s.passDepth} onChange={passDepth => set({ passDepth })} />
      <Num label="Feed (in/min)" value={s.feed} onChange={feed => set({ feed })} />
      <Num label="Plunge (in/min)" value={s.plunge} onChange={plunge => set({ plunge })} />
      <Num label="Spindle (RPM)" value={s.rpm} onChange={rpm => set({ rpm })} min={0} />
      <Size label="Sheet width" value={s.sheetWidth} onChange={sheetWidth => set({ sheetWidth })} />
      <Size label="Sheet length" value={s.sheetLength} onChange={sheetLength => set({ sheetLength })} />
      <label className="flex items-center gap-1 self-end text-sm"><input type="checkbox" checked={s.tabs} onChange={e => set({ tabs: e.target.checked })} />Tabs</label>
    </div>
    {current ? <>
      <div className="flex items-center justify-between text-sm">
        <button type="button" aria-label="Previous sheet" disabled={at === 0} onClick={() => setSheet(at - 1)} className="rounded px-2 hover:bg-stone-100 disabled:opacity-30">◀</button>
        <span role="status">Sheet {at + 1} of {plan.sheets.length}: {current.material}, {formatInches(current.thickness)} thick, {current.parts.length} part{current.parts.length === 1 ? '' : 's'}</span>
        <button type="button" aria-label="Next sheet" disabled={at >= plan.sheets.length - 1} onClick={() => setSheet(at + 1)} className="rounded px-2 hover:bg-stone-100 disabled:opacity-30">▶</button>
      </div>
      <div data-testid="cnc-preview" className="rounded border border-stone-200" dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="flex flex-wrap gap-3 text-xs">{PREVIEW_KEY.map(([label, color]) => <span key={label} className="flex items-center gap-1"><span className="inline-block h-2 w-3" style={{ background: color }} />{label}</span>)}</p>
    </> : <p role="status" className="text-sm text-stone-600">No parts can be cut on a sheet.</p>}
    {(plan.skipped.length > 0 || plan.notes.length > 0) && <ul aria-label="Not cut by the machine" className="max-h-28 list-disc overflow-y-auto pl-5 text-xs text-amber-900">
      {plan.skipped.map(k => <li key={`s-${k.name}-${k.why}`}>{k.name} is left out: {k.why}.</li>)}
      {plan.notes.map(n => <li key={n}>{n}</li>)}
    </ul>}
    {msg && <p role="status" className="text-sm text-green-800">{msg}</p>}
    <div className="flex justify-end">
      <button type="button" onClick={() => void save()} disabled={busy || !current} className="rounded bg-amber-700 px-4 py-1 font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : `Save sheet ${at + 1} G-code…`}</button>
    </div>
  </section>
}
