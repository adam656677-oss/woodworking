// Scroll Saw studio: a six-level ladder of 32 projects, a pattern library the app draws at true size (with checks
// before cutting, and SVG/DXF for a laser or CNC), a blade helper, and lessons with safety.
import { useMemo, useState } from 'react'
import { studio, type Screen } from '../../ui/store'
import { BLADE_SIZES, DULL_SIGNS, pickBlade, TOOTH_TYPES, type Hardness, type Work } from '../blade'
import { LEVELS, PATTERN_SOURCES, SCROLL_LESSONS, SCROLL_PROJECTS, SCROLL_SAFETY, type ScrollProject } from '../data'
import { checks, cutMinutes, inchText, stats, toDxf, toSvg } from '../geometry'
import { clampParams, defaults, PATTERN_GROUPS, patternById, PATTERNS, type Pattern } from '../patterns'
import { PatternPages, ShapePreview } from './ShapeView'

type Tab = 'projects' | 'patterns' | 'blades' | 'lessons'
let backTo: Screen = 'home'
let startTab: Tab = 'projects'
export function openScrollStudio(from: Screen, tab: Tab = 'projects') { backTo = from; startTab = tab; studio.getState().goto('scroll') }

const openLink = (url: string) => void window.aa?.openLink?.(url)
const hours = (min: number) => (min < 60 ? `about ${Math.max(5, Math.round(min / 5) * 5)} min` : `about ${(Math.round(min / 15) / 4).toString()} hr`)

/** The blade a pattern's stock wants by default. */
const bladeFor = (t: number) => { const a = pickBlade(t, 'medium'); return 'error' in a ? '#5' : a.size }

export function ScrollStudio() {
  const [tab, setTab] = useState<Tab>(startTab)
  const [pattern, setPattern] = useState<string | null>(null)
  const [project, setProject] = useState<string | null>(null)
  const tabs: [Tab, string][] = [['projects', 'Projects by level'], ['patterns', 'Patterns'], ['blades', 'Blade helper'], ['lessons', 'Lessons and safety']]
  const go = (t: Tab) => { setTab(t); setPattern(null); setProject(null) }
  return (
    <main className="flex h-full flex-col bg-stone-50">
      <header className="flex items-center gap-4 border-b border-stone-300 bg-white px-4 py-2 print:hidden">
        <button className="rounded border px-3 py-1 text-sm hover:bg-stone-100" onClick={() => studio.getState().goto(backTo)}>← Back</button>
        <h1 className="text-xl font-bold">Scroll Saw</h1>
        <nav role="tablist" className="flex gap-1">
          {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(k)} className={`px-3 py-1 text-sm ${tab === k ? 'border-b-2 border-amber-700 font-semibold' : 'text-stone-600'}`}>{l}</button>)}
        </nav>
      </header>
      <div className="flex-1 overflow-auto p-6 print:overflow-visible print:p-0">
        {tab === 'projects' && (project ? <ProjectSheet p={SCROLL_PROJECTS.find(x => x.id === project)!} onBack={() => setProject(null)} onPattern={id => { setTab('patterns'); setPattern(id) }} /> : <Ladder onOpen={setProject} />)}
        {tab === 'patterns' && (pattern ? <PatternView pat={patternById(pattern)!} onBack={() => setPattern(null)} /> : <Library onOpen={setPattern} />)}
        {tab === 'blades' && <BladeHelper />}
        {tab === 'lessons' && <Lessons />}
      </div>
    </main>
  )
}

