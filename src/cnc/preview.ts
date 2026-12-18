// A picture of one sheet's toolpaths, to check before cutting: the sheet, each part, and the bit's paths.
import type { Pt, SheetPlan } from './toolpaths'

const COLORS = { part: '#e7d3b0', drill: '#b91c1c', pocket: '#1d4ed8', inside: '#7c3aed', outline: '#15803d' }

export function previewSvg(sheet: SheetPlan): string {
  const L = sheet.length, W = sheet.width
  // Y up in the machine, down in SVG: flip so the picture matches the sheet as it sits on the machine.
  const P = (q: Pt) => `${(q.x).toFixed(3)},${(W - q.y).toFixed(3)}`
  const path = (loops: Pt[][], base: Pt) => loops.map(l => `M${l.map(q => P({ x: q.x + base.x, y: q.y + base.y })).join('L')}Z`).join('')
  const out: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ${L + 2} ${W + 2}" role="img" aria-label="Toolpaths on the sheet">`,
    `<rect x="0" y="0" width="${L}" height="${W}" fill="#faf7f2" stroke="#78716c" stroke-width="0.15"/>`]
  for (const { part, x, y } of sheet.parts) {
    const base = { x, y }
    out.push(`<path d="${path(part.shape, base)}" fill="${COLORS.part}" fill-rule="evenodd" stroke="none"><title>${part.name.replace(/[<&]/g, '')}</title></path>`)
    for (const o of part.ops) {
      if (o.kind === 'drill') { const c = { x: o.at.x + x, y: o.at.y + y }; out.push(`<circle cx="${c.x.toFixed(3)}" cy="${(W - c.y).toFixed(3)}" r="0.2" fill="${COLORS.drill}"/>`); continue }
      const loops = o.kind === 'pocket' ? o.rings : o.loops
      out.push(`<path d="${path(loops, base)}" fill="none" stroke="${COLORS[o.kind]}" stroke-width="0.08"/>`)
    }
  }
  out.push('</svg>')
  return out.join('')
}

export const PREVIEW_KEY: [string, string][] = [['Holes', COLORS.drill], ['Pockets and grooves', COLORS.pocket], ['Cut-outs', COLORS.inside], ['Outlines', COLORS.outline]]
