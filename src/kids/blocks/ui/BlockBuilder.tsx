// The kids' Block Builder: stack blocks on a baseplate, paint them, then turn the build into real wood parts and steps.
import { useEffect, useState } from 'react'
import { HelpButton } from '../../../help/ui/HelpButton'
import { studio, useStudio } from '../../../ui/store'
import { COLORS, KINDS, type BlockColor, type BlockKind } from '../blocks'
import { STARTERS } from '../starters'
import { BlockScene } from './BlockScene'
import { BuildCards, BuildSteps } from './BuildSteps'
import { builder, type BuilderTool } from './builderStore'

const big = 'rounded-xl px-4 py-2 text-lg font-semibold shadow max-md:whitespace-nowrap max-md:px-2.5 max-md:text-base disabled:opacity-40'

/** A small top-down picture of a block, for its button. */
function KindIcon({ k }: { k: BlockKind }) {
  const c = 9
  if (k.shape === 'round') return (
    <svg aria-hidden viewBox="0 0 20 20" width={20} height={20}>
      <circle cx={10} cy={10} r={9} fill={k.h === 1 ? '#fcd9a5' : '#e0a050'} stroke="#7c4a12" /><circle cx={10} cy={10} r={2.4} fill="none" stroke="#7c4a12" />
    </svg>
  )
  if (k.shape === 'slope') return (
    <svg aria-hidden viewBox={`0 0 ${k.w * c + 2} ${k.d * c + 2}`} width={k.w * c + 2} height={k.d * c + 2}>
      <rect x={1} y={1} width={k.w * c} height={k.d * c} rx={1.5} fill="#e0a050" stroke="#7c4a12" />
      {Array.from({ length: k.d * 2 }, (_, i) => <line key={i} x1={2} x2={k.w * c} y1={2 + i * 4} y2={2 + i * 4} stroke="#7c4a12" strokeWidth={0.6} opacity={0.3 + (i / (k.d * 2)) * 0.6} />)}
    </svg>
  )
  return (
    <svg aria-hidden viewBox={`0 0 ${k.w * c + 2} ${k.d * c + 2}`} width={k.w * c + 2} height={k.d * c + 2}>
      <rect x={1} y={1} width={k.w * c} height={k.d * c} rx={1.5} fill={k.h === 1 ? '#fcd9a5' : '#e0a050'} stroke="#7c4a12" />
      {Array.from({ length: k.w * k.d }, (_, i) => <circle key={i} cx={1 + ((i % k.w) + 0.5) * c} cy={1 + (Math.floor(i / k.w) + 0.5) * c} r={2.4} fill="none" stroke="#7c4a12" />)}
    </svg>
  )
}

