// The modeling timeline along the bottom of the 3D view: one button per step, in order. Tap a step to change its
// numbers, roll the model back to it, or delete it; the design is rebuilt from that step on. Steps after the marker
// are rolled back (faded); a step that no longer works after an earlier change is red, with the reason.
import { useEffect, useState } from 'react'
import { formatInches } from '../../model/units'
import type { ModelStep, Project } from '../../model/types'
import { studio, useStudio } from '../../ui/store'
import { deleteStep, editStep, rollTo, stepLabel } from '../history'
import { parseSigned } from '../modelStore'

const KIND: Record<ModelStep['kind'], string> = { pull: 'Pull', cut: 'Cut', pushpull: 'Push/Pull', join: 'Join', subtract: 'Subtract', edits: 'Changes' }
// Big enough to tap on a phone; compact with a mouse.
const btn = 'min-h-[40px] shrink-0 rounded border border-stone-300 bg-white px-2 text-sm hover:bg-stone-100 disabled:opacity-40 [@media(pointer:fine)]:min-h-0 [@media(pointer:fine)]:py-1'

/** Runs a timeline change on the design (one undo step); returns why it failed, or null. */
function change(fn: (p: Project) => Project | { error: string }): string | null {
  let failed: string | null = null
  studio.getState().apply(p => { const r = fn(p); if ('error' in r) { failed = r.error; return p } return r })
  return failed
}

type Field = { key: string; label: string; value: string }
/** The numbers a step was made with, as the boxes show them. */
function fieldsOf(s: ModelStep): Field[] {
  const f = (n: number) => formatInches(n, { sixtyFourths: true })
  if (s.kind === 'pull') {
    const size: Field[] = s.profile.kind === 'rect'
      ? [{ key: 'w', label: 'Width', value: f(Math.abs(s.profile.b.x - s.profile.a.x)) }, { key: 'h', label: 'Height', value: f(Math.abs(s.profile.b.y - s.profile.a.y)) }]
      : s.profile.kind === 'circle' ? [{ key: 'r', label: 'Radius', value: f(s.profile.r) }] : []
    return [...size, { key: 'd', label: 'Distance', value: f(s.distance) }]
  }
  if (s.kind === 'cut') return [{ key: 'd', label: 'Depth', value: f(s.depth) }]
  if (s.kind === 'pushpull') return [{ key: 'd', label: 'Distance', value: f(s.distance) }]
  return []
}

/** The typed boxes back into a change to the step, or why they can't be used. */
function patchFrom(s: ModelStep, values: Record<string, string>): Partial<ModelStep> | string {
  const num = (k: string, label: string, positive: boolean): number | string => {
    const v = parseSigned(values[k] ?? '')
    if (v === null || v === 0 || (positive && v < 0)) return `Type the ${label.toLowerCase()} like 3/4 or 12-1/2`
    return v
  }
  if (s.kind === 'pull') {
    const d = num('d', 'Distance', false)
    if (typeof d === 'string') return d
    if (s.profile.kind === 'rect') {
      const w = num('w', 'Width', true), h = num('h', 'Height', true)
      if (typeof w === 'string') return w
      if (typeof h === 'string') return h
      const { a, b } = s.profile
      // The first corner stays put; the other moves out the same way it was drawn.
      const sx = b.x >= a.x ? 1 : -1, sy = b.y >= a.y ? 1 : -1
      return { distance: d, profile: { kind: 'rect', a, b: { x: a.x + sx * w, y: a.y + sy * h } } } as Partial<ModelStep>
    }
    if (s.profile.kind === 'circle') {
      const r = num('r', 'Radius', true)
      if (typeof r === 'string') return r
      return { distance: d, profile: { ...s.profile, r } } as Partial<ModelStep>
    }
    return { distance: d } as Partial<ModelStep>
  }
  if (s.kind === 'cut') { const d = num('d', 'Depth', true); return typeof d === 'string' ? d : ({ depth: d } as Partial<ModelStep>) }
  if (s.kind === 'pushpull') { const d = num('d', 'Distance', false); return typeof d === 'string' ? d : ({ distance: d } as Partial<ModelStep>) }
  return {}
}

