// "Turn sketch into a project": a sketch kept on the Front plane in Custom modeling, read as the front of a piece
// (see sketch/frontView), checked part by part, then built in 3D with its blueprints open.
import { useMemo, useState } from 'react'
import { serialize } from '../../model/fileFormat'
import { formatInches, parseInches } from '../../model/units'
import { emptyProject } from '../../model/woods'
import { planToProject } from '../../smart/plan'
import { openDesign } from '../../smart/ui/SmartDialogs'
import { modeling } from '../modelStore'
import { smart } from '../../smart/smartStore'
import { studio, useStudio } from '../../ui/store'
import { frontViewToPlan, readFrontView, THIN, type Piece, type PieceKind } from '../../sketch/frontView'
import type { Sketch } from '../../sketch/types'

const KIND_LABEL: Record<PieceKind, string> = { board: 'Board', opening: 'Opening (left empty)', door: 'Door or panel in front', back: 'Back panel' }
const FILL: Record<PieceKind, string> = { board: '#b07246', opening: 'none', door: '#e7c9a0', back: '#d6d3d1' }

function Preview({ pieces }: { pieces: Piece[] }) {
  if (!pieces.length) return null
  const x0 = Math.min(...pieces.map(p => p.x0)), x1 = Math.max(...pieces.map(p => p.x1))
  const y0 = Math.min(...pieces.map(p => p.y0)), y1 = Math.max(...pieces.map(p => p.y1))
  const pad = Math.max(x1 - x0, y1 - y0) * 0.04
  return (
    <svg role="img" aria-label="How the app reads your drawing" viewBox={`${x0 - pad} ${-y1 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`} className="h-48 w-full rounded border bg-stone-50">
      {pieces.map(p => (
        <rect key={p.id} x={p.x0} y={-p.y1} width={p.x1 - p.x0} height={p.y1 - p.y0} fill={FILL[p.kind]} stroke="#44403c" strokeWidth={pad / 6}
          strokeDasharray={p.kind === 'opening' ? `${pad / 2} ${pad / 3}` : undefined} opacity={p.kind === 'back' ? 0.6 : 1}><title>{p.name}</title></rect>
      ))}
    </svg>
  )
}

export function ToProjectDialog({ sketch, onClose }: { sketch: Sketch; onClose(): void }) {
  const [stockText, setStockText] = useState('3/4')
  const [depthText, setDepthText] = useState('12')
  const [blueprints, setBlueprints] = useState(true)
  const hasParts = useStudio(st => st.project.boards.length > 0)
  const [kinds, setKinds] = useState<Record<string, PieceKind>>({})
  const stock = parseInches(stockText)
  const depth = parseInches(depthText)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const view = useMemo(() => readFrontView(sketch, stock.ok && stock.value <= THIN ? stock.value : 0.75), [sketch, stockText])
  const pieces = view.pieces.map(p => (kinds[p.id] ? { ...p, kind: kinds[p.id] } : p))
  const parts = pieces.filter(p => p.kind !== 'opening')
  const problem = view.style === 'empty' ? 'Draw the front of the piece first: level and upright lines or rectangles.'
    : !parts.length ? 'Nothing here makes a part. Mark a shape as a board, door or back.'
    : !depth.ok ? `Depth: ${depth.reason}` : depth.value > 48 ? 'That depth is more than 48". Check it.'
    : view.style === 'lines' && (!stock.ok || stock.value > THIN) ? 'Board thickness: type a thickness up to 2".' : null

  const make = () => {
    if (problem || !depth.ok) return
    const name = sketch.name.trim() || 'My drawing'
    const plan = frontViewToPlan(name, pieces, depth.value, stock.ok ? stock.value : 0.75)
    const st = studio.getState()
    onClose()
    if (!st.project.boards.length) {
      // A project with only drawings so far (Custom starts one): the parts go into it, as one undo step.
      st.apply(p => ({ ...planToProject(plan, p), name: p.boards.length || p.name !== 'Custom design' ? p.name : name }))
      modeling.getState().stop()
      smart.getState().set({ steps: { kind: 'plan', name, steps: plan.steps, projectKey: studio.getState().projectKey } })
      if (blueprints) studio.getState().set({ drawingsOpen: true })
      return
    }
    // Otherwise a new project, with the drawing kept in it.
    modeling.getState().stop()
    openDesign(serialize(planToProject(plan, { ...emptyProject(name), sketches: [sketch] })), { kind: 'plan', name, steps: plan.steps }, blueprints)
  }

  return (
    <div role="dialog" aria-label="Turn your sketch into a project" className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-4">
      <div className="flex w-full max-w-2xl flex-col gap-3 rounded-lg bg-white p-4 text-stone-900 shadow-xl">
        <h2 className="text-lg font-bold">Turn your sketch into a project</h2>
        <p className="text-sm text-stone-600">
          The sketch is read as the <b>front</b> of the piece. Draw boards at their real thickness as thin rectangles,
          or just draw lines: then every line is a board. Each board runs the full depth you type below.
        </p>
        <Preview pieces={pieces} />
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">Depth, front to back
            <input aria-label="Depth" value={depthText} onChange={e => setDepthText(e.target.value)} className="w-20 rounded border px-2 py-1" />
          </label>
          {view.style === 'lines' && <label className="flex items-center gap-2">Board thickness
            <input aria-label="Board thickness" value={stockText} onChange={e => setStockText(e.target.value)} className="w-20 rounded border px-2 py-1" />
          </label>}
        </div>
        {pieces.length > 0 && (
          <table aria-label="Parts from your drawing" className="w-full text-sm">
            <thead><tr className="border-b text-left"><th className="py-1">Part</th><th>Front view size</th><th>What it is</th></tr></thead>
            <tbody>
              {pieces.map(p => (
                <tr key={p.id} className="border-b border-stone-100">
                  <td className="py-1">{p.name}</td>
                  <td>{formatInches(p.x1 - p.x0)} wide × {formatInches(p.y1 - p.y0)} tall</td>
                  <td>{p.fromLine ? 'Board (a drawn line)' : (
                    <select aria-label={`What ${p.name} is`} value={p.kind} onChange={e => setKinds(k => ({ ...k, [p.id]: e.target.value as PieceKind }))} className="rounded border px-1 py-0.5">
                      {(Object.keys(KIND_LABEL) as PieceKind[]).map(k => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                    </select>
                  )}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {view.skipped > 0 && <p className="text-xs text-stone-500">{view.skipped} curved or slanted {view.skipped === 1 ? 'shape is' : 'shapes are'} left out. For a curved part, draw it with Outline and pull it into a part instead.</p>}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={blueprints} onChange={e => setBlueprints(e.target.checked)} />Open the blueprints (drawings with every size) when it's ready</label>
        <p className="text-xs text-stone-500">Your sketch stays with the project, so you can come back and change it. {hasParts ? 'This project already has parts, so this starts a new project.' : ''}</p>
        {problem && <p role="alert" className="text-sm text-red-700">{problem}</p>}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="rounded px-3 py-1 text-sm hover:bg-stone-100">Cancel</button>
          <button disabled={!!problem} onClick={make} className="rounded bg-amber-700 px-3 py-1 text-sm font-semibold text-white disabled:opacity-40">Make the project</button>
        </div>
      </div>
    </div>
  )
}
