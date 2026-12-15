// "Suggest joints": a list of the parts that touch with no joint yet, each with a suggested joint you can change or skip.
import { useMemo, useState } from 'react'
import { create } from 'zustand'
import type { JointType } from '../../model/types'
import { studio, useStudio } from '../../ui/store'
import { CONTACT_NAMES, JOINT_NAMES, applySuggestions, suggestJoints } from '../suggest'

const useOpen = create<{ open: boolean }>()(() => ({ open: false }))
export const openJointSuggestions = () => useOpen.setState({ open: true })

export function JointSuggestions() {
  const open = useOpen(s => s.open)
  return open ? <Dialog onClose={() => useOpen.setState({ open: false })} /> : null
}

function Dialog({ onClose }: { onClose: () => void }) {
  const project = useStudio(s => s.project)
  // Worked out once when the dialog opens; adding the joints changes the project, and the list should not shift under you.
  const suggestions = useMemo(() => suggestJoints(project), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [picks, setPicks] = useState<Record<number, JointType | 'none'>>(() => Object.fromEntries(suggestions.map((s, i) => [i, s.pick])))
  const [result, setResult] = useState<{ added: number; skipped: string[] } | null>(null)
  const name = (id: string) => project.boards.find(b => b.id === id)?.name ?? '?'
  const chosen = suggestions.map((s, i) => ({ host: s.host, partner: s.partner, type: picks[i] })).filter((c): c is { host: string; partner: string; type: JointType } => c.type !== 'none')

  const add = () => {
    const out = { added: 0, skipped: [] as string[] }
    studio.getState().apply(p => { const r = applySuggestions(p, chosen); out.added = r.added; out.skipped = r.skipped; return r.added ? r.project : p })
    setResult(out)
  }

  return (
    <div role="dialog" aria-label="Suggested joints" className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-black/30 p-4">
      <div className="flex w-full max-w-3xl flex-col gap-3 rounded-lg bg-white p-4 text-stone-900 shadow-xl">
        <h2 className="text-lg font-bold">Suggested joints</h2>
        {result ? (
          <>
            <p role="status">{result.added} joint{result.added === 1 ? '' : 's'} added. They show in the cut list, the drawings and the build plan.</p>
            {result.skipped.length > 0 && <ul aria-label="Not added" className="list-disc pl-5 text-sm text-amber-800">{result.skipped.map(s => <li key={s}>{s}</li>)}</ul>}
            <div className="flex justify-end"><button onClick={onClose} className="rounded bg-amber-700 px-3 py-1 text-sm font-semibold text-white">Close</button></div>
          </>
        ) : suggestions.length === 0 ? (
          <>
            <p>Every pair of touching parts already has a joint (or no parts touch). Place parts against each other first.</p>
            <div className="flex justify-end"><button onClick={onClose} className="rounded px-3 py-1 text-sm hover:bg-stone-100">Close</button></div>
          </>
        ) : (
          <>
            <p className="text-sm text-stone-600">These parts touch but nothing says how they join. Change a joint, or pick <b>None</b> to skip it.</p>
            <table aria-label="Joints to add" className="w-full text-sm">
              <thead><tr className="text-left text-stone-500"><th className="py-1">Cut in</th><th>Goes in</th><th>Where</th><th>Joint</th><th>Why</th></tr></thead>
              <tbody>
                {suggestions.map((s, i) => (
                  <tr key={`${s.host}|${s.partner}`} className="border-t border-stone-100 align-top">
                    <td className="py-1 pr-2 font-semibold">{name(s.host)}</td>
                    <td className="pr-2">{name(s.partner)}</td>
                    <td className="pr-2 text-stone-500">{CONTACT_NAMES[s.contact]}</td>
                    <td className="pr-2">
                      <select aria-label={`Joint for ${name(s.host)} and ${name(s.partner)}`} value={picks[i]} onChange={e => setPicks(p => ({ ...p, [i]: e.target.value as JointType | 'none' }))} className="rounded border px-1 py-0.5">
                        {s.offers.filter(t => t !== 'joinery').map(t => <option key={t} value={t}>{JOINT_NAMES[t]}</option>)}
                        <option value="none">None</option>
                      </select>
                    </td>
                    <td className="text-xs text-stone-500">{picks[i] === s.pick ? s.why : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-end gap-2">
              <button onClick={onClose} className="rounded px-3 py-1 text-sm hover:bg-stone-100">Cancel</button>
              <button disabled={!chosen.length} onClick={add} className="rounded bg-amber-700 px-3 py-1 text-sm font-semibold text-white disabled:opacity-40">Add {chosen.length} joint{chosen.length === 1 ? '' : 's'}</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
