import { BlockBuilder } from '../kids/blocks/ui/BlockBuilder'
import { SmartHelpers } from '../smart/ui/SmartDialogs'
import { HelpHost } from '../help/ui/HelpHost'
import { useEffect } from 'react'
import { UnsavedDialog } from './common/UnsavedDialog'
import { ShopMode } from '../shop/ui/ShopMode'
import { Designer } from './designer/Designer'
import { CommandPalette } from './designer/CommandPalette'
import { Home } from './Home'
import { StartScreen } from './StartScreen'
import { FinishingSchool } from '../finish/ui/FinishingSchool'
import { Library } from '../library/ui/Library'
import { JointDesigner } from '../joinery/ui/JointDesigner'
import { ShopTools } from '../tools/ui/ShopTools'
import { ScrollStudio } from '../scroll/ui/ScrollStudio'
import { JoinerySchool } from '../joinery/ui/JoinerySchool'
import { KidsShell } from '../kids/ui/KidsShell'
import { PlansShell } from '../plans/ui/PlansShell'
import { DrawingBoard } from '../sketch/ui/DrawingBoard'
import { flushDrawing } from '../sketch/ui/session'
import { APP_NAME, studio, useStudio } from './store'
import { WorkspaceNavigation } from './WorkspaceNavigation'

const AUTOSAVE_MS = 30_000

export default function App() {
  const screen = useStudio(s => s.screen)
  const name = useStudio(s => s.project.name)
  const dirty = useStudio(s => s.dirty)
  const kidsMode = useStudio(s => s.kidsMode)

  useEffect(() => {
    const s = studio.getState()
    void s.loadUserWoods()
    window.aa?.onSaveRequest(async () => {
      flushDrawing()
      const ok = await studio.getState().save()
      window.aa.closeAfterSave(ok)
    })
    // A device changed a shared project: show its version if that project is open here with nothing unsaved.
    window.aa?.onShareChanged?.((path, text) => {
      const st = studio.getState()
      const same = (a: string | null) => !!a && a.replace(/\\/g, '/').toLowerCase() === path.replace(/\\/g, '/').toLowerCase()
      if (!same(st.filePath)) return
      if (!st.reloadIfOpen(st.filePath!, text)) studio.setState({ error: 'This project was just changed on another device. Your unsaved changes here are kept: use Save As to keep both, or close it without saving and open it again to see the other version.' })
    })
    const timer = setInterval(() => { flushDrawing(); void studio.getState().autosaveNow() }, AUTOSAVE_MS)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const title = screen === 'master' ? `${APP_NAME} — ${name}${dirty ? ' *' : ''}` : APP_NAME
    document.title = title
    window.aa?.setTitle(title)
  }, [screen, name, dirty])

  return (
    <>
      <div className="flex h-full min-h-0 flex-col">
        <WorkspaceNavigation />
        <div className="min-h-0 flex-1">
          {screen === 'start' ? <StartScreen /> : screen === 'kids' ? <div className="h-full font-kids"><KidsShell /></div> : screen === 'master' ? <Designer /> : screen === 'blocks' ? <div className="h-full font-kids"><BlockBuilder /></div> : screen === 'plans' ? <PlansShell /> : screen === 'draw' ? <DrawingBoard /> : screen === 'finish' ? <FinishingSchool /> : screen === 'library' ? <Library /> : screen === 'joints' ? <JointDesigner /> : screen === 'tools' ? <ShopTools /> : screen === 'scroll' ? <ScrollStudio /> : screen === 'school' ? <JoinerySchool /> : <Home />}
        </div>
      </div>
      {screen === 'master' && !kidsMode && <CommandPalette />}
      <UnsavedDialog />
      <ShopMode />
      <HelpHost />
      {screen !== 'kids' && <SmartHelpers />}
    </>
  )
}
