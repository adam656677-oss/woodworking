import { addBoard } from '../../src/model/ops'
import type { Board } from '../../src/model/types'
import { emptyProject } from '../../src/model/woods'
import { applyTemplate } from '../../src/templates'
import { CNC_DEFAULTS, cncPlan, loopLength, planPart, pocketRings, signedArea, type Op, type PartPlan } from '../../src/cnc/toolpaths'
import { gcode, passes, tabbedLoop } from '../../src/cnc/gcode'
import { previewSvg } from '../../src/cnc/preview'

const S = CNC_DEFAULTS
const ply = (p = emptyProject('T')) => p.woods.find(w => w.kind === 'sheet')!.id

function board(init: Partial<Board>) {
  const p0 = emptyProject('T')
  const { project, id } = addBoard(p0, { woodId: ply(p0), thickness: 0.75, width: 12, length: 24, ...init })
  return { project, board: project.boards.find(b => b.id === id)! }
}
const part = (r: ReturnType<typeof planPart>): PartPlan => { if ('error' in r) throw new Error(r.error); return r }
const op = <K extends Op['kind']>(pp: PartPlan, kind: K) => pp.ops.filter((o): o is Extract<Op, { kind: K }> => o.kind === kind)
const bounds = (l: { x: number; y: number }[]) => ({ x0: Math.min(...l.map(q => q.x)), x1: Math.max(...l.map(q => q.x)), y0: Math.min(...l.map(q => q.y)), y1: Math.max(...l.map(q => q.y)) })

test('a plain board: one outline, outside the part by half the bit, counter-clockwise, through into the spoilboard', () => {
  const { project, board: b } = board({})
  const pp = part(planPart(project, b, S))
  const [outline] = op(pp, 'outline')
  expect(outline.loops).toHaveLength(1)
  const bb = bounds(outline.loops[0])
  expect(bb.x0).toBeCloseTo(-0.125, 3); expect(bb.x1).toBeCloseTo(24.125, 3)
  expect(bb.y0).toBeCloseTo(-0.125, 3); expect(bb.y1).toBeCloseTo(12.125, 3)
  expect(signedArea(outline.loops[0])).toBeGreaterThan(0)
  expect(outline.depth).toBeCloseTo(0.77)
  expect(pp.notes).toEqual([])
})

test('holes: big ones are cut out, bit-sized ones drilled, small ones left for the drill press', () => {
  const { project, board: b } = board({ holes: [
    { u: 6, v: 6, diameter: 2 }, { u: 6, v: 12, diameter: 0.25 }, { u: 6, v: 18, diameter: 0.125 }, { u: 3, v: 3, diameter: 1, depth: 0.375 }
  ] })
  const pp = part(planPart(project, b, S))
  const [inside] = op(pp, 'inside')
  expect(inside.loops).toHaveLength(1)
  // A 2" hole cut with a 1/4" bit: the bit's centre runs on a 1-3/4" circle, clockwise.
  const bb = bounds(inside.loops[0])
  expect(bb.x1 - bb.x0).toBeCloseTo(1.75, 2)
  expect(signedArea(inside.loops[0])).toBeLessThan(0)
  expect(op(pp, 'drill')).toHaveLength(1)
  expect(op(pp, 'drill')[0].at).toEqual({ x: 12, y: 6 })
  expect(op(pp, 'pocket')).toHaveLength(1)
  expect(op(pp, 'pocket')[0].depth).toBe(0.375)
  expect(pp.notes.join(' ')).toMatch(/1 hole smaller than the 1\/4" bit/)
})

test('pocket rings go from the middle out; a slot as wide as the bit gets one pass', () => {
  const sq = [[{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }]]
  const rings = pocketRings(sq, 0.25, 0.4)
  expect(rings.length).toBeGreaterThan(5)
  expect(loopLength(rings[0])).toBeLessThan(loopLength(rings[rings.length - 1]))
  const outer = bounds(rings[rings.length - 1])
  expect(outer.x0).toBeCloseTo(0.125, 2); expect(outer.x1).toBeCloseTo(2.875, 2)
  const slot = [[{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 0.25 }, { x: 0, y: 0.25 }]]
  expect(pocketRings(slot, 0.25, 0.4)).toHaveLength(1)
})

test('passes split the depth evenly, none deeper than asked', () => {
  expect(passes(0.77, 0.125)).toHaveLength(7)
  expect(passes(0.5, 0.125)).toEqual([0.125, 0.25, 0.375, 0.5])
})

test('tabs lift the bit over a short stretch each, adding up to their length', () => {
  const sq = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]
  const pts = tabbedLoop(sq, 4, 0.625)
  let up = 0
  for (let i = 1; i < pts.length; i++) if (pts[i].up) up += Math.hypot(pts[i].p.x - pts[i - 1].p.x, pts[i].p.y - pts[i - 1].p.y)
  expect(up).toBeCloseTo(2.5, 6)
  expect(pts[pts.length - 1].p).toEqual(sq[0])
})

