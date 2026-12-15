// A part's pattern: print it full size (taped-up letter pages with a 1" check square), or save it as DXF (CNC) or
// SVG (laser, vinyl cutter) at true size in inches.
import { useState } from 'react'
import type { Board } from '../../model/types'
import { FullSizePrint } from '../../print/FullSizePrint'
import { toDxf } from '../../sketch/dxf'
import { toSvg } from '../../sketch/svg'
import { useStudio } from '../../ui/store'
import { partPattern } from '../partPattern'

export function PatternTools({ board }: { board: Board }) {
  const project = useStudio(s => s.project)
  const [printing, setPrinting] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const sk = partPattern(project, board)
  if (!sk) return null
  const save = async (kind: 'dxf' | 'svg') => {
    const where = await window.aa?.exportShape(kind, kind === 'dxf' ? toDxf(sk) : toSvg(sk), board.name)
    setNote(where ? `Saved ${where}` : null)
  }
  const btn = 'rounded border border-stone-300 px-2 py-0.5 hover:bg-stone-100'
  return (
    <div role="group" aria-label="Pattern" className="flex flex-wrap items-center gap-1 text-xs text-stone-600">
      <span className="font-semibold">Pattern</span>
      <button type="button" className={btn} title="Print this part at true size across letter pages, to trace or stick on the wood" onClick={() => setPrinting(true)}>Print full size</button>
      <button type="button" className={btn} title="Save the part's outline for a CNC (inches)" onClick={() => void save('dxf')}>DXF</button>
      <button type="button" className={btn} title="Save the part's outline for a laser or vinyl cutter (true size)" onClick={() => void save('svg')}>SVG</button>
      {note && <span role="status">{note}</span>}
      {printing && <div className="fixed inset-0 z-50 overflow-auto bg-white"><FullSizePrint sketch={sk} onBack={() => setPrinting(false)} /></div>}
    </div>
  )
}
