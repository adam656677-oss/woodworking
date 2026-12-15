// Shop safety in one place: a card and pre-use checklist for each machine, gear, wood dust and wood health,
// finishing safety, and an emergency card with first aid and the shop's address for the 911 call.
import { useState } from 'react'
import { SPECIES } from '../../library/species'
import { DUST_FACTS, DUST_SOURCE, FINISH_SAFETY, FIRST_AID, GEAR, MACHINES, maskFor, TABLE_SAW_FACTS, TABLE_SAW_SOURCE } from '../safety'

const openLink = (url: string) => void window.aa?.openLink?.(url)
const ADDRESS_KEY = 'aa-shop-address'
const readAddress = () => { try { return localStorage.getItem(ADDRESS_KEY) ?? '' } catch { return '' } }

export function SafetyCenter() {
  const [id, setId] = useState(MACHINES[0].id)
  const [ticked, setTicked] = useState<Record<string, boolean>>({})
  const [wood, setWood] = useState('black-walnut')
  const [address, setAddress] = useState(readAddress)
  const m = MACHINES.find(x => x.id === id)!
  const all = m.checklist.every((_, i) => ticked[`${m.id}:${i}`])
  const sp = SPECIES.find(s => s.id === wood) ?? SPECIES[0]
  const saveAddress = (v: string) => { setAddress(v); try { localStorage.setItem(ADDRESS_KEY, v) } catch { /* private mode: keep it for this visit */ } }
  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <section aria-label="Emergency" className="rounded-lg border-2 border-red-600 bg-red-50 p-4">
        <h2 className="text-xl font-black text-red-900">Emergency: call 911</h2>
        <label className="mt-1 flex flex-col text-sm text-red-900">Your shop&apos;s address (kept on this computer, for whoever makes the call)
          <input aria-label="Shop address" value={address} onChange={e => saveAddress(e.target.value)} placeholder="Street, town" className="mt-1 rounded border border-red-300 px-2 py-1" /></label>
        {address.trim() && <p className="mt-2 text-lg font-bold text-red-900" data-testid="tell-caller">Tell them: {address.trim()}</p>}
        <ul className="mt-2 list-disc pl-6 text-sm text-red-900">{FIRST_AID.map(f => <li key={f}>{f}</li>)}</ul>
      </section>

      <section aria-label="Machine safety">
        <h2 className="mb-2 text-xl font-bold">Machine safety and pre-use checklists</h2>
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Machines">
          {MACHINES.map(x => <button key={x.id} aria-pressed={x.id === id} onClick={() => setId(x.id)} className={`rounded-full border px-3 py-1 text-sm ${x.id === id ? 'border-amber-700 bg-amber-700 text-white' : 'border-stone-400 bg-white hover:bg-stone-100'}`}>{x.name}</button>)}
        </div>
        <article aria-label={m.name} className="grid gap-4 rounded-lg bg-white p-4 shadow-sm md:grid-cols-2">
          <div>
            <h3 className="font-bold">Before you switch it on</h3>
            <ul aria-label="Pre-use checklist" className="mt-1 space-y-1 text-sm">
              {m.checklist.map((c, i) => <li key={c}><label className="flex items-start gap-2"><input type="checkbox" checked={!!ticked[`${m.id}:${i}`]} onChange={e => setTicked({ ...ticked, [`${m.id}:${i}`]: e.target.checked })} className="mt-1" />{c}</label></li>)}
            </ul>
            <p role="status" aria-label="Checklist" className={`mt-2 text-sm font-semibold ${all ? 'text-green-800' : 'text-stone-500'}`}>{all ? '✓ All checked. Ready to cut.' : `${m.checklist.filter((_, i) => ticked[`${m.id}:${i}`]).length} of ${m.checklist.length} checked`}</p>
            <button onClick={() => setTicked(Object.fromEntries(Object.entries(ticked).filter(([k]) => !k.startsWith(`${m.id}:`))))} className="mt-1 text-xs underline">Clear for next time</button>
          </div>
          <div className="text-sm">
            <h3 className="font-bold">What goes wrong</h3>
            <ul className="list-disc pl-5">{m.dangers.map(d => <li key={d}>{d}</li>)}</ul>
            <h3 className="mt-2 font-bold text-red-800">Never</h3>
            <ul className="list-disc pl-5 text-red-900">{m.never.map(d => <li key={d}>{d}</li>)}</ul>
            {m.id === 'table-saw' && <div className="mt-2 rounded bg-stone-100 p-2 text-xs">{TABLE_SAW_FACTS.map(f => <p key={f}>{f}</p>)}<button className="underline" onClick={() => openLink(TABLE_SAW_SOURCE.url)}>{TABLE_SAW_SOURCE.label} ↗</button></div>}
          </div>
        </article>
      </section>

      <section aria-label="Protective gear"><h2 className="mb-1 text-xl font-bold">What to wear</h2>
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[6rem_1fr]">{GEAR.map(g => <div key={g.what} className="contents"><dt className="font-semibold">{g.what}</dt><dd>{g.how}</dd></div>)}</dl>
      </section>

      <section aria-label="Wood dust and wood health" className="rounded-lg bg-white p-4 shadow-sm">
        <h2 className="mb-1 text-xl font-bold">Wood dust and wood health</h2>
        <ul className="list-disc pl-5 text-sm">{DUST_FACTS.map(f => <li key={f}>{f}</li>)}</ul>
        <button className="text-xs underline" onClick={() => openLink(DUST_SOURCE.url)}>{DUST_SOURCE.label} ↗</button>
        <label className="mt-3 flex items-center gap-2 text-sm">Wood <select aria-label="Wood" value={wood} onChange={e => setWood(e.target.value)} className="rounded border px-1">{SPECIES.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <div role="status" aria-label="Wood health" className="mt-2 text-sm">
          <p><b>{sp.name}:</b> {sp.caution || 'Nothing special noted beyond ordinary wood dust.'}</p>
          <p><b>Mask:</b> {maskFor(sp.caution)}</p>
        </div>
      </section>

      <section aria-label="Finishing safety"><h2 className="mb-1 text-xl font-bold">Finishing safety</h2><ul className="list-disc pl-5 text-sm">{FINISH_SAFETY.map(f => <li key={f}>{f}</li>)}</ul></section>
    </div>
  )
}
