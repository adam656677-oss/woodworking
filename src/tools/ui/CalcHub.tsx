// The calculator hub: one search box over every shop calculator, grouped. The first eight are the hand-built
// everyday calculators; the rest are drawn from plain data (src/tools/hub), each showing its answer and how.
import { SideList } from '../../ui/common/SideList'
import { useMemo, useState } from 'react'
import { byGroup, HUB, hubCalc, runCalc, type HubCalc } from '../hub'
import { searchCalcs } from '../hub/search'
import { Calculator, CALCS, type CalcId } from './Calculators'

const EVERYDAY = 'Everyday'
/** Search words for the hand-built calculators. */
const BUILT_IN_WORDS: Record<CalcId, string[]> = {
  bf: ['bf', 'lumber', 'how much wood', 'board foot'], fraction: ['add fractions', 'tape measure', 'feet and inches'],
  spacing: ['balusters', 'slats', 'evenly spaced', 'pickets'], miter: ['crown moulding', 'bevel', 'compound angle', 'miter saw'],
  drawer: ['drawer box', 'slides', 'graduated drawers'], golden: ['golden ratio', 'fibonacci', 'proportion'],
  shellac: ['pound cut', 'flakes', 'alcohol'], epoxy: ['resin', 'river table', 'pour']
}

type Item = { key: string; name: string; words: string[]; group: string }
const ITEMS: Item[] = [
  ...CALCS.map(([id, name]) => ({ key: `b:${id}`, name, words: BUILT_IN_WORDS[id], group: EVERYDAY })),
  ...HUB.map(c => ({ key: c.id, name: c.name, words: c.words, group: c.group }))
]
/** How many calculators the hub holds, built-in ones included. */
export const CALC_COUNT = ITEMS.length

export function CalcHub() {
  const [key, setKey] = useState('b:bf')
  const [q, setQ] = useState('')
  const found = useMemo(() => searchCalcs(ITEMS, q), [q])
  const groups = useMemo(() => {
    if (q.trim()) return [['Matches', found]] as [string, Item[]][]
    const hub = byGroup(HUB).map(([g, l]) => [g, l.map(c => ITEMS.find(i => i.key === c.id)!)] as [string, Item[]])
    return [[EVERYDAY, ITEMS.filter(i => i.group === EVERYDAY)] as [string, Item[]], ...hub]
  }, [q, found])
  const item = ITEMS.find(i => i.key === key) ?? ITEMS[0]
  return (
    <div className="flex gap-4 max-md:flex-col md:gap-6">
      <SideList what="Calculator" current={item.name} currentKey={item.key}>
      <div className="flex shrink-0 flex-col gap-2 md:w-72">
        <input type="search" aria-label="Search calculators" placeholder={`Search ${CALC_COUNT} calculators (try "stain")`} value={q} onChange={e => setQ(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && found[0]) setKey(found[0].key) }} className="rounded border border-stone-300 px-2 py-1 text-sm" />
        <ul aria-label="Calculators" className="max-h-[70vh] overflow-y-auto pr-1">
          {groups.map(([g, list]) => (
            <li key={g} className="mb-2">
              <h3 className="px-2 text-xs font-semibold uppercase tracking-wide text-stone-500">{g}</h3>
              <ul aria-label={g}>
                {list.map(i => <li key={i.key}><button aria-current={i.key === key ? 'true' : undefined} onClick={() => setKey(i.key)} className={`w-full rounded px-2 py-1 text-left text-sm ${i.key === key ? 'bg-amber-100 font-semibold' : 'hover:bg-stone-100'}`}>{i.name}</button></li>)}
              </ul>
            </li>
          ))}
          {q.trim() && !found.length && <li className="px-2 text-sm text-stone-500">No calculator matches "{q}". Try fewer or other words.</li>}
        </ul>
      </div>
      </SideList>
      <section aria-label={item.name} className="min-w-0 max-w-3xl flex-1">
        <h2 className="mb-1 text-xl font-bold">{item.name}</h2>
        <p className="mb-3 text-xs text-stone-500">{item.group}</p>
        {item.key.startsWith('b:') ? <Calculator key={item.key} id={item.key.slice(2) as CalcId} /> : <HubForm key={item.key} calc={hubCalc(item.key)!} />}
      </section>
    </div>
  )
}

/** Any hub calculator: its boxes, then the answer and how it was worked out. */
export function HubForm({ calc }: { calc: HubCalc }) {
  const [raw, setRaw] = useState<Record<string, string>>(() => Object.fromEntries(calc.inputs.map(i => [i.key, i.value])))
  const a = runCalc(calc, raw)
  const set = (k: string, v: string) => setRaw({ ...raw, [k]: v })
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        {calc.inputs.map(i => i.kind === 'choice'
          ? <label key={i.key} className="flex flex-col text-xs">{i.label}<select aria-label={i.label} value={raw[i.key]} onChange={e => set(i.key, e.target.value)} className="rounded border border-stone-300 px-2 py-1 text-sm">{i.choices.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}</select></label>
          : <label key={i.key} className="flex flex-col text-xs">{i.label}{i.kind === 'number' && i.unit ? ` (${i.unit})` : i.kind === 'inches' ? ' (inches)' : ''}<input aria-label={i.label} inputMode={i.kind === 'number' ? 'decimal' : 'text'} value={raw[i.key]} onChange={e => set(i.key, e.target.value)} className="w-32 rounded border border-stone-300 px-2 py-1 text-sm" /></label>)}
      </div>
      <section role="status" aria-label={calc.name} className="rounded-lg bg-white p-4 text-sm shadow-sm">
        {'error' in a
          ? <p className="text-red-700">{a.error}</p>
          : <>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">{a.lines.map(l => <div key={l.label} className="contents"><dt className="text-stone-600">{l.label}</dt><dd className="font-bold">{l.value}</dd></div>)}</dl>
              <p className="mt-2 text-xs text-stone-600">{a.how}</p>
              {a.note && <p className="mt-1 text-xs text-amber-800">{a.note}</p>}
            </>}
      </section>
    </div>
  )
}