function StepEditor({ step, index, onClose }: { step: ModelStep; index: number; onClose(): void }) {
  const project = useStudio(s => s.project)
  const h = project.history!
  const fields = fieldsOf(step)
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map(f => [f.key, f.value])))
  const [error, setError] = useState<string | null>(null)
  const problem = h.problems?.[step.id]
  const rolledBack = index >= h.marker
  useEffect(() => { setValues(Object.fromEntries(fieldsOf(step).map(f => [f.key, f.value]))); setError(null) }, [step.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = (patch: Partial<ModelStep>) => {
    const failed = change(p => editStep(p, step.id, patch))
    setError(failed)
  }
  return (
    <section role="dialog" aria-label={`Step ${index + 1}`} className="border-b border-stone-200 p-2">
      <div className="flex items-center gap-2">
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold" title={stepLabel(project, step)}>Step {index + 1}: {stepLabel(project, step)}</h3>
        {rolledBack && <span className="shrink-0 text-xs text-stone-500">(rolled back)</span>}
        <button type="button" className={btn} onClick={onClose}>Close</button>
      </div>
      {problem && <p role="alert" className="text-xs text-red-700">This step can't be done any more: {problem}. Change it or an earlier step, or delete it.</p>}
      <form className="mt-1 flex flex-wrap items-end gap-2" onSubmit={e => {
        e.preventDefault()
        const patch = patchFrom(step, values)
        if (typeof patch === 'string') { setError(patch); return }
        save(patch)
      }}>
        {fields.map(f => (
          <label key={f.key} className="flex flex-col text-xs font-semibold text-stone-600">{f.label}
            <input aria-label={f.label} inputMode="decimal" value={values[f.key] ?? ''} onChange={e => setValues(v => ({ ...v, [f.key]: e.target.value }))}
              className="w-24 rounded border border-stone-300 px-1 py-1 text-sm font-normal" />
          </label>
        ))}
        {step.kind === 'subtract' && <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={step.keepTool} onChange={e => save({ keepTool: e.target.checked } as Partial<ModelStep>)} />Keep the cutting part</label>}
        {fields.length > 0 && <button type="submit" className={`${btn} border-amber-800 bg-amber-100 font-semibold`}>Change it</button>}
        {step.kind === 'edits' && <p className="text-xs text-stone-600">Moves, sizes and joints made with the other tools. They are redone after the steps before them.</p>}
        <button type="button" className={btn} title="Show the model as it was right after this step; later steps wait, faded" onClick={() => setError(change(p => rollTo(p, index + 1)))}>Roll back to here</button>
        <button type="button" className={btn} onClick={() => { const failed = change(p => deleteStep(p, step.id)); if (failed) setError(failed); else onClose() }}>Delete step</button>
      </form>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </section>
  )
}

export function Timeline() {
  const project = useStudio(s => s.project)
  const h = project.history
  const [open, setOpen] = useState<string | null>(null)
  const steps = h?.steps ?? []
  const openIndex = steps.findIndex(s => s.id === open)
  return (
    <div role="region" aria-label="Timeline" className="absolute bottom-2 left-2 right-2 z-20 max-h-[50%] overflow-y-auto rounded-lg border border-amber-700/40 bg-white/95 shadow">
      {openIndex >= 0 && <StepEditor step={steps[openIndex]} index={openIndex} onClose={() => setOpen(null)} />}
      <div className="flex items-center gap-1 overflow-x-auto p-1">
        <span className="shrink-0 px-1 text-xs font-semibold text-stone-600">Timeline</span>
        {!steps.length && <span className="text-xs text-stone-500">Each step you model shows here. Tap one later to change it.</span>}
        {steps.length > 0 && <button type="button" className={btn} disabled={h!.marker === 0} title="Roll the model back to before the first step" onClick={() => change(p => rollTo(p, 0))}>Start</button>}
        {steps.map((s, i) => {
          const problem = h!.problems?.[s.id]
          const back = i >= h!.marker
          return (
            <button key={s.id} type="button" aria-pressed={open === s.id} title={problem ? `Can't be done: ${problem}` : stepLabel(project, s)}
              className={`${btn} max-w-[12rem] truncate aria-pressed:border-amber-800 aria-pressed:bg-amber-100 ${back ? 'opacity-50' : ''} ${problem ? 'border-red-600 text-red-700' : ''}`}
              onClick={() => setOpen(open === s.id ? null : s.id)}>
              {i + 1}. {KIND[s.kind]}{problem ? ' ⚠' : ''}
            </button>
          )
        })}
        {h && h.marker < steps.length && <button type="button" className={`${btn} font-semibold`} title="Bring back every step" onClick={() => change(p => rollTo(p, steps.length))}>Roll forward</button>}
      </div>
    </div>
  )
}
