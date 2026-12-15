// The pattern library: each pattern is drawn by the app from a few sizes you can change, so it always prints at true
// size, can be checked before cutting, and saves for a laser or CNC. Projects without one here link to free patterns.
import { circle, empty, move, pt, rect, rotate, smooth, star, TAU, type Loop, type Pt, type Shape } from './geometry'

export type Param = { key: string; label: string; value: number; min: number; max: number; step: number; inches?: boolean }
export type PatternGroup = 'Practice' | 'Ornaments and holidays' | 'Puzzles' | 'Signs and hangers' | 'Fretwork' | 'Bowls and baskets'
export const PATTERN_GROUPS: PatternGroup[] = ['Practice', 'Ornaments and holidays', 'Puzzles', 'Signs and hangers', 'Fretwork', 'Bowls and baskets']

export type Pattern = {
  id: string
  name: string
  group: PatternGroup
  level: number
  about: string
  /** Stock thickness the pattern is meant for, inches. */
  thickness: number
  params: Param[]
  make(p: Record<string, number>): Shape
}

const P = (key: string, label: string, value: number, min: number, max: number, step = 0.25, inches = true): Param => ({ key, label, value, min, max, step, inches })
export const defaults = (pat: Pattern) => Object.fromEntries(pat.params.map(p => [p.key, p.value]))
/** Clamp each size to its allowed range, so a typed number can't break a pattern. */
export const clampParams = (pat: Pattern, v: Record<string, number>) =>
  Object.fromEntries(pat.params.map(p => [p.key, Math.min(p.max, Math.max(p.min, Number.isFinite(v[p.key]) ? v[p.key] : p.value))]))

/** The same "random" layout every time for the same seed. */
function seeded(seed: number) {
  let a = Math.floor(seed) * 2654435761 >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/** A smooth open curve through points (Catmull-Rom, ends held). */
function smoothOpen(ctrl: Pt[], per = 8): Pt[] {
  const out: Pt[] = []
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)]
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      out.push(pt(f(p0.x, p1.x, p2.x, p3.x), f(p0.y, p1.y, p2.y, p3.y)))
    }
  }
  out.push(ctrl[ctrl.length - 1])
  return out
}

/** A heart from two round lobes meeting in a point at the top and a point at the bottom (both cut as corners). */
const heart = (c: Pt, w: number): Loop => {
  const r = w / 4, out: Loop = [pt(c.x, c.y - w * 0.55)]
  const lobe = (cx: number, from: number, to: number) => { for (let i = 0; i <= 16; i++) { const a = from + ((to - from) * i) / 16; out.push(pt(cx + r * Math.cos(a), c.y + w * 0.12 + r * Math.sin(a))) } }
  lobe(c.x + r, -0.7, Math.PI)
  lobe(c.x - r, 0, Math.PI + 0.7)
  return out
}
const diamond = (c: Pt, w: number, h: number, a = 0): Loop => rotate([pt(c.x, c.y - h / 2), pt(c.x + w / 2, c.y), pt(c.x, c.y + h / 2), pt(c.x - w / 2, c.y)], a, c)

