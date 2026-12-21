import { useState } from 'react'
import { plans } from '../../plans/plansStore'
import { newDrawing } from '../../sketch/ui/session'
import { studio } from '../../ui/store'
import { Art } from '../art'
import { kids, useKids } from '../kidsStore'
import { WhoIsWorking } from './FamilyPanel'
import { HelpButton } from '../../help/ui/HelpButton'

const TILES = [
  { page: 'path', label: 'My Path', art: 'rules', color: 'border-green-500 bg-green-100' },
  { page: 'projects', label: 'Projects', art: 'birdhouse', color: 'border-amber-500 bg-amber-100' },
  { page: 'learn', label: 'Learn', art: 'tree', color: 'border-sky-500 bg-sky-100' },
  { page: 'badges', label: 'My Badges', art: 'first-aid', color: 'border-rose-400 bg-rose-100' },
  { page: 'calc', label: 'Math Helpers', art: 'square', color: 'border-orange-400 bg-orange-100' },
  { page: 'games', label: 'Games', art: 'tape-measure', color: 'border-yellow-400 bg-yellow-100' }
] as const

/** Three stacked blocks, for the Block Builder tile. */
function BlocksArt() {
  return (
    <svg aria-hidden viewBox="0 0 80 80" className="block h-20 w-20">
      <rect x="8" y="50" width="64" height="22" rx="3" fill="#2f6fd1" /><rect x="16" y="28" width="40" height="22" rx="3" fill="#d63c35" /><rect x="28" y="8" width="24" height="20" rx="3" fill="#f2c230" />
      {[22, 34, 46, 58].map(x => <rect key={x} x={x - 4} y="45" width="8" height="5" rx="1" fill="#2f6fd1" />)}
      {[26, 38].map(x => <rect key={x} x={x - 4} y="23" width="8" height="5" rx="1" fill="#d63c35" />)}
    </svg>
  )
}

/** The Kids' Workshop front door: big tiles and the parent gear. */
export function KidsHome() {
  const name = useKids(s => s.progress.childName)
  const notice = useKids(s => s.notice)
  const gamesOff = useKids(s => !!s.progress.gamesOff)
  const [blocked, setBlocked] = useState(false)
  const k = kids.getState()
  return (
    <main className="flex h-full flex-col items-center overflow-y-auto bg-gradient-to-b from-sky-100 to-sky-50 p-4 sm:p-8 text-sky-950">
      <div className="flex w-full max-w-5xl items-center justify-between">
        <button onClick={() => studio.getState().goto('start')} title="Back to the first screen, where grown-ups go into Master Shop" className="rounded-xl bg-white px-5 py-2 text-lg font-semibold shadow hover:bg-sky-100">← Home</button>
        <div className="flex items-center gap-3">
          <HelpButton className="rounded-xl bg-white px-5 py-2 text-lg font-semibold shadow hover:bg-sky-100" />
          <button aria-label="Parent" title="Parent settings" onClick={() => k.go({ name: 'parent' })} className="rounded-full bg-white p-3 text-2xl shadow hover:bg-sky-100">⚙️</button>
        </div>
      </div>
      <h1 className="mt-4 text-5xl font-bold">Kids&apos; Workshop</h1>
      <p className="mt-2 text-2xl">{name ? `Hi, ${name}! What are we making today?` : 'What are we making today?'}</p>
      <WhoIsWorking />
      {notice && (
        <p role="status" className="mt-4 flex items-center gap-3 rounded-xl bg-amber-100 px-4 py-2 text-lg text-amber-900">
          {notice}
          <button aria-label="Dismiss" onClick={() => kids.setState({ notice: null })} className="font-bold">✕</button>
        </p>
      )}
      {blocked && <p role="alert" className="mt-4 rounded-xl bg-amber-100 px-4 py-2 text-lg text-amber-900">Ask your grown-up to save their Master Shop project first.</p>}
      <div className="mt-6 grid w-full max-w-3xl grid-cols-2 gap-4 sm:mt-10 sm:grid-cols-3 sm:gap-6">
        {TILES.filter(t => t.page !== 'games' || !gamesOff).map(t => (
          <button key={t.page} onClick={() => k.go({ name: t.page })} className={`flex h-44 w-full sm:h-48 flex-col items-center justify-center gap-3 rounded-3xl border-4 shadow-lg hover:scale-105 ${t.color}`}>
            <Art name={t.art} className="block h-20 w-20" />
            <span className="text-xl font-bold sm:text-2xl">{t.label}</span>
          </button>
        ))}
        <button onClick={() => setBlocked(!studio.getState().enterKidsDesigner('blocks'))} className="flex h-44 w-full sm:h-48 flex-col items-center justify-center gap-3 rounded-3xl border-4 border-violet-400 bg-violet-100 shadow-lg hover:scale-105">
          <BlocksArt />
          <span className="text-xl font-bold sm:text-2xl">Block Builder</span>
        </button>
        <button
          onClick={() => {
            k.go({ name: 'plans' })
            void plans.getState().openLibrary(true, () => kids.getState().go({ name: 'home' }))
          }}
          className="flex h-44 w-full sm:h-48 flex-col items-center justify-center gap-3 rounded-3xl border-4 border-teal-400 bg-teal-100 shadow-lg hover:scale-105"
        >
          <Art name="toolbox" className="block h-20 w-20" />
          <span className="text-xl font-bold sm:text-2xl">My Plans</span>
        </button>
        <button
          onClick={() => {
            // Drawings go into the Simple Designer's project, ready to become parts.
            if (!studio.getState().enterKidsDesigner()) return setBlocked(true)
            void newDrawing('freehand', 'kids')
          }}
          className="flex h-44 w-full sm:h-48 flex-col items-center justify-center gap-3 rounded-3xl border-4 border-fuchsia-400 bg-fuchsia-100 shadow-lg hover:scale-105"
        >
          <Art name="scroll-saw" className="block h-20 w-20" />
          <span className="text-xl font-bold sm:text-2xl">Draw It!</span>
        </button>
      </div>
    </main>
  )
}
