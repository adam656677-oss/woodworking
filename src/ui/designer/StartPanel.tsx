import { TEMPLATES } from '../../templates'
import { studio, useStudio } from '../store'
import { openHelper } from '../../smart/ui/SmartDialogs'
import { modeling } from '../../modeling/modelStore'
import { openChat } from '../../smart/ui/DesignChat'
import { showPlanLibraryNext } from '../../plans/ui/PlansLibrary'
import { goToWorkspace } from '../WorkspaceNavigation'

const card = 'flex flex-col gap-3 rounded-3xl bg-white p-5 text-left shadow-sm ring-1 ring-walnut-ink/10'
const big = 'btn-brass mt-auto rounded-full px-4 py-3 text-[15px] font-semibold disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verdigris'
const chip = 'rounded-full bg-walnut-paper px-3 py-1.5 text-sm font-medium text-walnut-ink hover:bg-brass-light disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-verdigris'

/** Asks one thing: start from scratch, custom (a shape with your sizes), or start with a plan. */
export function StartPanel() {
  const s = studio.getState()
  const kidsMode = useStudio(x => x.kidsMode)
  const pending = useStudio(x => x.pendingReplace)
  const recovery = useStudio(x => x.recovery)
  if (kidsMode) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center font-kids">
        <h2 className="text-4xl font-extrabold text-violet-800">Design your own project!</h2>
        <p className="max-w-md text-xl text-stone-600">Press <strong>Add board</strong> to start. Pick a board, type how long it is, and drag it into place.</p>
      </div>
    )
  }
  const off = pending || !!recovery
  return (
    // m-auto (not justify-center) keeps the top reachable when the panel is taller than a small window.
    <div className="flex h-full overflow-y-auto bg-walnut-paper p-4 sm:p-6 text-walnut-ink">
      <div className="m-auto flex w-full max-w-5xl flex-col items-center gap-6">
        <h2 className="text-center font-shop text-4xl font-bold sm:text-5xl">How do you want to start?</h2>
        <div className="grid w-full gap-5 md:grid-cols-3">
          <section aria-labelledby="start-scratch" className={card}>
            <svg aria-hidden viewBox="0 0 300 150" className="h-24 w-full lg:h-32 rounded-2xl bg-[#f7f9fb]">
              <path d="M0 30h300M0 60h300M0 90h300M0 120h300M50 0v150M100 0v150M150 0v150M200 0v150M250 0v150" stroke="#d7dde4" />
              <path d="M70 110l60-60h70" stroke="#0a84ff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="70" cy="110" r="6" fill="#fff" stroke="#0a84ff" strokeWidth="3" /><circle cx="130" cy="50" r="6" fill="#fff" stroke="#0a84ff" strokeWidth="3" />
            </svg>
            <h3 id="start-scratch" className="font-shop text-3xl font-bold leading-none">Start from scratch</h3>
            <p className="text-walnut-muted">A blank grid. Draw rectangles, circles and outlines, then pull them up into boards.</p>
            <button type="button" disabled={off} onClick={() => modeling.getState().start()} className={big}>Start drawing</button>
          </section>
          <section aria-labelledby="start-custom" className={`${card} ring-2 ring-brass`}>
            <svg aria-hidden viewBox="0 0 300 150" className="h-24 w-full lg:h-32 rounded-2xl bg-[#fbf5ec]">
              <g fill="#c08a4c" stroke="#2b160b" strokeWidth="2.5"><rect x="40" y="15" width="12" height="120" /><rect x="128" y="15" width="12" height="120" /><rect x="40" y="15" width="100" height="10" /><rect x="40" y="55" width="100" height="8" /><rect x="40" y="92" width="100" height="8" /><rect x="40" y="125" width="100" height="10" /></g>
              <g strokeLinecap="round"><path d="M170 40h110M170 80h110M170 120h110" stroke="#e5dcd2" strokeWidth="6" /><path d="M170 40h52M170 80h70M170 120h40" stroke="#c8963a" strokeWidth="6" /></g>
              <g fill="#fff" stroke="#74500f" strokeWidth="2"><circle cx="222" cy="40" r="8" /><circle cx="240" cy="80" r="8" /><circle cx="210" cy="120" r="8" /></g>
            </svg>
            <h3 id="start-custom" className="font-shop text-3xl font-bold leading-none">Custom</h3>
            <p className="text-walnut-muted">Pick a ready-made shape, then type your sizes. Everything else follows.</p>
            <div role="group" aria-label="Shapes" className="mt-auto flex flex-wrap gap-2">
              {TEMPLATES.map(t => <button key={t.id} type="button" disabled={off} onClick={() => s.newFromTemplate(t.id)} className={chip}>{t.name}</button>)}
              <button type="button" disabled={off} onClick={() => s.setView({ cabinet: 'case' })} className={chip}>New case… (bookcase or cabinet)</button>
            </div>
          </section>
          <section aria-labelledby="start-plan" className={card}>
            <svg aria-hidden viewBox="0 0 300 150" className="h-24 w-full lg:h-32 rounded-2xl bg-[#eef5f3]">
              <g transform="translate(80 10)"><path d="M0 0h104l30 30v100H0z" fill="#fff" stroke="#2b160b" strokeWidth="2.5" strokeLinejoin="round" /><path d="M104 0v30h30" fill="none" stroke="#2b160b" strokeWidth="2.5" />
                <g stroke="#1f6b5c" strokeWidth="2.5" fill="none"><rect x="18" y="38" width="50" height="56" /><path d="M18 56h50M18 74h50M80 42h36M80 56h28M80 70h36" /></g></g>
              <circle cx="236" cy="118" r="22" fill="#1f6b5c" /><path d="M236 105v22M226 119l10 10 10-10" stroke="#fff" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <h3 id="start-plan" className="font-shop text-3xl font-bold leading-none">Start with a plan</h3>
            <p className="text-walnut-muted">Use a plan from the library or one you downloaded. Change any size after.</p>
            <div className="mt-auto flex flex-col gap-2">
              <button type="button" disabled={off} onClick={() => { showPlanLibraryNext(); void goToWorkspace('plans', studio.getState().screen) }} className={big}>📖 Find a plan in the library</button>
              <button type="button" disabled={off} onClick={() => void s.open()} className="rounded-full px-4 py-2.5 text-[15px] font-semibold text-verdigris ring-1 ring-inset ring-verdigris/40 hover:bg-verdigris/10 disabled:opacity-50">Open a downloaded plan…</button>
            </div>
          </section>
        </div>
        <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-walnut-muted">Not sure what to make?
          <button type="button" onClick={() => openChat()} className="font-semibold text-verdigris hover:underline">💬 Chat to design it</button>
          <button type="button" onClick={() => openHelper('describe')} className="font-semibold text-verdigris hover:underline">✨ Describe what you want to make…</button>
        </p>
      </div>
    </div>
  )
}