export const PATTERNS: Pattern[] = [
  {
    id: 'practice', name: 'Practice sheet: lines, curves, circles, corners', group: 'Practice', level: 1, thickness: 0.75,
    about: 'Cut each line from the edge in order, top to bottom. Stay on the line, feed gently, and let the blade do the work.',
    params: [P('w', 'Board width', 7, 5, 11), P('h', 'Board height', 9, 6, 14)],
    make: v => {
      const s = empty(), W = v.w, H = v.h, rows = 6, gap = H / (rows + 1)
      s.outline.push(rect(0, 0, W, H))
      const y = (i: number) => H - gap * (i + 1)
      const end = W - 1
      s.lines.push([pt(0, y(0)), pt(end, y(0))])
      s.lines.push(smoothOpen(Array.from({ length: 7 }, (_, i) => pt((i / 6) * end, y(1) + 0.35 * Math.sin((i / 6) * Math.PI * 2)))))
      s.lines.push(smoothOpen(Array.from({ length: 13 }, (_, i) => pt((i / 12) * end, y(2) + 0.3 * Math.sin((i / 12) * Math.PI * 6)))))
      s.lines.push(Array.from({ length: 9 }, (_, i) => pt((i / 8) * end, y(3) + (i % 2 ? 0.35 : -0.35))))
      const zigY = y(4)
      s.lines.push([pt(0, zigY), pt(end * 0.25, zigY), pt(end * 0.25, zigY + 0.4), pt(end * 0.5, zigY + 0.4), pt(end * 0.5, zigY - 0.4), pt(end * 0.75, zigY - 0.4), pt(end * 0.75, zigY), pt(end, zigY)])
      const cy = y(5)
      for (const [x, r] of [[1.2, 0.6], [3, 0.45], [4.5, 0.3]] as const) if (x + r < W) s.lines.push([...circle(pt(x, cy), r), circle(pt(x, cy), r)[0]])
      s.labels = ['Straight', 'Gentle curve', 'Tight curves', 'Points', 'Square corners', 'Circles'].map((t, i) => ({ at: pt(end + 0.1, y(i) + 0.08), text: t, size: 0.16 }))
      return s
    }
  },
  {
    id: 'star-ornament', name: 'Star ornament', group: 'Ornaments and holidays', level: 1, thickness: 0.5,
    about: 'Cut the straight sides into each valley, back out, and come in from the other side. Drill the hanging hole first.',
    params: [P('size', 'Size (tip to tip)', 3.5, 2, 8), P('points', 'Points', 5, 4, 8, 1, false), P('fat', 'How fat (0.3 to 0.6)', 0.45, 0.3, 0.6, 0.05, false)],
    make: v => {
      const s = empty(), r = v.size / 2
      s.outline.push(star(pt(0, 0), r, Math.round(v.points), v.fat))
      s.drills.push({ at: pt(0, r * (0.62 - v.fat * 0.3)), d: 1 / 8 })
      return s
    }
  },
  {
    id: 'tree-ornament', name: 'Christmas tree ornament', group: 'Ornaments and holidays', level: 1, thickness: 0.5,
    about: 'Three tiers and a trunk, with a star cut out of the middle once you are ready for an inside cut.',
    params: [P('h', 'Height', 4, 2.5, 10), P('starHole', 'Star cut-out (1 yes, 0 no)', 1, 0, 1, 1, false)],
    make: v => {
      const s = empty(), H = v.h, W = H * 0.75, trunk = H * 0.15
      const tiers = [[0.15, 1], [0.45, 0.78], [0.72, 0.55]] as const
      const pts: Pt[] = [pt(-W * 0.09, 0), pt(W * 0.09, 0), pt(W * 0.09, trunk)]
      for (const [y0, w] of tiers) { pts.push(pt((W / 2) * w, trunk + (H - trunk) * y0 - (y0 === 0.15 ? (H - trunk) * 0.15 : 0))); pts.push(pt((W / 2) * w * 0.45, trunk + (H - trunk) * (y0 + 0.13))) }
      pts.pop(); pts.push(pt(0, H))
      const right = pts.slice(2)
      const left = right.slice(0, -1).reverse().map(p => pt(-p.x, p.y))
      s.outline.push([pts[0], pts[1], ...right, ...left])
      if (v.starHole >= 0.5) s.holes.push(star(pt(0, trunk + (H - trunk) * 0.32), H * 0.09, 5, 0.45))
      s.drills.push({ at: pt(0, H - Math.max(0.5, H * 0.12)), d: 1 / 8 })
      return s
    }
  },
  {
    id: 'snowflake', name: 'Snowflake ornament', group: 'Ornaments and holidays', level: 3, thickness: 0.25,
    about: 'Six arms with small inside cuts. Drill every entry hole first, cut the inside shapes, then cut the outline last so the piece stays strong while you work.',
    params: [P('size', 'Size (tip to tip)', 4, 3, 8), P('holes', 'Cut-outs on each arm', 2, 1, 3, 1, false)],
    make: v => {
      const s = empty(), R = v.size / 2
      const ctrl: Pt[] = []
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 2 + (i / 6) * TAU
        ctrl.push(pt(R * Math.cos(a), R * Math.sin(a)))
        ctrl.push(pt(R * 0.62 * Math.cos(a + 0.22), R * 0.62 * Math.sin(a + 0.22)))
        ctrl.push(pt(R * 0.42 * Math.cos(a + Math.PI / 6), R * 0.42 * Math.sin(a + Math.PI / 6)))
        ctrl.push(pt(R * 0.62 * Math.cos(a + Math.PI / 3 - 0.22), R * 0.62 * Math.sin(a + Math.PI / 3 - 0.22)))
      }
      s.outline.push(ctrl)
      s.holes.push(rotate(circle(pt(0, 0), R * 0.12, 6), Math.PI / 6))
      const n = Math.round(v.holes)
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 2 + (i / 6) * TAU
        // Spread the cut-outs from 0.3 to 0.66 of the way out, each no longer than 60% of the space it has.
        const space = n > 1 ? 0.36 / (n - 1) : 0.36
        const len = Math.min(0.16, space * 0.6) * R
        for (let k = 0; k < n; k++) {
          const r = R * (n > 1 ? 0.3 + k * space : 0.46)
          s.holes.push(diamond(pt(r * Math.cos(a), r * Math.sin(a)), len * 0.45, len, a - Math.PI / 2))
        }
      }
      s.drills.push({ at: pt(0, R * 0.82), d: 1 / 16 })
      return s
    }
  },
  {
    id: 'jigsaw', name: 'Jigsaw puzzle (pick the pieces)', group: 'Puzzles', level: 2, thickness: 0.25,
    about: 'Glue a picture to thin plywood, then cut the rows first and the columns after. Kids\' puzzles want pieces of 1-1/2" or more.',
    params: [P('w', 'Width', 8, 3, 16), P('h', 'Height', 6, 3, 16), P('cols', 'Pieces across', 4, 2, 12, 1, false), P('rows', 'Pieces down', 3, 2, 12, 1, false), P('seed', 'Shuffle the tabs', 1, 1, 99, 1, false)],
    make: v => {
      const s = empty(), cols = Math.round(v.cols), rows = Math.round(v.rows), cw = v.w / cols, ch = v.h / rows
      const rnd = seeded(v.seed)
      const tab = [[0, 0], [0.36, 0], [0.4, 0.1], [0.33, 0.22], [0.4, 0.32], [0.5, 0.34], [0.6, 0.32], [0.67, 0.22], [0.6, 0.1], [0.64, 0], [1, 0]]
      const edge = (a: Pt, b: Pt) => {
        const L = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, side = rnd() < 0.5 ? 1 : -1
        return smoothOpen(tab.map(([t, nn]) => pt(a.x + ux * t * L - uy * nn * L * side, a.y + uy * t * L + ux * nn * L * side)), 6)
      }
      s.outline.push(rect(0, 0, v.w, v.h))
      for (let r = 1; r < rows; r++) { const line: Pt[] = []; for (let c = 0; c < cols; c++) { const seg = edge(pt(c * cw, r * ch), pt((c + 1) * cw, r * ch)); line.push(...(c ? seg.slice(1) : seg)) } s.lines.push(line) }
      for (let c = 1; c < cols; c++) { const line: Pt[] = []; for (let r = 0; r < rows; r++) { const seg = edge(pt(c * cw, r * ch), pt(c * cw, (r + 1) * ch)); line.push(...(r ? seg.slice(1) : seg)) } s.lines.push(line) }
      return s
    }
  },
  {
    id: 'door-hanger', name: 'Door hanger', group: 'Signs and hangers', level: 2, thickness: 0.25,
    about: 'Cut the slit in from the edge to the knob hole. Paint or burn a name on it once sanded.',
    params: [P('w', 'Width', 4, 3, 6), P('h', 'Height', 9, 6, 12), P('knob', 'Knob hole', 1.75, 1.25, 2.25, 0.125)],
    make: v => {
      const s = empty(), r = v.knob / 2, cy = v.h - r - 0.6
      s.outline.push(rect(0, 0, v.w, v.h, 0.6))
      s.holes.push(circle(pt(v.w / 2, cy), r))
      s.lines.push([pt(v.w, cy - r * 0.2), pt(v.w / 2 + r * 0.98, cy - r * 0.2)])
      return s
    }
  },
  {
    id: 'napkin-holder', name: 'Napkin holder side (cut two)', group: 'Signs and hangers', level: 2, thickness: 0.5,
    about: 'Stack two blanks with tape and cut both sides at once so they match. Join them with a 6" base.',
    params: [P('w', 'Width', 6, 4, 8), P('h', 'Height', 5, 3.5, 7)],
    make: v => {
      const s = empty(), W = v.w, H = v.h, r = W / 2, base = Math.max(0.5, H - r)
      const arch: Pt[] = [pt(0, 0), pt(W, 0), pt(W, base)]
      for (let i = 1; i < 24; i++) { const a = (i / 24) * Math.PI; arch.push(pt(r + r * Math.cos(a), base + r * Math.sin(a) * ((H - base) / r))) }
      arch.push(pt(0, base))
      s.outline.push(arch)
      s.holes.push(heart(pt(W / 2, base + (H - base) * 0.2), Math.min(W, H) * 0.38))
      return s
    }
  },
  {
    id: 'bookmark', name: 'Fretwork bookmark', group: 'Fretwork', level: 3, thickness: 0.125,
    about: 'Thin hardwood (1/8") cut with a #2/0 or #1 blade. Back it with scrap plywood so the thin wood doesn\'t flutter.',
    params: [P('w', 'Width', 1.75, 1.25, 2.5, 0.125), P('h', 'Length', 6, 4, 8)],
    make: v => {
      const s = empty(), W = v.w, H = v.h
      s.outline.push(rect(0, 0, W, H, W * 0.3))
      s.drills.push({ at: pt(W / 2, H - 0.35), d: 1 / 8 })
      const n = Math.max(3, Math.floor((H - 1.3) / (W * 0.55)))
      const step = (H - 1.4) / n
      for (let i = 0; i < n; i++) {
        const c = pt(W / 2, 0.5 + step * (i + 0.5))
        s.holes.push(i % 2 ? diamond(c, W * 0.45, step * 0.6) : circle(c, Math.min(W * 0.22, step * 0.3)))
        s.holes.push(diamond(pt(W * 0.17, c.y), W * 0.12, step * 0.35))
        s.holes.push(diamond(pt(W * 0.83, c.y), W * 0.12, step * 0.35))
      }
      return s
    }
  },
  {
    id: 'luminary', name: 'Candle luminary panel (cut four)', group: 'Fretwork', level: 3, thickness: 0.25,
    about: 'Four panels of stars for a box around an LED candle (never a flame against wood). Stack-cut all four together.',
    params: [P('w', 'Panel width', 4, 3, 6), P('h', 'Panel height', 6, 4, 9), P('stars', 'Stars', 9, 4, 16, 1, false), P('seed', 'Shuffle the stars', 3, 1, 99, 1, false)],
    make: v => {
      const s = empty(), W = v.w, H = v.h, rnd = seeded(v.seed)
      s.outline.push(rect(0, 0, W, H))
      const placed: [Pt, number][] = []
      for (let tries = 0; placed.length < Math.round(v.stars) && tries < 600; tries++) {
        const r = 0.2 + rnd() * 0.3
        const c = pt(0.45 + r + rnd() * (W - 0.9 - 2 * r), 0.45 + r + rnd() * (H - 0.9 - 2 * r))
        if (placed.every(([p, q]) => Math.hypot(p.x - c.x, p.y - c.y) > r + q + 0.3)) placed.push([c, r])
      }
      for (const [c, r] of placed) s.holes.push(star(c, r, 5, 0.5, Math.PI / 2 + (rnd() - 0.5) * 0.6))
      return s
    }
  },
  {
    id: 'lattice-trivet', name: 'Lattice trivet', group: 'Fretwork', level: 3, thickness: 0.75,
    about: 'A grid of rounded openings. Use a hardwood and a #5 or #7 blade; keep the bars at least 3/8" wide so it stays strong under a hot pot.',
    params: [P('size', 'Size', 7, 5, 10), P('n', 'Openings across', 4, 3, 7, 1, false), P('bar', 'Bar width', 0.375, 0.25, 0.75, 0.0625)],
    make: v => {
      const s = empty(), S = v.size, n = Math.round(v.n), bar = v.bar, rim = Math.max(bar, 0.5)
      s.outline.push(rect(0, 0, S, S, 0.75))
      const cell = (S - 2 * rim - (n - 1) * bar) / n
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s.holes.push(rect(rim + i * (cell + bar), rim + j * (cell + bar), cell, cell, cell * 0.3))
      return s
    }
  },
  {
    id: 'ring-bowl', name: 'Stacked-ring bowl (bevel-cut rings)', group: 'Bowls and baskets', level: 5, thickness: 0.75,
    about: 'Tilt the table to the angle below and cut each ring with the waste on the same side, from a drilled entry hole at the same angle. Stack and glue the rings: they nest into a bowl.',
    params: [P('d', 'Blank diameter', 8, 5, 14), P('t', 'Board thickness', 0.75, 0.5, 1.5, 0.125), P('angle', 'Table tilt (°)', 30, 15, 40, 1, false)],
    make: v => {
      const s = empty(), R = v.d / 2, ring = v.t * Math.tan((v.angle * Math.PI) / 180)
      s.outline.push(circle(pt(0, 0), R))
      const rings: number[] = []
      for (let r = R - ring; r > Math.max(1, ring * 1.5); r -= ring) rings.push(r)
      for (const r of rings) s.holes.push(circle(pt(0, 0), r))
      s.labels = [{ at: pt(-R, -R - 0.35), text: `${rings.length} rings, each ${(ring).toFixed(3)}" wide at ${v.angle}°; the middle disc is the bottom.`, size: 0.15 }]
      return s
    }
  },
  {
    id: 'basket', name: 'Collapsible basket (one spiral cut)', group: 'Bowls and baskets', level: 4, thickness: 0.75,
    about: 'Tilt the table 3° to 6° and cut the whole spiral in one go, always turning the same way. Pull the middle down and it becomes a basket; add a handle across the top.',
    params: [P('d', 'Blank diameter', 9, 6, 14), P('gap', 'Spiral spacing', 0.375, 0.25, 0.75, 0.0625)],
    make: v => {
      const s = empty(), R = v.d / 2, g = v.gap, r0 = 0.6
      s.outline.push(circle(pt(0, 0), R))
      const turnsN = (R - 0.4 - r0) / g, spiral: Pt[] = []
      for (let i = 0; i <= turnsN * 72; i++) { const a = (i / 72) * TAU, r = r0 + (g * a) / TAU; spiral.push(pt(r * Math.cos(a), r * Math.sin(a))) }
      s.lines.push(spiral)
      s.drills.push({ at: pt(r0, 0), d: 1 / 16 })
      return s
    }
  }
]

export const patternById = (id: string) => PATTERNS.find(p => p.id === id)
export { move }
