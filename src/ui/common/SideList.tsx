// The list beside a lesson, species or calculator. Beside the page on a wide screen; on a phone there isn't room for
// both, so it folds into one button above the page that says what is showing, and folds again once one is picked.
import { useEffect, useState, type ReactNode } from 'react'

export function SideList({ what, current, currentKey, children }: { what: string; current: string; currentKey: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  useEffect(() => { setOpen(false) }, [currentKey])
  return (
    <div className="flex min-h-0 shrink-0 flex-col max-md:w-full">
      <button type="button" aria-expanded={open} aria-label={`${what}: ${current}`} onClick={() => setOpen(o => !o)}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-stone-300 bg-white px-3 py-2 text-left md:hidden">
        <span className="min-w-0"><span className="block text-xs text-stone-600">{what}</span><span className="block truncate font-semibold">{current}</span></span>
        <span aria-hidden>{open ? '▴' : '▾'}</span>
      </button>
      <div className={`min-h-0 flex-1 flex-col max-md:[&_li_button]:min-h-11 max-md:[&_li_button]:text-base ${open ? 'flex max-md:mt-2' : 'hidden md:flex'}`}>{children}</div>
    </div>
  )
}
