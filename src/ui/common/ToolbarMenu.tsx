import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

/** Accessible dropdown with keyboard navigation and a stable trigger name. */
export function ToolbarMenu({ label, title, ariaLabel, children }: { label: string; title?: string; /** A name for screen readers when the label is only a symbol. */ ariaLabel?: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  // Placed on the screen, not inside the toolbar, so a toolbar that scrolls sideways (on a phone) doesn't cut it off.
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const lastFirst = useRef(false)
  const items = () => Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)') ?? [])
  const close = () => { setOpen(false); trigger.current?.focus() }

  useEffect(() => {
    if (!open) return
    const r = trigger.current?.getBoundingClientRect()
    if (r) setAt({ left: Math.max(4, Math.min(r.left, window.innerWidth - 220)), top: r.bottom })
    const available = items()
    const first = lastFirst.current ? available[available.length - 1] : available[0]
    if (first) first.focus()
    else menu.current?.focus()
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  return (
    <div ref={root} className="relative" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false)
    }} onKeyDown={event => {
      if (open && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close() }
    }}>
      <button ref={trigger} type="button" title={title} aria-label={ariaLabel} id={`${id}-trigger`} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
        className="rounded px-1.5 py-1 text-[13px] leading-5 hover:bg-stone-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-700"
        onClick={() => { lastFirst.current = false; setOpen(value => !value) }}
        onKeyDown={event => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          event.preventDefault()
          event.stopPropagation()
          lastFirst.current = event.key === 'ArrowUp'
          if (open) {
            const available = items()
            available[lastFirst.current ? available.length - 1 : 0]?.focus()
          } else setOpen(true)
        }}>{ariaLabel ? label : <>{label} <span>▾</span></>}</button>
      {open && <div ref={menu} id={id} role="menu" aria-labelledby={`${id}-trigger`} tabIndex={-1}
        style={at ? { left: at.left, top: at.top } : undefined}
        className="fixed z-40 flex max-h-[70vh] min-w-40 flex-col overflow-y-auto rounded border border-stone-300 bg-white py-1 shadow-lg"
        onKeyDown={event => {
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
          event.preventDefault()
          event.stopPropagation()
          const available = items()
          if (!available.length) return
          const current = available.indexOf(document.activeElement as HTMLButtonElement)
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? available.length - 1 : event.key === 'ArrowDown' ? (current + 1) % available.length : (current - 1 + available.length) % available.length
          available[next]?.focus()
        }}>{children(close)}</div>}
    </div>
  )
}
