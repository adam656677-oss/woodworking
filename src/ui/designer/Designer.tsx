import { JointSuggestions } from '../../joinery/ui/JointSuggestions'
import { lazy, Suspense, useEffect, useMemo } from 'react'
import { deleteBoards } from '../../model/ops'
import { studio, useStudio } from '../store'
import { DrawingsDialog } from '../../drawings/ui/DrawingsDialog'
import { CutListView } from './CutListView'
import { JointPanel } from './JointPanel'
import { PartsList } from './PartsList'
import { PropertiesPanel } from './PropertiesPanel'
import { StartPanel } from './StartPanel'
import { TemplatePanel } from './TemplatePanel'
import { Toolbar } from './Toolbar'
import { WarningsList } from './WarningsList'
import { WoodLibraryDialog } from './WoodLibraryDialog'
import { CabinetDialog } from '../../cabinet/ui/CabinetDialog'
import { ExchangeDialog } from '../../exchange/ui/ExchangeDialog'
import { SceneBoundary } from '../three/SceneBoundary'
import { PictureDialog } from '../../render/ui/RenderControls'
import { duplicateSelection, wholeGroup } from '../../assemblies/ops'
import { GroupPanel } from '../../assemblies/ui/GroupPanel'
import { ViewTools } from '../../checks/ui/ViewTools'
import { ChecksPanel } from '../../checks/ui/ChecksPanel'
import { PicturesPanel } from '../../shop/ui/PicturesPanel'
import { isNarrow, WorkspacePanel } from './WorkspacePanel'
import { InspectorTabs } from './InspectorTabs'
import { ModelingBar } from '../../modeling/ui/ModelingBar'
import { ToProjectDialog } from '../../modeling/ui/ToProject'
import { Timeline } from '../../modeling/ui/Timeline'
import { useModeling, modeling } from '../../modeling/modelStore'
import { DesignChat } from '../../smart/ui/DesignChat'
import { useSmart } from '../../smart/smartStore'

const Scene = lazy(() => import('../three/Scene'))

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null
  return !!t && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')
}

