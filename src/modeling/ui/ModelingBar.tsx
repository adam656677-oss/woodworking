// The Custom modeling bar over the 3D view: where to sketch, the tools, the wood, a box for typed sizes, and the hint.
import { ArrangeTools } from './ArrangeTools'
import { openJointSuggestions } from '../../joinery/ui/JointSuggestions'
import { useEffect, useRef, useState } from 'react'
import { studio, useStudio } from '../../ui/store'
import type { Axis } from '../../model/geometry'
import { isBlock } from '../core'
import { planeSketch } from '../planeSketch'
import { AXES, AXIS_COLOR, AXIS_NAME, AXIS_WAY } from '../axes'
import { canLock, liveLine, modeling, useModeling, type ModelTool, type PlaneKind } from '../modelStore'

type Tool = { id: ModelTool; label: string; title: string; icon: string; group: (typeof GROUPS)[number] }
const TOOLS: Tool[] = [
  { id: 'rect', label: 'Rectangle', group: 'Draw', icon: 'M4 6h16v12H4z', title: 'Draw a rectangle on the plane, then pull it into a solid' },
  { id: 'circle', label: 'Circle', group: 'Draw', icon: 'M20 12a8 8 0 1 1-16 0a8 8 0 1 1 16 0', title: 'Draw a circle on the plane, then pull it into a solid' },
  { id: 'line', label: 'Line', group: 'Draw', icon: 'M4 20L20 4M4 20h.01M20 4h.01', title: 'Draw lines that stay flat on the plane (on the Front plane they can become a whole project)' },
  { id: 'outline', label: 'Outline', group: 'Draw', icon: 'M4 18L7 5l9 3 4 10z', title: 'Click the corners of any shape (Arc curves an edge), then pull it into a solid' },
  { id: 'arc', label: 'Arc', group: 'Draw', icon: 'M4 18a8.5 8.5 0 0 1 16 0M4 18h.01M20 18h.01', title: 'Click two ends, then how far it bows out: a curved shape to pull into a solid' },
  { id: 'pushpull', label: 'Push/Pull', group: 'Shape', icon: 'M5 14h14v6H5zM12 11V3M8 7l4-4 4 4', title: 'Click a face of a part and move it in or out' },
  { id: 'offset', label: 'Offset', group: 'Shape', icon: 'M3 4h18v16H3zM7.5 8.5h9v7h-9z', title: "Copy a face's edge inside it, the same distance all round, to cut a tray or a frame" },
  { id: 'join', label: 'Join', group: 'Shape', icon: 'M3 7h10v10H3zM11 7h10v10H11', title: 'Glue two parts into one piece of wood' },
  { id: 'subtract', label: 'Subtract', group: 'Shape', icon: 'M3 3h12v12H3zM9 9h12v12H9', title: "Cut one part's shape out of another (a shelf cuts its own dado)" },
  { id: 'move', label: 'Move', group: 'Modify', icon: 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3', title: 'Click a part, then click where it goes or type how far' },
  { id: 'rotate', label: 'Rotate', group: 'Modify', icon: 'M20 12a8 8 0 1 1-3-6.2M20 4v5h-5', title: 'Click a part, then type the angle to turn it' },
  { id: 'paint', label: 'Paint', group: 'Modify', icon: 'M4 4h13v6H4zM17 7h3v5h-8v3M10.5 15h3v6h-3z', title: 'Click parts to make them from the wood chosen at the top' },
  { id: 'erase', label: 'Eraser', group: 'Modify', icon: 'M8 20h12M5 15l8-8 6 6-5 5H8z', title: 'Click a line or a part to erase it, or drag across several (Undo brings them back)' },
  { id: 'tape', label: 'Tape', group: 'Measure', icon: 'M3 7h13v10H3zM16 12h5M9.5 12a2.5 2.5 0 1 1-.01 0', title: 'Click two points to measure between them' }
]
const GROUPS = ['Draw', 'Shape', 'Modify', 'Measure'] as const
const PLANES: { id: PlaneKind; label: string; view: 'top' | 'front' | 'side' | null }[] = [
  { id: 'floor', label: 'Floor', view: 'top' },
  { id: 'front', label: 'Front', view: 'front' },
  { id: 'side', label: 'Side', view: 'side' },
  { id: 'face', label: 'Part face', view: null }
]

/** One key per tool, the same letters as SketchUp where it has the tool. */
const TOOL_KEYS: Record<string, ModelTool> = { l: 'line', r: 'rect', c: 'circle', a: 'arc', p: 'pushpull', f: 'offset', m: 'move', q: 'rotate', b: 'paint', e: 'erase', t: 'tape' }
/** The arrow keys lock an axis, the same ones as SketchUp. */
const AXIS_KEYS: Record<string, Axis> = { ArrowRight: 'x', ArrowLeft: 'y', ArrowUp: 'z' }
const ARROW: Record<Axis, string> = { x: '→', y: '←', z: '↑' }
const keyFor = (id: ModelTool) => Object.keys(TOOL_KEYS).find(k => TOOL_KEYS[k] === id)?.toUpperCase()

export function ModelingBar() {
  const s = useModeling(x => x)
  const woods = useStudio(x => x.project.woods)
  const selection = useStudio(x => x.selection)
  const boards = useStudio(x => x.project.boards)
  const hasSketch = useStudio(x => !!planeSketch(x.project, s.plane)?.entities.length)
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)
  // On a phone-sized screen the tool buttons fold away behind one button so the model shows.
  const [folded, setFolded] = useState(false)
  const narrow = useRef(false)
  const held = useRef(false)
  useEffect(() => {
    if (window.innerWidth < 640) { narrow.current = true; setFolded(true) }
  }, [])
  /** In a narrow view, picking a tool folds the buttons away again. */
  const picked = () => { if (narrow.current) setFolded(true) }
  const busy = s.pts.length > 0 || !!s.profile || !!s.face || !!s.offsetFrom || s.picks.length > 0 || !!s.tapeFrom
  const toolName = [...PLANES, ...TOOLS].find(t => t.id === s.tool)?.label ?? 'Tools'
  const block = selection.length === 1 && boards.some(b => b.id === selection[0] && isBlock(b))
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { modeling.getState().cancelStep(); setText('') }
      // SketchUp's keys pick the tools (R rectangle, P push/pull, M move…), unless you are typing in a box or a window is open.
      const at = document.activeElement as HTMLElement | null
      // (The size box keeps the keyboard after each size; while it is empty the keys still work.)
      const sizeBox = !!at && at === input.current && !input.current.value
      const typing = !sizeBox && !!at && (at.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(at.tagName))
      if (!typing && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && !document.querySelector('[role=dialog],[role=menu]')) {
        const m = modeling.getState()
        const axis = AXIS_KEYS[e.key]
        if (canLock(m.tool) && !m.profile && (axis || e.key === 'ArrowDown')) { e.preventDefault(); m.setLock(axis ?? null); return }
        // Holding Shift keeps the axis the line is following now.
        const along = e.key === 'Shift' && !m.lock ? liveLine(m)?.axis : null
        if (along) { held.current = true; m.setLock(along); return }
        const id = TOOL_KEYS[e.key.toLowerCase()]
        if (id) { e.preventDefault(); modeling.getState().setTool(id); return }
      }
      // Typing a number anywhere goes into the size box.
      if (/^[0-9.\-@,/x]$/.test(e.key) && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'SELECT') {
        input.current?.focus()
      }
    }
    const letGo = () => { if (held.current) { held.current = false; if (modeling.getState().lock) modeling.getState().setLock(null) } }
    const onUp = (e: KeyboardEvent) => { if (e.key === 'Shift') letGo() }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', letGo)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onUp); window.removeEventListener('blur', letGo) }
  }, [])
  const btn = 'rounded-full bg-black/[.06] px-3 py-1.5 text-sm text-stone-800 hover:bg-black/10 aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:shadow disabled:opacity-40'
  const sizeLabel = s.profile || s.face ? 'Distance' : s.tool === 'rect' ? 'Size (W x H)' : s.tool === 'circle' ? 'Radius' : s.tool === 'line' ? (s.pts.length ? 'Length@angle or X,Y' : 'Start X,Y') : s.tool === 'outline' ? (s.pts.length ? 'Length@angle or X,Y (R for arc)' : 'First corner X,Y') : s.tool === 'arc' ? (s.pts.length === 2 ? 'Bows out by' : s.pts.length ? 'Length@angle or X,Y' : 'Start X,Y') : s.tool === 'offset' ? 'In from the edge' : s.tool === 'move' ? 'Move by' : s.tool === 'rotate' ? 'Angle (°)' : 'Size'
  const pickPlane = (p: (typeof PLANES)[number]) => {
    if (p.id === 'face') { modeling.getState().setTool('face'); return }
    modeling.getState().setPlane(p.id)
    if (p.view) studio.getState().set({ view: p.view })
  }
  const current = TOOLS.find(t => t.id === s.tool)
  return (
    // Laid out like SketchUp or Fusion on an iPad: a tool palette down the left, the sketch plane and arrange tools
    // across the top, and a tip card at the bottom right that teaches the tool in use and holds the box for typed sizes.
    <div role="toolbar" aria-label="Custom modeling" className="pointer-events-none absolute inset-0 z-20">
      <div data-testid="modeling-palette" className="glass pointer-events-auto absolute left-2 top-2 flex max-h-[calc(100%-6rem)] w-[92px] flex-col min-[1280px]:w-[136px] gap-1 overflow-y-auto rounded-2xl p-1.5">
        <button type="button" className="rounded-xl px-1 py-1.5 text-xs font-semibold text-[#0a84ff] hover:bg-black/5" aria-expanded={!folded} title={folded ? 'Show the sketch planes, tools and wood' : 'Fold the tools away to see more of the model'} onClick={() => setFolded(f => !f)}>
          {folded ? `${s.tool === 'face' ? 'Part face' : toolName} ▾` : 'Fewer tools ▴'}
        </button>
        {!folded && <span role="group" aria-label="Tools" className="flex flex-col gap-1">
          {GROUPS.map(g => <span key={g} className="grid grid-cols-1 gap-x-1 min-[1280px]:grid-cols-2">
            <span aria-hidden className="col-span-full px-1 pt-1 text-[11px] font-semibold text-stone-500">{g}</span>
            {TOOLS.filter(t => t.group === g).map(t => <button key={t.id} type="button" title={keyFor(t.id) ? `${t.title} (${keyFor(t.id)})` : t.title} aria-pressed={s.tool === t.id} onClick={() => { modeling.getState().setTool(t.id); picked() }}
              className="flex flex-col items-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-medium leading-tight text-stone-800 hover:bg-black/5 aria-pressed:bg-[#0a84ff] aria-pressed:text-white">
              <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6"><path d={t.icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {t.label}
            </button>)}
          </span>)}
        </span>}
      </div>

      <div data-testid="modeling-top" className="pointer-events-none absolute left-[108px] right-2 top-2 min-[1280px]:left-[152px] flex flex-col items-start gap-2">
        <div className="glass pointer-events-auto flex w-full flex-wrap items-center gap-2 rounded-2xl p-2">
          {!folded && <>
            <span role="group" aria-label="Sketch on" className="flex flex-wrap items-center gap-1 rounded-full bg-black/[.06] p-0.5">
              <span className="px-2 text-xs font-semibold text-stone-600">Sketch on</span>
              {PLANES.map(p => (
                <button key={p.id} type="button" className="rounded-full px-3 py-1 text-sm text-stone-800 hover:bg-white/60 aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:shadow" aria-pressed={p.id === 'face' ? s.tool === 'face' || s.planeKind === 'face' : s.planeKind === p.id && s.tool !== 'face'} onClick={() => { pickPlane(p); picked() }}>{p.label}</button>
              ))}
            </span>
            <ArrangeTools btn={btn} />
            <label className="flex items-center gap-1 text-xs font-semibold text-stone-600">Wood
              <select aria-label="Wood" className="rounded-full border-0 bg-black/[.06] px-2 py-1.5 text-sm font-normal" value={s.woodId} onChange={e => modeling.getState().setWood(e.target.value)}>
                {woods.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </label>
          </>}
          <span className="flex-1" />
          {(!folded || busy) && <button type="button" className={btn} onClick={() => { modeling.getState().cancelStep(); setText('') }} disabled={!busy}>Cancel step</button>}
          <button type="button" className={btn} title="Find the parts that touch and pick a joint for each (dado, rabbet, pocket screws…)" onClick={() => openJointSuggestions()}>Suggest joints…</button>
          <button type="button" className="rounded-full bg-[#0a84ff] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[#0070e0]" onClick={() => { modeling.getState().stop(); studio.getState().set({ view: '3d' }) }}>Done</button>
        </div>
      </div>

      {/* The tip and size box sit at the bottom right, like SketchUp's measurements box, so the middle of the model stays clear. */}
      <section aria-label="Tip" data-testid="modeling-tip" className={`glass pointer-events-auto absolute bottom-16 right-2 flex max-w-sm flex-col gap-2 rounded-2xl p-3 ${folded ? 'left-2 ml-auto' : 'w-[calc(100%-116px)]'}`}>
        {/* The locks share the title's row, so the card stays short and the model stays clear in small windows. */}
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-verdigris">Tip{current && <strong className="ml-1.5 text-base text-stone-900">{current.label}</strong>}</p>
        {canLock(s.tool) && !s.profile && <span role="group" aria-label="Lock axis" className="flex items-center gap-1">
          <span className="text-xs font-semibold text-stone-600">Lock axis</span>
          {AXES.map(a => <button key={a} type="button" aria-label={AXIS_NAME[a]} aria-pressed={s.lock === a} title={`${AXIS_NAME[a]}, ${AXIS_WAY[a]} (${ARROW[a]} key). Press again to unlock.`} onClick={() => modeling.getState().setLock(a)}
            className="min-w-9 rounded-full border-2 px-2 text-sm leading-5 [@media(pointer:coarse)]:min-w-11 [@media(pointer:coarse)]:py-1.5 font-bold" style={s.lock === a ? { background: AXIS_COLOR[a], borderColor: AXIS_COLOR[a], color: '#fff' } : { background: '#fff', borderColor: AXIS_COLOR[a], color: AXIS_COLOR[a] }}>{a.toUpperCase()}</button>)}
        </span>}
        </div>
        <p role="status" aria-label="Modeling hint" className={`text-sm leading-snug ${s.error ? 'text-red-700' : 'text-stone-700'}`}>
          {(s.tool === null || ['rect', 'circle', 'outline', 'line', 'arc'].includes(s.tool)) && <span className="font-semibold">{s.planeKind === 'face' ? s.plane.label : `${s.plane.label} plane`}: </span>}{s.message}
        </p>
        <span className="flex flex-wrap items-center gap-1.5 empty:hidden">
          {s.tool === 'outline' && s.pts.length >= 1 && !s.profile && <button type="button" className={btn} aria-pressed={s.arc} title="Curve the next edge: click a point it passes through, then where it ends" onClick={() => modeling.getState().toggleArc()}>Arc</button>}
          {s.tool === 'outline' && s.pts.length >= (s.bulges.some(b => b) ? 2 : 3) && !s.profile && <button type="button" className={btn} onClick={() => modeling.getState().closeOutline()}>Close</button>}
          {s.profile && <button type="button" className={btn} title="Leave the shape flat on the plane instead of pulling it into a solid" onClick={() => modeling.getState().keepAsSketch()}>Keep as sketch</button>}
          {s.profile && s.profile.kind !== 'circle' && <button type="button" className={btn} title="Spin the shape around its straight left edge into a turned part (a leg, a spindle, a bowl blank)" onClick={() => modeling.getState().revolve()}>Revolve</button>}
          {!folded && block && <button type="button" className={btn} title="Turn the selected block into sides, top, bottom, back and shelves" onClick={() => modeling.getState().splitSelected()}>Split into panels…</button>}
          {!folded && hasSketch && <button type="button" className={btn} title="Read the lines and shapes kept on this plane as the front of a piece, and build it with blueprints" onClick={() => modeling.getState().openToProject()}>Turn sketch into a project…</button>}
          {s.tool === 'rotate' && s.picks.length > 0 && <>
            <button type="button" className={btn} onClick={() => modeling.getState().turn(90)}>Turn 90°</button>
            <button type="button" className={btn} onClick={() => modeling.getState().turn(-90)}>Turn −90°</button>
          </>}
          {s.tool === 'subtract' && <label className="flex items-center gap-1 text-xs text-stone-700" title="Untick when the second part was drawn only to cut with">
            <input type="checkbox" checked={s.keepTool} onChange={e => modeling.getState().setKeepTool(e.target.checked)} />Keep the cutting part</label>}
        </span>
        {s.tool !== 'tape' && s.tool !== 'erase' && s.tool !== 'paint' && (
        <form className="flex items-center gap-2" onSubmit={e => {
          e.preventDefault()
          if (modeling.getState().type(text)) setText('')
          else if (!text.trim() && (modeling.getState().profile || modeling.getState().face)) modeling.getState().finishPull()
        }}>
          <label className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-stone-600"><span className="shrink-0">{sizeLabel}</span>
            <input ref={input} aria-label={sizeLabel} value={text} onChange={e => setText(e.target.value)} inputMode="text" className="min-w-[6rem] flex-1 rounded-lg border-0 bg-white px-2 py-1.5 text-base font-semibold text-stone-900 shadow-[inset_0_0_0_1px_#0000002a]" placeholder={s.profile ? 'e.g. 3/4' : 'Type a size'} />
          </label>
          <button type="submit" className={btn}>Enter</button>
        </form>
        )}
      </section>
    </div>
  )
}
