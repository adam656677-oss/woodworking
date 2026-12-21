import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ToolbarMenu as Menu } from '../common/ToolbarMenu'
import { studio, useStudio } from '../store'
import { wholeGroup } from '../../assemblies/ops'
import { GroupNameDialog } from '../../assemblies/ui/GroupPanel'
import { ShareDialog } from '../../family/ui/ShareDialog'
import { KidsLookButton } from '../../render/ui/RenderControls'
import { HelpButton } from '../../help/ui/HelpButton'
import { buildCommands, commandHint, entryKey, KIDS_TOOLBAR, makeGroup, TOOLBAR_FOLD_ORDER, TOOLBAR_LAYOUT, type DialogRequest, type StudioCommand, type ToolbarEntry, type ToolbarSection } from '../commands'

function Btn(props: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  const { active, className, ...rest } = props
  return (
    <button
      {...rest}
      aria-pressed={active === undefined ? undefined : active}
      className={`rounded-md px-1.5 py-1 text-[13px] leading-5 disabled:opacity-40 ${active ? 'bg-[#0a84ff] text-white' : 'hover:bg-black/[.06]'} ${className ?? ''}`}
    />
  )
}

const item = 'px-3 py-1 text-left text-sm hover:bg-amber-100'
const btnText = 'rounded px-1.5 py-1 text-[13px] leading-5'
const FOLD_FROM = 768 // narrower than this (phones) the toolbar scrolls sideways instead

/**
 * Which entries fold into their group's "More" menu so the toolbar fits on one row. `width(key)` is an entry's
 * natural width, `more` the "More" button's; the rest is the room the groups have.
 */
export function foldToFit(sections: ToolbarSection[], width: (key: string) => number, more: number, room: number): Set<string> {
  const folded = new Set<string>()
  const GAP = 4, GROUP_EDGE = 5, BETWEEN = 2
  const total = () => sections.reduce((sum, sec, i) => {
    const shown = sec.entries.filter(e => !folded.has(entryKey(e)))
    const n = shown.length + (shown.length < sec.entries.length ? 1 : 0)
    const w = shown.reduce((a, e) => a + width(entryKey(e)), 0) + (shown.length < sec.entries.length ? more : 0)
    return sum + w + Math.max(0, n - 1) * GAP + (i > 0 ? GROUP_EDGE + BETWEEN : 0)
  }, 0)
  for (const key of TOOLBAR_FOLD_ORDER) {
    if (total() <= room) break
    if (sections.some(sec => sec.entries.some(e => entryKey(e) === key))) folded.add(key)
  }
  return folded
}

/**
 * The Master Shop toolbar. Every button and menu item comes from the shared command list, grouped as
 * File, Create, Modify, Joinery, Inspect and Output, so the palette (Ctrl+K) offers exactly the same things.
 */