export function Designer() {
  const modelingActive = useModeling(m => m.active)
  const toProjectId = useModeling(m => m.toProjectId)
  const toProjectSketch = useStudio(s => (toProjectId ? s.project.sketches?.find(k => k.id === toProjectId) : undefined))
  const empty = useStudio(s => s.project.boards.length === 0 && !s.project.template && !s.project.references?.length && !s.project.models?.length)
  const selection = useStudio(s => s.selection)
  const chatOpen = useSmart(s => s.chatOpen)
  const error = useStudio(s => s.error)
  const recovery = useStudio(s => s.recovery)
  const cutListOpen = useStudio(s => s.cutListOpen)
  const drawingsOpen = useStudio(s => s.drawingsOpen)
  const woodsOpen = useStudio(s => s.woodsOpen)
  const kidsMode = useStudio(s => s.kidsMode)
  const checksOpen = useStudio(s => s.checksOpen)
  const picturesOpen = useStudio(s => s.picturesOpen)
  const project = useStudio(s => s.project)
  // Nothing to list or inspect yet: the start panel gets the whole window (Pictures and Checks still open their panel).
  const bare = empty && !modelingActive && !kidsMode && !picturesOpen && !checksOpen
  const whole = useMemo(() => (kidsMode ? null : wholeGroup(project, selection)), [kidsMode, project, selection])

  // A different project (opened, new, recovered) ends any modeling in progress.
  const projectKey = useStudio(s => s.projectKey)
  useEffect(() => { modeling.getState().stop() }, [projectKey, kidsMode])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = studio.getState()
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void s.save()
        return
      }
      if (s.drawingsOpen || isTyping(e)) return
      if (ctrl && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) s.redo(); else s.undo()
      } else if (ctrl && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        s.redo()
      } else if (ctrl && e.key.toLowerCase() === 'd' && s.selection.length) {
        e.preventDefault()
        let ids: string[] = []
        s.apply(p => {
          const r = duplicateSelection(p, s.selection, !s.kidsMode)
          ids = r.ids
          return r.project
        })
        s.select(ids)
      } else if (e.key === 'Delete' && s.selection.length) {
        s.apply(p => deleteBoards(p, s.selection))
        s.select([])
      } else if (e.key === 'Escape') {
        s.set({ measuring: false })
        s.setView({ placingNote: false, pendingNote: null, refPick: null })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const parts = <><PartsList /><WarningsList /></>
  const properties = <>
    {whole && <GroupPanel group={whole} />}
    {selection.length === 2 ? <JointPanel /> : whole && selection.length > 1 ? null : <PropertiesPanel />}
  </>

  return (
    <div className="flex h-full flex-col bg-stone-100 text-stone-900">
      <Toolbar />
      {error && <div role="alert" className="flex items-center justify-between bg-red-100 px-4 py-2 text-sm text-red-800">
        <span>{error}</span>
        <button className="ml-4 font-bold" onClick={() => studio.getState().setError(null)} aria-label="Dismiss">×</button>
      </div>}
      {recovery && <div role="dialog" aria-label="Recover work" className="flex flex-wrap items-center gap-3 bg-amber-100 px-4 py-2 text-sm text-amber-900">
        <span>There are unsaved changes from last time (autosave). Recover them?</span>
        <button className="rounded bg-amber-700 px-3 py-1 text-white" onClick={() => studio.getState().resolveRecovery(true)}>Recover</button>
        <button className="rounded border border-amber-700 px-3 py-1" onClick={() => studio.getState().resolveRecovery(false)}>
          {recovery.savedText === null ? 'Dismiss' : 'Open saved version'}
        </button>
      </div>}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {kidsMode && !isNarrow() ? <aside className="flex w-60 flex-col border-r border-stone-300 bg-white">{parts}</aside> :
          !bare && <WorkspacePanel title="Parts" side="left" initialWidth={240}>{parts}</WorkspacePanel>}
        <section className="relative min-w-0 flex-1" data-testid="viewport">
          {modelingActive && <ModelingBar />}
          {toProjectSketch && <ToProjectDialog sketch={toProjectSketch} onClose={() => modeling.setState({ toProjectId: null })} />}
          {empty && !modelingActive ? <StartPanel /> : <SceneBoundary>
            {!kidsMode && <ViewTools />}
            <Suspense fallback={<div className="p-4 text-stone-500">Loading 3D view…</div>}><Scene /></Suspense>
          </SceneBoundary>}
          {modelingActive && <Timeline />}
        </section>
        {!kidsMode && chatOpen && <WorkspacePanel title="Design chat" side="right" initialWidth={320} openOnPhone><DesignChat /></WorkspacePanel>}
        {kidsMode ? isNarrow() ? <WorkspacePanel title="Details" side="right" initialWidth={288}><div className="p-3">{properties}</div></WorkspacePanel> : <aside className="w-72 overflow-y-auto border-l border-stone-300 bg-white p-3">{properties}</aside> :
          !bare && <WorkspacePanel title="Inspector" side="right" initialWidth={288}>
            <InspectorTabs properties={properties}
              template={project.template ? <TemplatePanel /> : <p className="text-sm text-stone-500">This project has no live template. Choose a template from New to use project-level sizes.</p>}
              references={<PicturesPanel />}
              checks={checksOpen ? <ChecksPanel /> : <p className="text-sm text-stone-500">Choose Interference, Weight &amp; balance, Clearance, or Dimensions &amp; notes from the Checks menu.</p>}
              checksRequest={checksOpen} referencesRequest={picturesOpen}
              onReferences={() => studio.getState().setView({ picturesOpen: true })} />
          </WorkspacePanel>}
      </div>
      {cutListOpen && <CutListView />}
      {drawingsOpen && <DrawingsDialog />}
      {woodsOpen && <WoodLibraryDialog />}
      <PictureDialog />
      {!kidsMode && <CabinetDialog />}
      {!kidsMode && <JointSuggestions />}
      {!kidsMode && <ExchangeDialog />}
    </div>
  )
}
