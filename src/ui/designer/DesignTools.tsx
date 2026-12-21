import { useState } from 'react'
import { modeling, useModeling } from '../../modeling/modelStore'
import { unlock } from '../../templates'
import { studio, useStudio } from '../store'

/** Design workspace actions: Custom turns on the 3D modeling tools (sketch on a plane, push/pull, revolve) in this design. */
export function DesignTools() {
  const pending = useStudio(s => s.pendingReplace)
  const recovery = useStudio(s => s.recovery)
  const active = useModeling(m => m.active)
  const template = useStudio(s => !!s.project.template)
  const [locked, setLocked] = useState(false)
  const btn = 'rounded-full bg-white/15 px-3 py-1.5 text-sm text-walnut-cream hover:bg-white/25 disabled:opacity-50 aria-pressed:bg-brass-light aria-pressed:text-walnut-ink aria-pressed:font-semibold'
  const toggle = () => {
    setLocked(false)
    if (active) { modeling.getState().stop(); return }
    const s = studio.getState()
    if (s.project.template) { setLocked(true); return }
    if (s.screen !== 'master') s.enterMasterShop()
    modeling.getState().start()
  }
  const unlockAndDraw = () => {
    setLocked(false)
    studio.getState().apply(unlock)
    modeling.getState().start()
  }
  return <section aria-label="Design tools" className="flex flex-wrap items-center gap-2 py-1.5 max-md:w-full">
    <fieldset disabled={!!pending || !!recovery} className="flex flex-wrap items-center gap-1.5 border-l border-white/20 pl-2">
      <legend className="sr-only">Design workspace actions</legend>
      <button type="button" className={btn} aria-pressed={active} title="Draw in 3D: sketch on a plane or a part's face, then push/pull, revolve or keep the sketch" onClick={toggle}>Draw in 3D</button>
    </fieldset>
    {locked && template && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-walnut-cream">
      <span>This is a ready-made shape that follows the sizes you type. To draw on it, unlock it; its sizes then stop updating each other. Undo locks it again.</span>
      <button type="button" className={btn} onClick={unlockAndDraw}>Unlock and draw</button>
      <button type="button" className={btn} onClick={() => setLocked(false)}>Not now</button>
    </div>}
  </section>
}