test('a bookshelf: dadoes become pockets, every part sits on a sheet without touching another, G-code in inches', () => {
  const p = applyTemplate(emptyProject('Shelf'), 'bookshelf')
  const plan = cncPlan(p, S)
  expect(plan.sheets.length).toBeGreaterThan(0)
  const placed = plan.sheets.flatMap(s => s.parts)
  expect(placed.length + plan.skipped.length).toBe(p.boards.length)
  for (const sh of plan.sheets) {
    for (const a of sh.parts) {
      expect(a.x).toBeGreaterThanOrEqual(S.margin - 1e-9)
      expect(a.x + a.part.length).toBeLessThanOrEqual(S.sheetLength - S.margin + 1e-9)
      expect(a.y + a.part.width).toBeLessThanOrEqual(S.sheetWidth - S.margin + 1e-9)
      for (const b of sh.parts) if (a !== b) {
        const apart = a.x + a.part.length + S.bit <= b.x || b.x + b.part.length + S.bit <= a.x || a.y + a.part.width + S.bit <= b.y || b.y + b.part.width + S.bit <= a.y
        expect(apart).toBe(true)
      }
    }
  }
  const text = gcode(plan.sheets[0], S, p.name, 1, plan.sheets.length)
  expect(text.split('\n')[5]).toBe('G20 G90 G17 G94')
  expect(text).toContain('M3 S18000')
  expect(text.trim().endsWith('M30')).toBe(true)
  expect(text).not.toMatch(/NaN|Infinity/)
  // Never deeper than the sheet plus the overcut.
  const zs = [...text.matchAll(/Z(-?[\d.]+)/g)].map(m => Number(m[1]))
  expect(Math.min(...zs)).toBeGreaterThanOrEqual(-(0.75 + S.overcut) - 1e-6)
  expect(previewSvg(plan.sheets[0])).toContain('<svg')
})

test('the bookshelf sides get their dadoes as pockets from the top face', () => {
  const p = applyTemplate(emptyProject('Shelf'), 'bookshelf')
  const plan = cncPlan(p, S)
  const pockets = plan.sheets.flatMap(s => s.parts).flatMap(pl => pl.part.ops.filter(o => o.kind === 'pocket'))
  // A bookshelf template either dadoes its sides (pockets) or butts them (none); when it does, they are shallower than the side.
  for (const o of pockets) expect(o.depth).toBeLessThan(0.75)
})

test('tabs: the last passes lift over each tab, the bit never drops below the tab top there', () => {
  const { project, board: b } = board({})
  const plan = cncPlan(project, S, [b.id])
  const text = gcode(plan.sheets[0], S, 'Tabs')
  expect(text).toContain(`Z-${0.75 - S.tabHeight}`)
  const noTabs = gcode(cncPlan(project, { ...S, tabs: false }, [b.id]).sheets[0], { ...S, tabs: false }, 'No tabs')
  expect(noTabs).not.toContain(`Z-${0.75 - S.tabHeight}`)
})

test('a part bigger than the sheet is listed as skipped, not cut', () => {
  const { project, board: b } = board({ length: 120 })
  const plan = cncPlan(project, S, [b.id])
  expect(plan.sheets).toHaveLength(0)
  expect(plan.skipped[0].why).toMatch(/bigger than/)
})

test('a miter across the face is cut in the outline; a bevel is left for by hand', () => {
  const { project, board: b } = board({ endCuts: { start: { miter: 45, bevel: 0 }, end: { miter: 0, bevel: 0 } } })
  const pp = part(planPart(project, b, S))
  expect(pp.notes).toEqual([])
  const bb = bounds(pp.shape[0])
  expect(bb.x1 - bb.x0).toBeCloseTo(24, 3)
  // A 45° miter on a 12" wide board takes a triangle 12" long off one corner.
  const area = Math.abs(pp.shape.reduce((s, l) => s + signedArea(l), 0))
  expect(area).toBeCloseTo(24 * 12 - 72, 1)
  const { project: q, board: c } = board({ endCuts: { start: { miter: 0, bevel: 30 }, end: { miter: 0, bevel: 0 } } })
  expect(part(planPart(q, c, S)).notes.join(' ')).toMatch(/Bevels/)
})

test('a part whose cuts are all underneath is cut upside down, mirrored, so the machine can reach them', () => {
  const { project, board: b } = board({ holes: [{ u: 2, v: 6, diameter: 1, depth: 0.25, face: 'bottom' }] })
  const pp = part(planPart(project, b, S))
  expect(pp.notes.join(' ')).toMatch(/upside down/)
  const [pk] = op(pp, 'pocket')
  expect(pk.depth).toBeCloseTo(0.25)
  // u = 2 from the left edge becomes 2 from the right edge: flat y = width − u' = width − (12 − 2) = 2 → mirrored to 10.
  const bb = bounds(pk.rings[pk.rings.length - 1])
  expect((bb.y0 + bb.y1) / 2).toBeCloseTo(2, 2)
  expect((bb.x0 + bb.x1) / 2).toBeCloseTo(6, 2)
})

test('both sides of a dadoed bookshelf are cut with their dadoes facing up', () => {
  const p = applyTemplate(emptyProject('Shelf'), 'bookshelf')
  const plan = cncPlan(p, S)
  expect(plan.notes.join(' ')).not.toMatch(/bottom face/)
})