function Ladder({ onOpen }: { onOpen(id: string): void }) {
  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <p className="text-sm text-stone-700">Thirty-two projects in six levels, from a 20-minute practice sheet to pieces that take weeks. Start at level 1; each level adds new skills.</p>
      {LEVELS.map(l => (
        <section key={l.n} aria-label={`Level ${l.n}: ${l.name}`} className="rounded-lg bg-white p-4 shadow-sm">
          <h2 className="text-lg font-bold">Level {l.n}: {l.name} <span className="text-sm font-normal text-stone-500">· {l.time}</span></h2>
          <p className="text-xs text-stone-600">New skills: {l.skills}. Blade: {l.blade}.</p>
          <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {SCROLL_PROJECTS.filter(p => p.level === l.n).map(p => (
              <li key={p.id}><button onClick={() => onOpen(p.id)} className="flex w-full flex-col rounded border border-stone-200 p-2 text-left hover:border-amber-600 hover:bg-amber-50">
                <span className="text-sm font-semibold">{p.name}</span>
                <span className="text-xs text-stone-600">{p.who} · {p.time}{p.pattern ? ' · pattern in the app' : ''}</span>
              </button></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function ProjectSheet({ p, onBack, onPattern }: { p: ScrollProject; onBack(): void; onPattern(id: string): void }) {
  const blade = pickBlade(p.thickness, 'medium', 1, p.level >= 6 ? 'fine' : 'general')
  const pat = p.pattern ? patternById(p.pattern) : undefined
  return (
    <article aria-label={p.name} className="flex max-w-4xl flex-col gap-3">
      <button onClick={onBack} className="self-start text-sm text-amber-800 underline">← All projects</button>
      <h2 className="text-2xl font-bold">{p.name}</h2>
      <p className="text-sm text-stone-700">Level {p.level}: {LEVELS[p.level - 1].name} · {p.who} · {p.time}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded bg-white p-3 text-sm shadow-sm">
        <dt className="text-stone-600">Wood</dt><dd>{p.wood}</dd>
        <dt className="text-stone-600">Thickness</dt><dd>{inchText(p.thickness)}</dd>
        <dt className="text-stone-600">Blade</dt><dd>{'error' in blade ? blade.error : `${blade.size} ${blade.tooth.toLowerCase()} (${blade.range})`}</dd>
      </dl>
      {p.who !== 'Adults' && <p className="rounded bg-sky-50 px-3 py-2 text-sm text-sky-900">Kids: a grown-up checks the saw and watches the first cuts.</p>}
      <ol aria-label="Steps" className="list-decimal space-y-1 pl-6 text-sm">{p.steps.map(s => <li key={s}>{s}</li>)}</ol>
      {pat
        ? <div className="flex items-center gap-4"><ShapePreview s={pat.make(defaults(pat))} size={200} label={`${pat.name} pattern`} /><button onClick={() => onPattern(pat.id)} className="rounded bg-amber-700 px-4 py-2 font-semibold text-white">Open the pattern</button></div>
        : <div className="text-sm"><p className="mb-1">Free patterns for this project:</p><ul className="list-disc pl-6">{PATTERN_SOURCES.map(s => <li key={s.url}><button className="text-amber-800 underline" onClick={() => openLink(s.url)}>{s.name}</button> — {s.about}</li>)}</ul></div>}
    </article>
  )
}

function Library({ onOpen }: { onOpen(id: string): void }) {
  return (
    <div className="flex max-w-6xl flex-col gap-5">
      <p className="text-sm text-stone-700">The app draws these patterns, so you can change their sizes, check them before cutting, print them at true size, or save them for a laser or CNC. More free patterns: {PATTERN_SOURCES.map((s, i) => <span key={s.url}>{i ? ' and ' : ''}<button className="text-amber-800 underline" onClick={() => openLink(s.url)}>{s.name}</button></span>)}.</p>
      {PATTERN_GROUPS.map(g => {
        const list = PATTERNS.filter(p => p.group === g)
        if (!list.length) return null
        return (
          <section key={g} aria-label={g}>
            <h2 className="mb-2 text-lg font-bold">{g}</h2>
            <ul className="flex flex-wrap gap-3">
              {list.map(p => { const sh = p.make(defaults(p)), st = stats(sh); return (
                <li key={p.id}><button onClick={() => onOpen(p.id)} className="flex w-48 flex-col items-start gap-1 rounded border border-stone-200 bg-white p-2 text-left hover:border-amber-600">
                  <ShapePreview s={sh} size={170} label={`${p.name} pattern`} />
                  <span className="text-sm font-semibold">{p.name}</span>
                  <span className="text-xs text-stone-600">Level {p.level} · {st.insideCuts} inside cut{st.insideCuts === 1 ? '' : 's'} · {hours(cutMinutes(st, p.thickness))}</span>
                </button></li>) })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function PatternView({ pat, onBack }: { pat: Pattern; onBack(): void }) {
  const [raw, setRaw] = useState<Record<string, string>>(() => Object.fromEntries(pat.params.map(p => [p.key, String(p.value)])))
  const [thick, setThick] = useState(String(pat.thickness))
  const [blade, setBlade] = useState<string>(bladeFor(pat.thickness))
  const [printing, setPrinting] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)
  const values = clampParams(pat, Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Number(v)])))
  const key = JSON.stringify(values)
  const shape = useMemo(() => pat.make(JSON.parse(key) as Record<string, number>), [pat, key])
  const t = Number(thick) > 0 ? Number(thick) : pat.thickness
  const st = stats(shape)
  const list = checks(st, t, blade)
  const notes = [`${pat.name}. ${st.insideCuts} inside cuts; ${inchText(t)} stock; ${blade} blade.`]
  const save = async (kind: 'svg' | 'dxf') => {
    const where = await window.aa?.exportShape(kind, kind === 'svg' ? toSvg(shape, pat.name) : toDxf(shape), `${pat.id}.${kind}`)
    setSaved(where ? `Saved to ${where}` : null)
  }
  if (printing) return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 print:hidden">
        <button onClick={() => setPrinting(false)} className="rounded border px-3 py-1 text-sm">← Back to the pattern</button>
        <button onClick={() => void window.aa?.print({ landscape: false })} className="rounded bg-amber-700 px-4 py-1.5 font-semibold text-white">Print</button>
        <span className="text-sm text-amber-900">Choose Actual size (100%) in the print box, then check the 1" square.</span>
      </div>
      <div className="print-area flex flex-col items-center gap-6 print:gap-0" data-testid="pattern-pages"><PatternPages s={shape} name={pat.name} notes={notes} /></div>
    </div>
  )
  return (
    <article aria-label={pat.name} className="flex max-w-5xl flex-col gap-3">
      <button onClick={onBack} className="self-start text-sm text-amber-800 underline">← All patterns</button>
      <h2 className="text-2xl font-bold">{pat.name}</h2>
      <p className="text-sm text-stone-700">{pat.about}</p>
      <div className="flex flex-wrap gap-6">
        <ShapePreview s={shape} size={380} label={`${pat.name} pattern`} />
        <div className="flex min-w-[18rem] flex-1 flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {pat.params.map(p => <label key={p.key} className="flex flex-col text-xs">{p.label}{p.inches ? ' (inches)' : ''}<input aria-label={p.label} value={raw[p.key]} onChange={e => setRaw({ ...raw, [p.key]: e.target.value })} className="w-28 rounded border border-stone-300 px-2 py-1 text-sm" /></label>)}
            <label className="flex flex-col text-xs">Wood thickness (inches)<input aria-label="Wood thickness" value={thick} onChange={e => setThick(e.target.value)} className="w-28 rounded border border-stone-300 px-2 py-1 text-sm" /></label>
            <label className="flex flex-col text-xs">Blade<select aria-label="Blade" value={blade} onChange={e => setBlade(e.target.value)} className="rounded border border-stone-300 px-2 py-1 text-sm">{BLADE_SIZES.map(b => <option key={b}>{b}</option>)}</select></label>
          </div>
          <section role="status" aria-label="Pattern facts" className="rounded bg-white p-3 text-sm shadow-sm">
            <p><b>{inchText(st.width)} × {inchText(st.height)}</b> · {st.insideCuts} inside cut{st.insideCuts === 1 ? '' : 's'} · {Math.round(st.cutLength)}" of cutting · {hours(cutMinutes(st, t))} at the saw</p>
            <ul aria-label="Check before cutting" className="mt-2 space-y-1">{list.map(c => <li key={c.text} className={c.ok ? 'text-stone-700' : 'font-semibold text-red-700'}>{c.ok ? '✓' : '⚠'} {c.text}</li>)}</ul>
          </section>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setPrinting(true)} className="rounded bg-amber-700 px-4 py-2 font-semibold text-white">Print full size</button>
            <button onClick={() => void save('svg')} className="rounded border px-3 py-2 text-sm">Save SVG (laser)</button>
            <button onClick={() => void save('dxf')} className="rounded border px-3 py-2 text-sm">Save DXF (CNC)</button>
          </div>
          {saved && <p className="text-xs text-stone-600">{saved}</p>}
        </div>
      </div>
    </article>
  )
}

function BladeHelper() {
  const [t, setT] = useState('3/4')
  const [hard, setHard] = useState<Hardness>('medium')
  const [stack, setStack] = useState('1')
  const [work, setWork] = useState<Work>('general')
  const thick = (() => { const m = t.trim().match(/^(\d+)?\s*-?\s*(?:(\d+)\/(\d+))?$/); if (!m || (!m[1] && !m[2])) return Number(t); return (Number(m[1] ?? 0)) + (m[2] ? Number(m[2]) / Number(m[3]) : 0) })()
  const a = pickBlade(thick, hard, Math.round(Number(stack)), work)
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col text-xs">Wood thickness (inches)<input aria-label="Wood thickness" value={t} onChange={e => setT(e.target.value)} className="w-28 rounded border border-stone-300 px-2 py-1 text-sm" /></label>
        <label className="flex flex-col text-xs">How hard<select aria-label="How hard" value={hard} onChange={e => setHard(e.target.value as Hardness)} className="rounded border border-stone-300 px-2 py-1 text-sm"><option value="soft">Soft (pine, basswood, plywood)</option><option value="medium">Medium hard (cherry, walnut, maple)</option><option value="hard">Very hard (oak, hickory, exotics)</option></select></label>
        <label className="flex flex-col text-xs">Pieces in the stack<input aria-label="Pieces in the stack" value={stack} onChange={e => setStack(e.target.value)} className="w-20 rounded border border-stone-300 px-2 py-1 text-sm" /></label>
        <label className="flex flex-col text-xs">The work<select aria-label="The work" value={work} onChange={e => setWork(e.target.value as Work)} className="rounded border border-stone-300 px-2 py-1 text-sm"><option value="general">General cutting</option><option value="fine">Fine detail and tight turns</option><option value="portrait">Portrait fretwork</option><option value="fast">Fast, rough cuts</option></select></label>
      </div>
      <section role="status" aria-label="Blade to use" className="rounded-lg bg-white p-4 text-sm shadow-sm">
        {'error' in a ? <p className="text-red-700">{a.error}</p> : <>
          <p className="text-lg font-bold">{a.size} {a.tooth.toLowerCase()} blade</p>
          <ul className="mt-1 list-disc pl-5 text-stone-700">{a.why.map(w => <li key={w}>{w}</li>)}</ul>
        </>}
      </section>
      <section aria-label="Tooth types"><h2 className="mb-1 font-bold">Tooth types</h2><dl className="space-y-1 text-sm">{TOOTH_TYPES.map(x => <div key={x.name}><dt className="inline font-semibold">{x.name}: </dt><dd className="inline text-stone-700">{x.about}</dd></div>)}</dl></section>
      <section aria-label="Signs of a dull blade"><h2 className="mb-1 font-bold">Time for a new blade when…</h2><ul className="list-disc pl-5 text-sm">{DULL_SIGNS.map(x => <li key={x}>{x}</li>)}</ul></section>
      <p className="text-xs text-stone-500">From blade makers' charts and Scroll Sawer's blade guide. Blade numbers vary a little by brand.</p>
    </div>
  )
}

function Lessons() {
  return (
    <div className="flex max-w-5xl flex-col gap-4">
      <section aria-label="Safety" className="rounded-lg border border-red-200 bg-red-50 p-4">
        <h2 className="mb-1 font-bold text-red-900">Safety first</h2>
        <ul className="list-disc pl-5 text-sm text-red-900">{SCROLL_SAFETY.map(s => <li key={s}>{s}</li>)}</ul>
      </section>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {SCROLL_LESSONS.map(l => <li key={l.id} className="rounded-lg bg-white p-4 shadow-sm"><h3 className="font-bold">{l.title}</h3><ol className="mt-1 list-decimal pl-5 text-sm">{l.steps.map(s => <li key={s}>{s}</li>)}</ol></li>)}
      </ul>
    </div>
  )
}
