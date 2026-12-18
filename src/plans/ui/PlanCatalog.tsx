// The plan library: search ready-to-build plans by words and filters, look one over, open it as a design.
import { useMemo, useState } from 'react'
import { serialize } from '../../model/fileFormat'
import { formatInches } from '../../model/units'
import { cutList } from '../../model/cutlist'
import { studio, useStudio } from '../../ui/store'
import { buildPlan, CATALOG, CATEGORIES, planSize, searchCatalog, SKILL_NAMES, type CatalogPlan, type Category, type Skill } from '../catalog'

const ICONS: Record<Category, string> = { Storage: '📚', Furniture: '🪑', Kitchen: '🍽️', Shop: '🔨', Outdoor: '🌳', Gifts: '🎁', 'Toys and games': '🧸' }
const TIMES: [number, string][] = [[1, 'An hour or less'], [3, 'An afternoon'], [8, 'A day'], [20, 'A weekend']]
const hoursText = (h: number) => (h < 1 ? `${Math.round(h * 60)} min` : `${h} hr${h === 1 ? '' : 's'}`)
const stars = (s: Skill) => '★'.repeat(s) + '☆'.repeat(3 - s)

function Details({ plan, onBack }: { plan: CatalogPlan; onBack: () => void }) {
  const pending = useStudio(s => s.pendingReplace)
  const built = useMemo(() => { try { return buildPlan(plan) } catch { return null } }, [plan])
  const size = built && planSize(built)
  const rows = built ? cutList(built).rows : []
  const woods = built ? [...new Set(built.boards.map(b => built.woods.find(w => w.id === b.woodId)?.name ?? b.woodId))] : []
  const open = () => {
    if (!built) return
    studio.getState().openDesignText(serialize(built), { onOpened: () => studio.getState().enterMasterShop() })
  }
  return <section aria-label={plan.name} className="mx-auto flex max-w-3xl flex-col gap-3 rounded-xl border border-stone-300 bg-white p-4 shadow">
    <button type="button" onClick={onBack} className="self-start rounded px-2 py-0.5 text-sm hover:bg-stone-100">← All plans</button>
    <h2 className="text-2xl font-bold">{ICONS[plan.category]} {plan.name}</h2>
    <p>{plan.summary}</p>
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      <dt className="font-semibold">Size</dt><dd>{size ? `${formatInches(size.w)} wide × ${formatInches(size.d)} deep × ${formatInches(size.h)} high` : '—'}</dd>
      <dt className="font-semibold">Skill</dt><dd><span className="text-amber-500">{stars(plan.skill)}</span> {SKILL_NAMES[plan.skill]}</dd>
      <dt className="font-semibold">Time</dt><dd>About {hoursText(plan.hours)}</dd>
      <dt className="font-semibold">Parts</dt><dd>{built?.boards.length ?? 0} parts, {rows.length} different sizes on the cut list</dd>
      <dt className="font-semibold">Wood</dt><dd>{woods.join(', ')}</dd>
      <dt className="font-semibold">Tools</dt><dd>{plan.tools.join(', ')}</dd>
    </dl>
    {plan.steps && <details className="text-sm"><summary className="cursor-pointer font-semibold">How to build it ({plan.steps.length} steps)</summary>
      <ol className="mt-2 list-decimal space-y-1 pl-6">{plan.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
    </details>}
    <p className="text-xs text-stone-600">Opening it makes it your own design: change its sizes{plan.recipe.kind === 'template' ? ' in the Template tab' : ''}, see the cut list, and press Create Build Plan for drawings and steps.</p>
    {!built && <p role="alert" className="text-sm text-red-700">This plan couldn't be built. Try another.</p>}
    <div className="flex justify-end">
      <button type="button" disabled={!built || !!pending} onClick={open} className="rounded bg-amber-700 px-4 py-1.5 font-semibold text-white hover:bg-amber-800 disabled:opacity-50">Open as a design</button>
    </div>
  </section>
}

export function PlanCatalog() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | null>(null)
  const [maxSkill, setMaxSkill] = useState<Skill | null>(null)
  const [maxHours, setMaxHours] = useState<number | null>(null)
  const [kidFriendly, setKidFriendly] = useState(false)
  const [picked, setPicked] = useState<CatalogPlan | null>(null)
  const shown = useMemo(() => searchCatalog(query, { category, maxSkill, maxHours, kidFriendly }), [query, category, maxSkill, maxHours, kidFriendly])
  if (picked) return <div className="min-h-0 flex-1 overflow-y-auto p-4"><Details plan={picked} onBack={() => setPicked(null)} /></div>
  const chip = 'rounded-full border px-3 py-0.5 text-sm aria-pressed:border-amber-800 aria-pressed:bg-amber-100'
  return <div className="flex min-h-0 flex-1 flex-col">
    <section aria-label="Find a plan" className="flex flex-col gap-2 border-b border-stone-300 bg-white px-4 py-2">
      <input aria-label="Search the plan library" placeholder="Search: bookcase, bird, cutting board, garage…" value={query} onChange={e => setQuery(e.target.value)} className="w-full max-w-xl rounded border border-stone-300 px-2 py-1" />
      <div role="group" aria-label="Kind of project" className="flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={category === null} onClick={() => setCategory(null)} className={chip}>All</button>
        {CATEGORIES.map(c => <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(category === c ? null : c)} className={chip}>{ICONS[c]} {c}</button>)}
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-1">Skill
          <select aria-label="Skill" value={maxSkill ?? ''} onChange={e => setMaxSkill(e.target.value ? (Number(e.target.value) as Skill) : null)} className="rounded border border-stone-300 px-1 py-0.5">
            <option value="">Any</option><option value="1">Beginner</option><option value="2">Up to some experience</option>
          </select>
        </label>
        <label className="flex items-center gap-1">Time
          <select aria-label="Time" value={maxHours ?? ''} onChange={e => setMaxHours(e.target.value ? Number(e.target.value) : null)} className="rounded border border-stone-300 px-1 py-0.5">
            <option value="">Any</option>{TIMES.map(([h, l]) => <option key={h} value={h}>{l}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1"><input type="checkbox" checked={kidFriendly} onChange={e => setKidFriendly(e.target.checked)} />Good to build with kids</label>
        <span role="status" className="ml-auto text-stone-500">{shown.length} of {CATALOG.length} plans</span>
      </div>
    </section>
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      {shown.length === 0 ? <p className="mt-16 text-center text-lg text-stone-500">No plans match. Try fewer words or clear a filter.</p> :
        <ul aria-label="Plans" className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-4">
          {shown.map(p => <li key={p.id}>
            <button type="button" aria-label={p.name} onClick={() => setPicked(p)} className="flex h-full w-full flex-col gap-1 rounded-xl border border-stone-300 bg-white p-3 text-left shadow hover:shadow-md">
              <span className="text-3xl" aria-hidden>{ICONS[p.category]}</span>
              <span className="font-bold">{p.name}</span>
              <span className="line-clamp-2 text-xs text-stone-600">{p.summary}</span>
              <span className="mt-auto flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="text-amber-500" title={SKILL_NAMES[p.skill]}>{stars(p.skill)}</span>
                <span className="text-stone-500">{hoursText(p.hours)}</span>
                {p.kidFriendly && <span className="rounded bg-sky-100 px-1.5 py-0.5 text-sky-800">Kid-friendly</span>}
              </span>
            </button>
          </li>)}
        </ul>}
    </div>
  </div>
}