export function Toolbar() {
  const kidsMode = useStudio(s => s.kidsMode)
  const view = useStudio(s => s.view)
  const measuring = useStudio(s => s.measuring)
  const isolated = useStudio(s => s.isolated)
  const selection = useStudio(s => s.selection)
  const project = useStudio(s => s.project)
  const canUndo = useStudio(s => s.canUndo)
  const canRedo = useStudio(s => s.canRedo)
  const hidden = useStudio(s => s.hidden)
  const [naming, setNaming] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [shared, setShared] = useState<string | null>(null)
  // Commands read the live store; the subscriptions above re-render this when anything they depend on changes.
  const commands = useMemo(() => buildCommands(), [kidsMode, view, measuring, isolated, selection, project, canUndo, canRedo, hidden])
  const byId = useMemo(() => new Map(commands.map(c => [c.id, c])), [commands])
  const sections = kidsMode ? KIDS_TOOLBAR : TOOLBAR_LAYOUT
  const whole = useMemo(() => (kidsMode ? null : wholeGroup(project, selection)), [kidsMode, project, selection])
  const nav = useRef<HTMLElement>(null)
  const sizes = useRef<HTMLDivElement>(null)
  const help = useRef<HTMLDivElement>(null)
  const [folded, setFolded] = useState<Set<string>>(() => new Set())

  // One row: measure every entry at its natural size (in a hidden copy) and fold the least-used into "More" menus.
  useLayoutEffect(() => {
    const el = nav.current, ruler = sizes.current
    if (!el || !ruler) return
    const fit = () => {
      let next = new Set<string>()
      if (el.clientWidth >= FOLD_FROM) {
        const widths = new Map<string, number>()
        ruler.querySelectorAll<HTMLElement>('[data-key]').forEach(n => widths.set(n.dataset.key!, n.getBoundingClientRect().width))
        const pad = parseFloat(getComputedStyle(el).paddingLeft) + parseFloat(getComputedStyle(el).paddingRight)
        // Help sits at the right end; leave a little slack for rounding.
        const room = el.clientWidth - pad - (help.current?.getBoundingClientRect().width ?? 0) - 8
        next = foldToFit(sections, k => widths.get(k) ?? 0, widths.get('more') ?? 0, room)
      }
      setFolded(prev => (prev.size === next.size && [...prev].every(k => next.has(k)) ? prev : next))
    }
    fit()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', fit)
      return () => window.removeEventListener('resize', fit)
    }
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => watch.disconnect()
  }, [sections])

  useEffect(() => {
    const onAsk = (e: Event) => {
      const d = (e as CustomEvent<DialogRequest>).detail
      if (d.kind === 'group') { if (!kidsMode && studio.getState().selection.length > 1) setNaming(true) }
      else if (d.kind === 'share') setSharing(true)
      else setShared(d.message)
    }
    window.addEventListener('aa:toolbar-dialog', onAsk)
    return () => window.removeEventListener('aa:toolbar-dialog', onAsk)
  }, [kidsMode])

  const expand = (id: string): StudioCommand[] => (id.endsWith('*') ? commands.filter(c => c.id.startsWith(id.slice(0, -1))) : byId.has(id) ? [byId.get(id)!] : [])
  const name = (c: StudioCommand) => c.short ?? c.label
  const activeOf = (c: StudioCommand): boolean | undefined =>
    c.id === 'measure' ? measuring : c.id.startsWith('view-') ? view === c.id.slice(5) : c.id === 'isolate' ? !!isolated : undefined

  const entry = (e: ToolbarEntry) => {
    if ('menu' in e) {
      const items = e.items.flatMap(expand)
      return (
        <Menu key={e.menu} label={e.menu} title={e.title}>
          {close => items.map((c, i) => (
            <div key={c.id} role="none" className="flex flex-col">
              {c.id.startsWith('draw-open:') && !items[i - 1]?.id.startsWith('draw-open:') && <div className="border-t border-stone-200 px-3 pt-1 text-xs text-stone-500">Drawings</div>}
              <button role="menuitem" className={item} title={commandHint(c)} disabled={c.disabled} onClick={() => { close(); void c.run() }}>{name(c)}</button>
            </div>
          ))}
        </Menu>
      )
    }
    const c = byId.get(e.id)
    if (!c) return null
    return (
      <Btn key={c.id} title={commandHint(c)} disabled={c.disabled} active={activeOf(c)}
        className={`${e.accent ? 'bg-amber-100 font-semibold' : ''} ${e.strong ? 'font-semibold' : ''}`}
        onClick={() => { void c.run() }}>{e.name ?? name(c)}</Btn>
    )
  }

  /** A group's folded entries, as one "More" menu (a folded menu's items come under its name). */
  const moreMenu = (sec: ToolbarSection, hidden: ToolbarEntry[]) => (
    <Menu key="more" label="⋯" ariaLabel={`More ${sec.group}`} title={`More ${sec.group} commands`}>
      {close => hidden.map(e => {
        const items = 'menu' in e ? e.items.flatMap(expand) : byId.has(e.id) ? [byId.get(e.id)!] : []
        return (
          <div key={entryKey(e)} role="none" className="flex flex-col">
            {'menu' in e && <div className="border-t border-stone-200 px-3 pt-1 text-xs text-stone-500">{e.menu}</div>}
            {items.map(c => <button key={c.id} role="menuitem" className={item} title={commandHint(c)} disabled={c.disabled} onClick={() => { close(); void c.run() }}>{'menu' in e ? name(c) : ('name' in e && e.name) || name(c)}</button>)}
          </div>
        )
      })}
    </Menu>
  )

  return (
    <nav ref={nav} aria-label="Toolbar" className="relative flex flex-wrap items-stretch max-md:flex-nowrap max-md:overflow-x-auto gap-x-0.5 gap-y-1 border-b border-black/10 bg-[#fbfbfd] px-2 py-1">
      {kidsMode && (
        <div className="flex items-center gap-1 pr-1">
          <Btn onClick={() => studio.getState().goto('kids')} title="Back to the Kids' Workshop">⌂ Kids&apos; Workshop</Btn>
          <Btn onClick={() => studio.getState().goto('blocks')} title="Change the blocks this is made from" className="font-semibold">🧱 Back to my blocks</Btn>
          <span className="px-2 text-sm font-bold text-violet-700">In wood</span>
        </div>
      )}
      {sections.map((sec, i) => (
        <div key={sec.group} role="group" aria-label={sec.group} className={`flex shrink-0 flex-col justify-between ${i > 0 || kidsMode ? 'border-l border-stone-200 pl-1' : ''}`}>
          <div className="flex flex-wrap items-center gap-1 max-md:flex-nowrap max-md:whitespace-nowrap">
            {sec.entries.filter(e => !folded.has(entryKey(e))).map(entry)}
            {sec.entries.some(e => folded.has(entryKey(e))) && moreMenu(sec, sec.entries.filter(e => folded.has(entryKey(e))))}
            {kidsMode && sec.group === 'Inspect' && <KidsLookButton />}
          </div>
          <span aria-hidden className="select-none pt-0.5 max-md:hidden text-center text-[10px] leading-3 uppercase tracking-wide text-stone-400">{sec.group}</span>
        </div>
      ))}
      {/* Help (F1) at the right-hand end. */}
      <div ref={help} className="ml-auto flex shrink-0 items-center gap-1" data-toolbar-slot="help"><HelpButton className="rounded px-2 py-1 text-sm hover:bg-stone-200" /></div>
      {/* The ruler: every entry at its natural width, out of sight (and clipped, or it would make the page scroll sideways), for fitting the row. */}
      <div aria-hidden className="pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden">
      <div ref={sizes} className="flex w-max whitespace-nowrap">
        {sections.flatMap(sec => sec.entries).map(e => {
          const c = 'menu' in e ? null : byId.get(e.id)
          return <span key={entryKey(e)} data-key={entryKey(e)} className={`${btnText} ${'menu' in e ? '' : e.accent || e.strong ? 'font-semibold' : ''}`}>{'menu' in e ? <>{e.menu} <span>▾</span></> : e.name ?? (c ? name(c) : '')}</span>
        })}
        <span data-key="more" className={btnText}>⋯</span>
      </div>
      </div>
      {sharing && <ShareDialog onClose={() => setSharing(false)} />}
      {shared && <span role="status" className="self-center rounded bg-green-100 px-2 text-xs text-green-900">{shared}<button aria-label="Dismiss" className="ml-1" onClick={() => setShared(null)}>✕</button></span>}
      {naming && !whole && <GroupNameDialog onDone={n => { setNaming(false); makeGroup(n) }} />}
    </nav>
  )
}