export function BlockBuilder() {
  const kind = builder(s => s.kind), turns = builder(s => s.turns), color = builder(s => s.color), tool = builder(s => s.tool)
  const message = builder(s => s.message), steps = builder(s => s.steps)
  const count = useStudio(s => s.project.blocks?.blocks.length ?? 0)
  const canUndo = useStudio(s => s.canUndo), canRedo = useStudio(s => s.canRedo)
  const [confirmClear, setConfirmClear] = useState(false)
  const [starters, setStarters] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, select')) return
      const k = e.key.toLowerCase()
      if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); studio.getState().undo() }
      else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); studio.getState().redo() }
      else if (k === 'r' && !e.ctrlKey && !e.metaKey) builder.getState().turn()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const tools: [BuilderTool, string][] = [['build', '🧱 Build'], ['paint', '🖌 Paint'], ['erase', '🧽 Erase']]
  return (
    <main className="flex h-full flex-col bg-sky-50 text-sky-950">
      <header className="flex flex-wrap items-center gap-2 border-b-2 border-sky-200 bg-white px-4 py-2 max-md:gap-1.5 max-md:px-2">
        <button className={`${big} bg-white hover:bg-sky-100`} onClick={() => studio.getState().goto('kids')}>⌂ Kids&apos; Workshop</button>
        <h1 className="px-2 text-3xl font-bold max-md:text-xl">Block Builder</h1>
        <button className={`${big} bg-white hover:bg-sky-100`} disabled={!canUndo} onClick={() => studio.getState().undo()}>↶ Undo</button>
        <button className={`${big} bg-white hover:bg-sky-100`} disabled={!canRedo} onClick={() => studio.getState().redo()}>↷ Redo</button>
        <div className="relative">
          <button className={`${big} bg-white hover:bg-sky-100`} aria-expanded={starters} onClick={() => setStarters(o => !o)}>⭐ Start from…</button>
          {starters && (
            <div role="menu" aria-label="Starter builds" className="absolute left-0 top-full z-20 mt-1 flex flex-col rounded-xl bg-white p-2 shadow-lg">
              {STARTERS.map(s => (
                <button key={s.id} role="menuitem" className="rounded-lg px-4 py-2 text-left text-lg hover:bg-sky-100" onClick={() => { setStarters(false); builder.getState().starter(s.id) }}>{s.name}</button>
              ))}
              <button role="menuitem" className="mt-1 rounded-lg border-t border-sky-100 px-4 py-2 text-left text-lg hover:bg-sky-100" onClick={() => { setStarters(false); builder.getState().showSteps('cards') }}>🖨 Build cards…</button>
            </div>
          )}
        </div>
        <button className={`${big} ${steps === true ? 'bg-sky-600 text-white' : 'bg-white hover:bg-sky-100'}`} aria-pressed={steps === true} onClick={() => builder.getState().showSteps(steps !== true)}>📖 How to build it</button>
        {steps === 'cards' && <button className={`${big} bg-white hover:bg-sky-100`} onClick={() => builder.getState().showSteps(false)}>← Back to my blocks</button>}
        <div className="ml-auto flex items-center gap-2">
          <HelpButton className={`${big} bg-white hover:bg-sky-100`} />
          <button className={`${big} bg-amber-600 text-white hover:bg-amber-700`} disabled={!count}
            onClick={() => { if (builder.getState().makeWood()) studio.getState().goto('master') }}>🪵 Make it from wood</button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 max-md:flex-col-reverse">
        <aside aria-label="Blocks" className="flex shrink-0 flex-col gap-3 overflow-y-auto border-sky-200 bg-white p-3 max-md:max-h-[45%] max-md:border-t-2 md:w-64 md:border-r-2">
          <div role="group" aria-label="Tool" className="grid grid-cols-3 gap-1">
            {tools.map(([t, label]) => (
              <button key={t} aria-pressed={tool === t} onClick={() => builder.getState().setTool(t)}
                className={`rounded-lg px-1 py-2 text-base font-semibold ${tool === t ? 'bg-sky-600 text-white' : 'bg-sky-100 hover:bg-sky-200'}`}>{label}</button>
            ))}
          </div>
          <div role="group" aria-label="Block" className="grid grid-cols-4 gap-1 md:grid-cols-2">
            {KINDS.map(k => (
              <button key={k.id} aria-pressed={kind.id === k.id && tool === 'build'} title={k.h === 1 ? `${k.label}: thin, from a 1x board` : `${k.label}: thick, from a 2x4`}
                onClick={() => builder.getState().pick(k)}
                className={`flex flex-col items-center gap-1 rounded-lg border-2 p-1 text-sm font-semibold ${kind.id === k.id && tool === 'build' ? 'border-sky-600 bg-sky-100' : 'border-transparent hover:bg-sky-50'}`}>
                <KindIcon k={k} />{k.label}
              </button>
            ))}
          </div>
          <button onClick={() => builder.getState().turn()} aria-pressed={turns > 0} className="rounded-lg bg-sky-100 px-3 py-2 text-lg font-semibold hover:bg-sky-200">↻ Turn (R){kind.shape === 'slope' ? ` · rises ${['back', 'right', 'front', 'left'][turns]}` : ''}</button>
          <div role="group" aria-label="Colour" className="grid grid-cols-8 gap-2 md:grid-cols-4">
            {(Object.keys(COLORS) as BlockColor[]).map(c => (
              <button key={c} aria-label={COLORS[c].name} aria-pressed={color === c} title={COLORS[c].name} onClick={() => builder.getState().setColor(c)}
                className={`h-10 rounded-full border-4 ${color === c ? 'border-sky-700' : 'border-white shadow'}`} style={{ background: COLORS[c].hex }} />
            ))}
          </div>
          {confirmClear ? (
            <div role="alertdialog" aria-label="Clear all blocks" className="rounded-lg bg-amber-100 p-2 text-base">
              Take every block off?
              <div className="mt-1 flex gap-2">
                <button className="rounded bg-amber-600 px-3 py-1 font-semibold text-white" onClick={() => { setConfirmClear(false); builder.getState().clear() }}>Yes, clear</button>
                <button className="rounded bg-white px-3 py-1 font-semibold" onClick={() => setConfirmClear(false)}>No</button>
              </div>
            </div>
          ) : <button disabled={!count} onClick={() => setConfirmClear(true)} className="rounded-lg bg-white px-3 py-2 text-base font-semibold text-amber-800 shadow disabled:opacity-40">🗑 Clear all</button>}
          <p className="text-sm text-stone-600">Drag to turn the view. Click to put a block down. One square is 1-3/4&quot;; a tall block is 1-1/2&quot; high.</p>
        </aside>
        <div className="relative min-h-0 min-w-0 flex-1">
          {steps === 'cards' ? <BuildCards /> : steps ? <BuildSteps /> : <BlockScene />}
          {(!steps || message?.error) && <p role="status" aria-label="Builder message" className={`pointer-events-none absolute bottom-3 left-3 rounded-xl px-4 py-2 text-lg empty:hidden ${message?.error ? 'bg-amber-100 text-amber-900' : 'bg-white/90'}`}>
            {message?.text ?? `${count} block${count === 1 ? '' : 's'}`}
          </p>}
        </div>
      </div>
    </main>
  )
}
