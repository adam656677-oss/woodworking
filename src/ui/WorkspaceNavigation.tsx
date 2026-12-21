import { useState } from 'react'
import { studio, useStudio, type Screen } from './store'
import { openFinishing } from '../finish/ui/FinishingSchool'
import { openShopTools } from '../tools/ui/ShopTools'
import { openScrollStudio } from '../scroll/ui/ScrollStudio'
import { openLibrary } from '../library/ui/Library'
import { openJointDesigner } from '../joinery/ui/JointDesigner'
import { openJoinerySchool } from '../joinery/ui/JoinerySchool'
import { plans } from '../plans/plansStore'
import { LiveBuildPlanAction } from '../drawings/ui/LiveBuildPlanAction'
import { DesignTools } from './designer/DesignTools'

const destinations = [
  ['home', 'Home'], ['master', 'Design'],
  ['plans', 'My Plans'], ['library', 'Library'], ['school', 'Joinery'],
  ['finish', 'Finishing'], ['scroll', 'Scroll Saw'], ['tools', 'Shop Tools']
] as const

/** Goes to a workspace (the flat drawing sheet is only the kids' Draw It!, opened from the Kids' Workshop). */
export async function goToWorkspace(target: Screen, screen: Screen): Promise<string | null> {
  try {
    const s = studio.getState()
    switch (target) {
      case 'master':
        await s.checkUntitledAutosave()
        s.enterMasterShop()
        break
      case 'plans':
        s.goto('plans')
        await plans.getState().openLibrary(false, () => studio.getState().goto(screen))
        break
      case 'finish': openFinishing(screen); break
      case 'tools': openShopTools(screen); break
      case 'scroll': openScrollStudio(screen); break
      case 'library': openLibrary(screen); break
      case 'joints': openJointDesigner(screen); break
      case 'school': openJoinerySchool(screen); break
      default: s.goto(target)
    }
    return null
  } catch {
    return 'This workspace could not be opened. Your current project has not been replaced.'
  }
}

export function WorkspaceNavigation() {
  const screen = useStudio(s => s.screen)
  const kidsMode = useStudio(s => s.kidsMode)
  const pending = useStudio(s => s.pendingReplace)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (screen === 'kids' || screen === 'start' || kidsMode) return null
  const inDesign = screen === 'master'
  const navigate = async (target: Screen) => {
    if (target === screen || (target === 'master' && inDesign) || busy || pending) return
    setBusy(true)
    setError(null)
    const problem = await goToWorkspace(target, screen)
    if (problem) setError(problem)
    setBusy(false)
  }
  // Design tools share the workspace bar (wrapping only when the window is narrow) so the sketch sheet keeps its height.
  return <div className="bg-timber shrink-0 border-b border-walnut-deep text-walnut-cream">
    <div className="flex flex-wrap items-center gap-x-2 px-3">
      <button type="button" title="Back to the first screen (Kids' Workshop or Master Shop)" aria-label="Back to the first screen"
        disabled={busy || pending} onClick={() => studio.getState().goto('start')}
        className="shrink-0 rounded-lg p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass-light disabled:opacity-50">
        <svg aria-hidden viewBox="0 0 40 40" className="h-7 w-7"><rect width="40" height="40" rx="10" fill="#f8e2a0" /><path d="M9 29 20 10l11 19M13.5 22h13" stroke="#5b331f" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <nav aria-label="Workspace" aria-busy={busy} className="flex min-w-0 items-center gap-1 overflow-x-auto py-2 max-md:flex-1">
        {destinations.map(([target, label]) => {
          const active = target === screen || (target === 'master' && inDesign) || (target === 'school' && screen === 'joints')
          return <button key={target} type="button" role="link"
            aria-current={active ? 'page' : undefined} aria-disabled={busy || pending}
            disabled={busy || pending} onClick={() => void navigate(target)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass-light disabled:opacity-50 ${active ? 'btn-brass font-semibold' : 'text-walnut-cream hover:bg-white/15'}`}>{label}</button>
        })}
        {screen === 'master' && <LiveBuildPlanAction disabled={busy || pending} />}
      </nav>
      {inDesign && <DesignTools />}
    </div>
    {error && <p role="alert" className="px-4 pb-2 text-sm text-red-200">{error}</p>}
  </div>
}
