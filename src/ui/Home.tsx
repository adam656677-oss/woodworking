import { openLibrary } from '../library/ui/Library'
import { useEffect, useState } from 'react'
import { lowStock, tools, useTools } from '../tools/store'
import { openShopTools } from '../tools/ui/ShopTools'
import { openFinishing } from '../finish/ui/FinishingSchool'
import { openJoinerySchool } from '../joinery/ui/JoinerySchool'
import { openScrollStudio } from '../scroll/ui/ScrollStudio'
import { studio, useStudio } from './store'
import { BackupBar } from '../family/ui/BackupBar'
import { openHelper } from '../smart/ui/SmartDialogs'
import { AboutBar } from './common/AboutBar'
import { HelpButton } from '../help/ui/HelpButton'
import { canSync, SyncDialog } from '../sync/ui/SyncDialog'

type Card = { id: string; title: string; text: string; icon: string; tint: string; open: () => void }

/** A small drawn icon on a coloured square, so each course is easy to spot. */
function Icon({ path, tint }: { path: string; tint: string }) {
  return <svg aria-hidden viewBox="0 0 56 56" className="h-14 w-14 shrink-0"><rect width="56" height="56" rx="14" fill={tint} /><path d={path} fill="none" stroke="#f8e2a0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

function CardButton({ c }: { c: Card }) {
  return <button type="button" aria-labelledby={`${c.id}-title`} aria-describedby={`${c.id}-description`} onClick={c.open}
    className="flex items-center gap-4 rounded-2xl bg-white p-4 text-left text-walnut-ink shadow-sm ring-1 ring-walnut-ink/10 transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-verdigris">
    <Icon path={c.icon} tint={c.tint} />
    <span className="flex min-w-0 flex-col gap-0.5">
      <span id={`${c.id}-title`} className="text-lg font-semibold">{c.title}</span>
      <span id={`${c.id}-description`} className="text-sm text-walnut-muted">{c.text}</span>
    </span>
  </button>
}

/** A through dovetail pulled slightly apart: the picture for the joinery lesson. */
function Dovetail() {
  return (
    <svg role="img" aria-label="A dovetail joint pulled slightly apart: tails on the walnut board, pins on the maple board" viewBox="0 0 470 250" className="block h-auto w-full">
      <path d="M40 20H200V45L240 35V85L200 75V110L240 100V150L200 140V175L240 165V215L200 205V230H40Z" fill="#7a4428" stroke="#2b160b" strokeWidth="3" strokeLinejoin="round" />
      <path d="M44 60q60 8 150-2M44 120q70-10 150 4M44 180q80 10 150-6" stroke="#2b160b" strokeOpacity=".25" strokeWidth="2" fill="none" />
      <g transform="translate(46 0)">
        <path d="M200 20H400V230H200V205L240 215V165L200 175V140L240 150V100L200 110V75L240 85V35L200 45Z" fill="#e3b77e" stroke="#2b160b" strokeWidth="3" strokeLinejoin="round" />
        <path d="M250 70q70 8 146-4M250 130q60-8 146 6M250 190q80 6 146-6" stroke="#2b160b" strokeOpacity=".2" strokeWidth="2" fill="none" />
      </g>
    </svg>
  )
}

const utility = 'rounded-full bg-white/15 px-4 py-2 text-sm text-walnut-cream hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass-light'

export function Home() {
  const inv = useTools(s => s.inventory)
  const project = useStudio(s => s.project)
  const dirty = useStudio(s => s.dirty)
  const filePath = useStudio(s => s.filePath)
  const projectKey = useStudio(s => s.projectKey)
  const kidsMode = useStudio(s => s.kidsMode)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [syncOpen, setSyncOpen] = useState(false)
  useEffect(() => {
    if (!tools.getState().loaded) void tools.getState().load().catch(() => setError('Shop inventory could not be loaded. Try opening Shop Tools.'))
  }, [])
  const low = lowStock(inv)
  const hasProject = projectKey > 0 || !!filePath || dirty || project.boards.length > 0
  const enterMaster = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await studio.getState().checkUntitledAutosave()
      studio.getState().enterMasterShop()
    } catch {
      setError('The recovery check could not finish. Your current project has not been replaced.')
    } finally { setBusy(false) }
  }

  const courses: Card[] = [
    { id: 'joinery-school', title: 'Joinery School', text: 'Dovetails, mortise and tenon, dados and more, step by step.', tint: '#5b331f', icon: 'M14 16h14l-4 8 4 8-4 8H14zM42 16H30l4 8-4 8 4 8h8z', open: () => openJoinerySchool('home') },
    { id: 'finishing-school', title: 'Finishing School', text: 'Oils, shellac, wax and paint: what to use and when.', tint: '#1f6b5c', icon: 'M34 12l10 10-12 12-10-10zM22 26q-8 2-8 10 0 5-4 8 14 3 18-10', open: () => openFinishing('home') },
    { id: 'scroll-saw', title: 'Scroll Saw', text: 'Patterns to print, from first cuts to fretwork.', tint: '#8a1f2a', icon: 'M28 10v36M18 14h20M18 42h20M28 22q8 3 0 6t0 6', open: () => openScrollStudio('home') },
    { id: 'shop-safety', title: 'Shop Safety', text: 'Start here: guards, push sticks, dust and hearing.', tint: '#74500f', icon: 'M28 12l13 5v9q0 11-13 17-13-6-13-17v-9zM22 28l4 4 8-8', open: () => openShopTools('home', 'safety') }
  ]
  const resources: Card[] = [
    { id: 'shop-tools', title: 'Shop Tools', text: 'Calculators, inventory and shop utilities.', tint: '#3a1e10', icon: 'M16 40l14-14M32 12l12 12-6 6-12-12zM12 44l6-6', open: () => openShopTools('home') },
    { id: 'tree-id', title: 'Tree & Wood ID', text: 'Name a tree from its leaves and bark, or a board from its end grain.', tint: '#2f6b2a', icon: 'M28 44V28M28 12q12 4 12 14 0 8-12 8t-12-8q0-10 12-14z', open: () => openLibrary('home', 'identify') },
    { id: 'kids-workshop', title: "Kids' Workshop", text: 'A separate, simpler space for young makers.', tint: '#2b8fcc', icon: 'M16 42V26l12-10 12 10v16zM28 30v0', open: () => studio.getState().goto('kids') }
  ]

  return (
    <main className="h-full overflow-y-auto bg-walnut-paper text-walnut-ink">
      <section aria-labelledby="project-heading" className="bg-timber text-walnut-cream">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 pb-10 pt-6 sm:px-8 lg:px-12">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-shop text-2xl font-bold">A&amp;A Woodworking Studio</h2>
            <div className="flex flex-wrap gap-2">
              {canSync() && <button type="button" onClick={() => setSyncOpen(true)} className={utility}>🔄 Sync devices</button>}
              <HelpButton className={utility} />
              <button type="button" onClick={() => openHelper('settings')} className={utility}>Smart Helpers settings</button>
            </div>
          </header>
          <div className="grid items-center gap-8 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <p className="font-semibold text-brass-light">{hasProject ? 'Pick up where you left off' : 'Welcome to Master Shop'}</p>
              <h1 id="project-heading" className="break-words font-shop text-5xl font-bold leading-none sm:text-6xl">{hasProject ? project.name : 'From an idea to a buildable plan'}</h1>
              <p className="max-w-xl text-lg leading-relaxed">{hasProject
                ? `${project.boards.length} parts in the current design. ${kidsMode ? 'This one is from the Simple Designer; Master Shop opens it with grown-up tools.' : 'Go back to your model, drawings and cut list.'}`
                : 'Start from scratch, set the sizes of a ready-made shape, or begin with a plan. The tips teach you each tool as you go.'}</p>
              {hasProject && <p className="text-sm text-brass-light">{dirty ? 'Unsaved changes' : filePath ? 'Saved project' : 'Not saved to a project file'}</p>}
              <div className="mt-2 flex flex-wrap gap-3">
                <button type="button" disabled={busy} onClick={() => void enterMaster()} className="btn-brass rounded-full px-7 py-3.5 text-lg font-semibold disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-light">
                  {busy ? 'Checking recovery…' : 'Master Shop'}
                </button>
                <button type="button" onClick={() => openJoinerySchool('home')} className="rounded-full px-6 py-3.5 text-lg font-semibold text-white ring-1 ring-inset ring-white/50 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass-light">Learn a joint</button>
              </div>
            </div>
            <figure className="m-0 rounded-3xl bg-[#fffaf3] p-5 text-walnut-ink shadow-2xl">
              <Dovetail />
              <figcaption className="flex justify-between gap-4 px-1 pt-2 text-sm text-walnut-muted"><span><b className="text-walnut-ink">Tails</b> on the walnut board</span><span><b className="text-walnut-ink">Pins</b> on the maple board</span></figcaption>
            </figure>
          </div>
        </div>
      </section>

      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-8 sm:px-8 lg:px-12">
        {syncOpen && <SyncDialog onClose={() => setSyncOpen(false)} />}
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-800">{error}</p>}
        {low.length > 0 && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          Running low: {low.join('; ')} — <button type="button" className="underline" onClick={() => openShopTools('home', 'inventory')}>see the inventory</button>
        </p>}
        <section aria-labelledby="courses-heading">
          <h2 id="courses-heading" className="mb-4 font-shop text-3xl font-bold">Courses</h2>
          <div className="grid gap-4 sm:grid-cols-2">{courses.map(c => <CardButton key={c.id} c={c} />)}</div>
        </section>
        <section aria-labelledby="workshop-heading">
          <h2 id="workshop-heading" className="mb-4 font-shop text-3xl font-bold">Workshop resources</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{resources.map(c => <CardButton key={c.id} c={c} />)}</div>
        </section>
        <footer className="mt-auto border-t border-walnut-ink/15 pt-5"><BackupBar /><AboutBar /></footer>
      </div>
    </main>
  )
}
