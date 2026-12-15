// G-code for a CNC router (inches, G20), one file per sheet. Plain moves only (G0, G1, M3, M5, M30), so it runs
// on GRBL machines (Shapeoko, X-Carve, OneFinity, most hobby routers) as well as larger controllers.
// Zero: X and Y at the sheet's front-left corner, Z on the top of the sheet. Z goes negative into the wood.
import { formatInches } from '../model/units'
import { loopLength, type CncSettings, type Op, type Pt, type SheetPlan } from './toolpaths'

const f = (v: number) => (Math.round(v * 10000) / 10000 + 0).toFixed(4).replace(/\.?0+$/, '') || '0'

/** Depths of each pass down to `depth`, evenly split, none deeper than the pass depth. */
export function passes(depth: number, passDepth: number): number[] {
  const n = Math.max(1, Math.ceil(depth / passDepth - 1e-6))
  return Array.from({ length: n }, (_, i) => (depth * (i + 1)) / n)
}

/**
 * Walks a closed loop from its first point and back, splitting it where tabs start and end.
 * Each returned point says whether the bit should be lifted over a tab on the way to it.
 */
export function tabbedLoop(loop: Pt[], tabCount: number, tabLength: number): { p: Pt; up: boolean }[] {
  const total = loopLength(loop)
  if (tabCount < 1 || total <= tabLength * tabCount * 2) return [...loop, loop[0]].map(p => ({ p, up: false }))
  const half = tabLength / 2
  const spans = Array.from({ length: tabCount }, (_, k) => { const c = (total * (k + 0.5)) / tabCount; return [c - half, c + half] as const })
  const inTab = (d: number) => spans.some(([a, b]) => d > a + 1e-9 && d < b + 1e-9)
  const marks = spans.flat().sort((a, b) => a - b)
  const out: { p: Pt; up: boolean }[] = [{ p: loop[0], up: false }]
  let walked = 0
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    for (const m of marks) {
      if (m > walked + 1e-9 && m < walked + len - 1e-9) {
        const k = (m - walked) / len
        out.push({ p: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }, up: inTab(m - 1e-6) })
      }
    }
    walked += len
    out.push({ p: b, up: inTab(walked - 1e-6) })
  }
  return out
}

/** How many tabs an outline gets: about one per foot, at least two. */
export const tabsFor = (loop: Pt[]) => Math.max(2, Math.min(8, Math.round(loopLength(loop) / 12)))

export function gcode(sheet: SheetPlan, s: CncSettings, title: string, index = 1, of = 1): string {
  const out: string[] = []
  const at = (base: Pt, q: Pt): Pt => ({ x: base.x + q.x, y: base.y + q.y })
  const xy = (q: Pt) => `X${f(q.x)} Y${f(q.y)}`
  const clean = (t: string) => t.replace(/[()]/g, '')
  const travel = (q: Pt) => { out.push(`G0 Z${f(s.safeZ)}`, `G0 ${xy(q)}`) }
  const plungeTo = (z: number) => out.push(`G1 Z${f(-z)} F${f(s.plunge)}`)
  const cutLoop = (loop: Pt[], z: number) => {
    plungeTo(z)
    out.push(...[...loop.slice(1), loop[0]].map((q, i) => `G1 ${xy(q)}${i === 0 ? ` F${f(s.feed)}` : ''}`))
  }

  out.push(
    `(${clean(title)} - sheet ${index} of ${of}: ${clean(sheet.material)} ${formatInches(sheet.thickness)} thick, ${formatInches(sheet.width)} x ${formatInches(sheet.length)})`,
    `(Made by A&A Woodworking Studio. Inches.)`,
    `(Bit: ${formatInches(s.bit)} flat end mill. Passes ${formatInches(s.passDepth)} deep. Feed ${s.feed} in/min, plunge ${s.plunge} in/min.)`,
    `(Zero X and Y at the front-left corner of the sheet, Z on the top of the sheet.)`,
    `(Parts: ${sheet.parts.map(p => clean(p.part.name)).join(', ')})`,
    'G20 G90 G17 G94',
    `G0 Z${f(s.safeZ)}`,
    `M3 S${Math.round(s.rpm)}`
  )
  const kinds: Op['kind'][] = ['drill', 'pocket', 'inside', 'outline']
  const titles: Record<Op['kind'], string> = { drill: 'Drill holes', pocket: 'Pockets and grooves', inside: 'Cut-outs', outline: 'Outlines (with tabs)' }
  for (const kind of kinds) {
    const jobs = sheet.parts.flatMap(pl => pl.part.ops.filter(o => o.kind === kind).map(o => ({ pl, o })))
    if (!jobs.length) continue
    out.push(`(${kind === 'outline' && !s.tabs ? 'Outlines' : titles[kind]})`)
    for (const { pl, o } of jobs) {
      const base = { x: pl.x, y: pl.y }
      out.push(`(${clean(pl.part.name)})`)
      if (o.kind === 'drill') {
        travel(at(base, o.at))
        // Peck: down a pass, back out to clear chips, down again.
        for (const z of passes(o.depth, s.passDepth * 2)) { plungeTo(z); out.push(`G0 Z${f(0.05)}`) }
      } else if (o.kind === 'pocket') {
        for (const z of passes(o.depth, s.passDepth)) for (const ring of o.rings) { const r = ring.map(q => at(base, q)); travel(r[0]); cutLoop(r, z) }
      } else if (o.kind === 'inside') {
        for (const loop of o.loops) { const l = loop.map(q => at(base, q)); for (const z of passes(o.depth, s.passDepth)) { travel(l[0]); cutLoop(l, z) } }
      } else {
        const tabTop = Math.max(0, pl.part.thickness - s.tabHeight)
        for (const loop of o.loops) {
          const l = loop.map(q => at(base, q))
          const tabbed = o.tabs ? tabbedLoop(l, tabsFor(l), s.tabWidth + s.bit) : null
          for (const z of passes(o.depth, s.passDepth)) {
            travel(l[0])
            if (!tabbed || z <= tabTop + 1e-6) { cutLoop(l, z); continue }
            plungeTo(z)
            let up = false
            out.push(`G1 F${f(s.feed)}`)
            for (const t of tabbed.slice(1)) {
              if (t.up !== up) { out.push(`G1 Z${f(-(t.up ? tabTop : z))}`); up = t.up }
              out.push(`G1 ${xy(t.p)}`)
            }
          }
        }
      }
    }
  }
  out.push(`G0 Z${f(s.safeZ)}`, 'M5', 'G0 X0 Y0', 'M30', '')
  return out.join('\n')
}
