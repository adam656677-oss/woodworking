// Wood movement and moisture; math and layout; saw and cut settings; machine speeds.
import { movement, type Cut } from '../../library/calc'
import { nearest } from '../calc'
import { speciesChoice, speciesOf } from './lumber'
import { choice, dec, deg, fail, fmt, ftIn, inches, n, num, s, toDeg, toRad, type HubCalc } from './types'

const cutChoice = () => choice('cut', 'How it was sawn', [['flat', 'Flat-sawn (plain)'], ['quarter', 'Quartersawn']])

/**
 * Equilibrium moisture content of wood in air (%), from the Hailwood–Joseph sorption equation as fitted in the
 * USDA Wood Handbook (Simpson 1973): temperature in °F, relative humidity in %.
 */
export function emc(tempF: number, rh: number): number {
  const T = tempF, h = Math.min(Math.max(rh, 0), 99) / 100
  const W = 330 + 0.452 * T + 0.00415 * T * T
  const K = 0.791 + 4.63e-4 * T - 8.44e-7 * T * T
  const K1 = 6.34 + 7.75e-4 * T - 9.35e-5 * T * T
  const K2 = 1.09 + 2.84e-2 * T - 9.04e-5 * T * T
  const Kh = K * h
  return (1800 / W) * (Kh / (1 - Kh) + (K1 * Kh + 2 * K1 * K2 * Kh * Kh) / (1 + K1 * Kh + K1 * K2 * Kh * Kh))
}

export const MOVEMENT: HubCalc[] = [
  {
    id: 'emc', group: 'Wood movement and moisture', name: 'Moisture content wood settles at (EMC)', words: ['equilibrium moisture content', 'humidity', 'indoor moisture', 'acclimate'],
    inputs: [num('t', 'Air temperature', '70', '°F'), num('rh', 'Relative humidity', '45', '%')],
    run: v => {
      if (n(v, 'rh') < 0 || n(v, 'rh') > 99) return fail('Humidity runs from 0 to 99%.')
      return { lines: [{ label: 'Wood will settle near', value: `${dec(emc(n(v, 't'), n(v, 'rh')), 1)}% moisture` }], how: 'The Hailwood–Joseph equation from the USDA Wood Handbook. Wood in this air for a few weeks ends up at this moisture content, so build near the moisture your piece will live at.' }
    }
  },
  {
    id: 'mc-weight', group: 'Wood movement and moisture', name: 'Moisture content from weights (oven-dry test)', words: ['oven dry', 'moisture test', 'sample weight', 'mc'],
    inputs: [num('wet', 'Sample weight now', '112', 'g'), num('dry', 'Weight after oven drying', '100', 'g')],
    run: v => {
      if (n(v, 'dry') <= 0) return fail('The oven-dry weight must be more than 0.')
      return { lines: [{ label: 'Moisture content', value: `${dec(((n(v, 'wet') - n(v, 'dry')) / n(v, 'dry')) * 100, 1)}%` }], how: '(Weight now − oven-dry weight) ÷ oven-dry weight × 100. Dry a small sample at about 215 °F until its weight stops dropping.' }
    }
  },
  {
    id: 'green-shrink', group: 'Wood movement and moisture', name: 'Shrinkage of green wood as it dries', words: ['green wood', 'wet wood', 'turning blank', 'rough out'],
    inputs: [speciesChoice(), inches('w', 'Width now (green)', '8'), cutChoice(), num('mc', 'Dry to', '8', '%')],
    run: v => {
      const sp = speciesOf(s(v, 'species'))
      const total = s(v, 'cut') === 'flat' ? sp.shrinkT : sp.shrinkR
      // Shrinking starts below the fibre saturation point (about 30%) and grows in step to oven-dry (0%).
      const pct = (total * Math.max(0, 30 - n(v, 'mc'))) / 30
      const loss = (n(v, 'w') * pct) / 100
      return { lines: [{ label: 'It shrinks by', value: `${fmt(loss)} (${dec(pct, 1)}%)` }, { label: 'Dry width', value: fmt(n(v, 'w') - loss) }], how: `${sp.name} shrinks ${total}% ${s(v, 'cut') === 'flat' ? 'tangentially' : 'radially'} from green to oven-dry (USDA Wood Handbook). Shrinking starts at about 30% moisture, so drying to ${n(v, 'mc')}% gives ${dec(pct, 1)}%.` }
    }
  },
  {
    id: 'panel-gap', group: 'Wood movement and moisture', name: 'Floating panel size and groove room', words: ['frame and panel', 'raised panel', 'door panel', 'expansion gap'],
    inputs: [speciesChoice(), cutChoice(), inches('w', 'Panel width (across the grain)', '12'), num('now', 'Moisture now', '8', '%'), num('low', 'Driest season', '6', '%'), num('high', 'Wettest season', '11', '%')],
    run: v => {
      const sp = speciesOf(s(v, 'species')), cut = s(v, 'cut') as Cut
      const swell = Math.max(0, movement(n(v, 'w'), sp, n(v, 'now'), n(v, 'high'), cut).inches)
      const shrink = Math.max(0, -movement(n(v, 'w'), sp, n(v, 'now'), n(v, 'low'), cut).inches)
      return {
        lines: [{ label: 'Will swell up to', value: fmt(swell) }, { label: 'Will shrink up to', value: fmt(shrink) }, { label: 'Leave room at each side', value: `${fmt(swell / 2 + 1 / 32)} in the groove` }, { label: 'Grooves deep enough to hide', value: `${fmt(shrink / 2 + 1 / 8)} of panel edge` }],
        how: `Movement = width × ${sp.name}'s change per 1% moisture × the change in moisture. Make the panel narrow enough to swell into the grooves, and the grooves deep enough that it never pulls out of them when it shrinks.`
      }
    }
  },
  {
    id: 'breadboard', group: 'Wood movement and moisture', name: 'Breadboard end peg slots', words: ['breadboard', 'drawbore', 'tabletop end', 'elongated hole'],
    inputs: [speciesChoice(), cutChoice(), inches('x', 'Outer peg distance from the centre', '16'), inches('peg', 'Peg diameter', '3/8'), num('low', 'Driest season', '6', '%'), num('high', 'Wettest season', '11', '%')],
    run: v => {
      const sp = speciesOf(s(v, 'species')), cut = s(v, 'cut') as Cut
      const move = Math.abs(movement(n(v, 'x'), sp, n(v, 'low'), n(v, 'high'), cut).inches)
      return { lines: [{ label: 'That peg moves', value: fmt(move) }, { label: 'Slot length in the tenon', value: fmt(n(v, 'peg') + move + 1 / 32) }], how: 'Glue only the centre peg. Each other peg moves with the top by its distance from the centre × the change per 1% moisture × the moisture change, so its hole in the tenon becomes a slot that long, plus the peg.' }
    }
  },
  {
    id: 'top-fasteners', group: 'Wood movement and moisture', name: 'Tabletop fasteners (buttons, figure-8s)', words: ['attach a tabletop', 'z clips', 'table buttons', 'figure 8'],
    inputs: [inches('long', 'Long apron length', "5'"), inches('short', 'Short apron length', "2' 6"), inches('every', 'One fastener every', '10')],
    run: v => {
      const each = (L: number) => Math.max(2, Math.ceil(L / n(v, 'every')))
      const a = each(n(v, 'long')), b = each(n(v, 'short'))
      return { lines: [{ label: 'On each long apron', value: String(a) }, { label: 'On each short apron', value: String(b) }, { label: 'Total', value: String(2 * a + 2 * b) }], how: 'One fastener every 8–12" along each apron, never fewer than two. Those across the grain must let the top slide: buttons in a groove, Z-clips or figure-8s, never glue.' }
    }
  }
]

export const LAYOUT: HubCalc[] = [
  {
    id: 'inch-mm', group: 'Math and layout', name: 'Decimal, fraction and millimetres', words: ['convert', 'metric', 'mm to inches', 'decimal to fraction'],
    inputs: [inches('x', 'Inches', '0.8125')],
    run: v => ({ lines: [{ label: 'Nearest 1/16"', value: nearest(n(v, 'x'), 16) }, { label: 'Nearest 1/32"', value: nearest(n(v, 'x'), 32) }, { label: 'Nearest 1/64"', value: nearest(n(v, 'x'), 64) }, { label: 'Decimal', value: `${dec(n(v, 'x'), 4)}"` }, { label: 'Millimetres', value: `${dec(n(v, 'x') * 25.4, 1)} mm` }], how: '1 inch is exactly 25.4 mm. Fractions round to the nearest mark on the tape.' })
  },
  {
    id: 'diagonal', group: 'Math and layout', name: 'Diagonal (is it square?)', words: ['square check', 'measure corners', '3 4 5', 'diagonals equal'],
    inputs: [inches('w', 'Width', '24'), inches('h', 'Height', '36')],
    run: v => ({ lines: [{ label: 'Each diagonal should be', value: ftIn(Math.hypot(n(v, 'w'), n(v, 'h'))) }], how: '√(width² + height²). When both diagonals measure the same, the box or frame is square.' })
  },
  {
    id: 'polygon', group: 'Math and layout', name: 'Polygon frame (hexagon, octagon…)', words: ['hexagon', 'octagon', 'miter angle', 'n sides', 'segments'],
    inputs: [num('sides', 'Number of sides', '6'), inches('flats', 'Across the flats (outside)', '12')],
    run: v => {
      const N = Math.round(n(v, 'sides'))
      if (N < 3) return fail('A shape needs at least 3 sides.')
      const side = n(v, 'flats') * Math.tan(Math.PI / N)
      return { lines: [{ label: 'Miter on each end', value: deg(180 / N) }, { label: 'Outside length of each side', value: fmt(side) }, { label: 'Across the corners', value: fmt(n(v, 'flats') / Math.cos(Math.PI / N)) }], how: 'Each end is cut at 180° ÷ sides (a square: 45°, a hexagon: 30°, an octagon: 22.5°). Side = across flats × tan(180° ÷ sides).' }
    }
  },
  {
    id: 'arc', group: 'Math and layout', name: 'Arc radius from width and rise', words: ['curve', 'arch', 'radius', 'chord', 'bow'],
    inputs: [inches('c', 'Width of the arc (chord)', '30'), inches('h', 'Height of the arc (rise)', '3')],
    run: v => {
      const c = n(v, 'c'), h = n(v, 'h')
      if (h <= 0 || c <= 0) return fail('Width and rise must be more than 0.')
      const R = (c * c / 4 + h * h) / (2 * h)
      const len = 2 * R * Math.asin(Math.min(1, c / (2 * R)))
      return { lines: [{ label: 'Radius', value: ftIn(R) }, { label: 'Length along the curve', value: ftIn(h > R ? 2 * Math.PI * R - len : len) }], how: 'Radius = (width² ÷ 4 + rise²) ÷ (2 × rise). Set a trammel or a string to that radius, centred on the line through the middle of the arc.' }
    }
  },
  {
    id: 'ellipse', group: 'Math and layout', name: 'Ellipse (oval) with two nails and a string', words: ['oval tabletop', 'ellipse layout', 'foci'],
    inputs: [inches('L', 'Length', '60'), inches('W', 'Width', '36')],
    run: v => {
      const a = Math.max(n(v, 'L'), n(v, 'W')) / 2, b = Math.min(n(v, 'L'), n(v, 'W')) / 2
      const c = Math.sqrt(a * a - b * b)
      return { lines: [{ label: 'Nails this far each side of the centre', value: fmt(c) }, { label: 'String loop length', value: ftIn(2 * a + 2 * c) }], how: 'Drive two nails on the long centre line, √(a² − b²) from the middle (a, b = half length, half width). A loop of string 2a + 2c long around them guides the pencil round the oval.' }
    }
  },
  {
    id: 'taper', group: 'Math and layout', name: 'Taper angle', words: ['tapered legs', 'taper jig', 'slope'],
    inputs: [inches('L', 'Taper length', '24'), inches('w1', 'Width at the top', '1-3/4'), inches('w2', 'Width at the bottom', '1'), choice('sides', 'Tapered on', [['1', 'One side'], ['2', 'Two opposite sides']], '2')],
    run: v => {
      const each = (n(v, 'w1') - n(v, 'w2')) / Number(s(v, 'sides'))
      if (n(v, 'L') <= 0) return fail('The taper needs a length.')
      return { lines: [{ label: 'Taper jig angle', value: deg(toDeg(Math.atan(each / n(v, 'L')))) }, { label: 'Wood off each tapered side', value: fmt(each) }, { label: 'Per foot', value: fmt((each / n(v, 'L')) * 12) }], how: 'Angle = arctan(wood off one side ÷ taper length).' }
    }
  },
  {
    id: 'right-triangle', group: 'Math and layout', name: 'Right triangle (two sides → the rest)', words: ['hypotenuse', 'pythagoras', 'angle', 'rise and run'],
    inputs: [inches('a', 'One side (run)', '12'), inches('b', 'Other side (rise)', '5')],
    run: v => {
      const a = n(v, 'a'), b = n(v, 'b')
      if (a <= 0 || b <= 0) return fail('Both sides must be more than 0.')
      return { lines: [{ label: 'Long side', value: ftIn(Math.hypot(a, b)) }, { label: 'Angle at the run', value: deg(toDeg(Math.atan(b / a))) }, { label: 'Angle at the rise', value: deg(toDeg(Math.atan(a / b))) }], how: 'Long side = √(a² + b²); angle = arctan(rise ÷ run).' }
    }
  },
  {
    id: 'scale', group: 'Math and layout', name: 'Scale drawings', words: ['scale', 'quarter inch per foot', 'model', 'shrink a plan'],
    inputs: [inches('real', 'Real size', "6'"), choice('scale', 'Scale', [['0.0208333', '1/4" = 1\''], ['0.0416667', '1/2" = 1\''], ['0.0833333', '1" = 1\''], ['0.25', '3" = 1\' (1:4)'], ['0.5', 'Half size'], ['1', 'Full size']], '0.0833333')],
    run: v => ({ lines: [{ label: 'On the drawing', value: fmt(n(v, 'real') * Number(s(v, 'scale'))) }], how: 'Real size × the scale. Full-size drawings are the surest for curves and joints.' })
  },
  {
    id: 'circle', group: 'Math and layout', name: 'Circle: around and area', words: ['circumference', 'round table', 'area', 'edge banding length'],
    inputs: [inches('d', 'Diameter', '42')],
    run: v => {
      const d = n(v, 'd')
      return { lines: [{ label: 'Around the edge', value: ftIn(Math.PI * d) }, { label: 'Area', value: `${dec((Math.PI * d * d) / 4, 1)} sq in (${dec((Math.PI * d * d) / 4 / 144, 2)} sq ft)` }], how: 'Around = π × diameter; area = π × diameter² ÷ 4.' }
    }
  },
  {
    id: 'divide', group: 'Math and layout', name: 'Divide a length into equal parts', words: ['equal parts', 'mark evenly', 'split into'],
    inputs: [inches('L', 'Length', '31-3/4'), num('parts', 'Number of parts', '5')],
    run: v => {
      const P = Math.round(n(v, 'parts'))
      if (P < 1) return fail('At least 1 part.')
      const each = n(v, 'L') / P
      return { lines: [{ label: 'Each part', value: fmt(each) }, { label: 'Marks at', value: Array.from({ length: P - 1 }, (_, i) => fmt(each * (i + 1))).join(', ') || '—' }], how: 'Length ÷ parts. A trick with no math: lay a ruler at a slant so an easy number of inches spans the board, and mark every inch.' }
    }
  },
  {
    id: 'octagon-from-square', group: 'Math and layout', name: 'Octagon from a square', words: ['eight sided', 'chamfer corners', 'octagonal leg'],
    inputs: [inches('w', 'Square size', '3')],
    run: v => {
      const w = n(v, 'w'), side = w * (Math.SQRT2 - 1)
      return { lines: [{ label: 'Each of the 8 sides', value: fmt(side) }, { label: 'Mark in from each corner', value: fmt((w - side) / 2) }], how: 'Side = square × (√2 − 1). Mark that far in from each corner along both edges and cut the corners off at 45°.' }
    }
  }
]

export const SAW: HubCalc[] = [
  {
    id: 'blade-height', group: 'Saw and cut settings', name: 'Table saw blade height', words: ['blade height', 'how high', 'tooth height'],
    inputs: [inches('t', 'Stock thickness', '3/4')],
    run: v => ({ lines: [{ label: 'Set the teeth', value: `${fmt(n(v, 't') + 1 / 8)} to ${fmt(n(v, 't') + 1 / 4)} high` }], how: 'Raise the blade so the tops of the teeth clear the wood by about 1/8" to 1/4": enough to clear sawdust, low enough to expose as little blade as possible. Always use the riving knife and guard.' })
  },
  {
    id: 'bandsaw-length', group: 'Saw and cut settings', name: 'Band saw blade length', words: ['bandsaw blade', 'blade size', 'wheel diameter'],
    inputs: [inches('d1', 'Upper wheel diameter', '14'), inches('d2', 'Lower wheel diameter', '14'), inches('c', 'Centre to centre (tension set mid-way)', '30')],
    run: v => {
      const d1 = n(v, 'd1'), d2 = n(v, 'd2'), C = n(v, 'c')
      if (C <= 0) return fail('The centre distance must be more than 0.')
      const L = 2 * C + (Math.PI * (d1 + d2)) / 2 + (d1 - d2) ** 2 / (4 * C)
      return { lines: [{ label: 'Blade length', value: `${ftIn(L)} (${dec(L, 1)}")` }], how: '2 × centre distance + π × (D1 + D2) ÷ 2 + (D1 − D2)² ÷ (4 × centre distance). Measure with the tension knob about half way.' }
    }
  },
  {
    id: 'dado-stack', group: 'Saw and cut settings', name: 'Dado stack: which chippers and shims', words: ['dado blade', 'chippers', 'shims', 'plywood dado'],
    inputs: [inches('w', 'Dado width wanted', '23/32')],
    run: v => {
      const want = n(v, 'w')
      if (want < 0.25) return fail('A dado stack starts at 1/4" (the two outside blades).')
      // A typical 8" set: two 1/8" outside blades, four 1/8" chippers and one 1/16" chipper.
      let best = { e: 0, s: 0, width: 0.25 }
      for (let e = 0; e <= 4; e++) for (let sx = 0; sx <= 1; sx++) {
        const width = 0.25 + e / 8 + sx / 16
        if (width <= want + 1e-9 && width > best.width) best = { e, s: sx, width }
      }
      const shim = want - best.width
      return { lines: [{ label: 'Outside blades', value: '2 × 1/8"' }, { label: '1/8" chippers', value: String(best.e) }, { label: '1/16" chipper', value: best.s ? '1' : '0' }, { label: 'Shims to add', value: shim > 1e-6 ? fmt(shim) : 'none' }], how: 'The stack is two 1/8" outside blades plus chippers; shims make up the rest. Make a test cut in scrap and adjust — plywood is usually a little under its name.', note: 'Check your own set: some include a 3/32" chipper.' }
    }
  },
  {
    id: 'staves', group: 'Saw and cut settings', name: 'Staves for a round column or barrel (coopering)', words: ['coopering', 'staves', 'round column', 'bevel rip', 'hollow column'],
    inputs: [num('n', 'Number of staves', '8'), inches('d', 'Outside diameter (across the flats)', '6')],
    run: v => {
      const N = Math.round(n(v, 'n'))
      if (N < 3) return fail('At least 3 staves.')
      return { lines: [{ label: 'Bevel on each edge', value: deg(180 / N) }, { label: 'Outside face width', value: fmt(n(v, 'd') * Math.tan(Math.PI / N)) }], how: 'Each stave edge is bevelled 180° ÷ staves; the outside face is the diameter × tan(180° ÷ staves). Glue up, then turn or plane round.' }
    }
  },
  {
    id: 'kerf-bend', group: 'Saw and cut settings', name: 'Kerf bending spacing', words: ['bend wood', 'kerfing', 'curved apron', 'radius bend'],
    inputs: [inches('R', 'Outside radius of the bend', '12'), inches('t', 'Board thickness', '3/4'), inches('skin', 'Wood left uncut', '1/8'), inches('k', 'Saw kerf', '1/8'), num('angle', 'How far it bends', '90', '°')],
    run: v => {
      const depth = n(v, 't') - n(v, 'skin')
      if (depth <= 0) return fail('The uncut skin must be thinner than the board.')
      const spacing = (n(v, 'R') * n(v, 'k')) / depth
      const arc = toRad(n(v, 'angle')) * n(v, 'R')
      return { lines: [{ label: 'Kerfs this far apart', value: fmt(spacing) }, { label: 'Kerf depth', value: fmt(depth) }, { label: 'About this many kerfs', value: String(Math.ceil(arc / spacing)) }], how: 'Each kerf closes up as the board bends, turning it by kerf ÷ depth; spacing = outside radius × kerf ÷ depth. Kerfs go on the inside of the curve.', note: 'Test on scrap first: if it cracks, cut closer kerfs or leave a thicker skin.' }
    }
  },
  {
    id: 'segment-ring', group: 'Saw and cut settings', name: 'Segmented turning ring', words: ['segmented bowl', 'segments', 'ring', 'miter sled'],
    inputs: [num('n', 'Segments in the ring', '12'), inches('d', 'Ring outside diameter', '8'), inches('w', 'Ring width (wall plus turning room)', '1')],
    run: v => {
      const N = Math.round(n(v, 'n'))
      if (N < 3) return fail('At least 3 segments.')
      const t = Math.tan(Math.PI / N)
      const outer = n(v, 'd') * t, inner = Math.max(0, n(v, 'd') - 2 * n(v, 'w')) * t
      return { lines: [{ label: 'Miter each end', value: deg(180 / N) }, { label: 'Long side of each segment', value: fmt(outer) }, { label: 'Short side', value: fmt(inner) }, { label: 'Strip width to cut', value: fmt(n(v, 'w')) }, { label: 'Strip length for one ring', value: ftIn(N * outer) }], how: 'Miter = 180° ÷ segments. Long side = outside diameter × tan(180° ÷ segments).' }
    }
  },
  {
    id: 'resaw', group: 'Saw and cut settings', name: 'Resawing: slice thickness', words: ['resaw', 'bookmatch', 'veneer', 'thin boards'],
    inputs: [inches('T', 'Board thickness', '1-3/4'), num('n', 'Slices', '2'), inches('k', 'Band saw kerf', '1/16'), inches('clean', 'Planing off each slice', '1/16')],
    run: v => {
      const N = Math.round(n(v, 'n'))
      if (N < 1) return fail('At least 1 slice.')
      const each = (n(v, 'T') - (N - 1) * n(v, 'k')) / N
      const done = each - n(v, 'clean')
      if (done <= 0) return fail('Too many slices for this board.')
      return { lines: [{ label: 'Each slice off the saw', value: fmt(each) }, { label: 'Finished, after planing', value: fmt(done) }], how: '(Board − kerfs between slices) ÷ slices, less what planing takes to clean up the saw marks.' }
    }
  }
]

export const SPEEDS: HubCalc[] = [
  {
    id: 'router-rpm', group: 'Machine speeds', name: 'Router bit speed', words: ['router speed', 'rpm', 'big bit', 'panel raising bit'],
    inputs: [inches('d', 'Bit diameter', '2')],
    run: v => {
      const d = n(v, 'd')
      const max = d <= 1 ? 24000 : d <= 2 ? 18000 : d <= 2.5 ? 16000 : d <= 3.5 ? 12000 : 0
      if (!max) return fail('Bits over 3-1/2" belong in a router table set to its lowest speed, or on a shaper.')
      const mph = (Math.PI * d * max * 60) / 12 / 5280
      return { lines: [{ label: 'Top speed', value: `${max.toLocaleString()} RPM` }, { label: 'Rim speed at that', value: `${Math.round(mph)} mph` }], how: 'The common chart: up to 1" — 24,000 RPM; 1-1/4" to 2" — 18,000; 2-1/4" to 2-1/2" — 16,000; 3" to 3-1/2" — 12,000. Bigger bits need lower speeds because the rim travels faster.', note: 'Follow the bit maker\'s top speed if it is lower.' }
    }
  },
  {
    id: 'cnc-feed', group: 'Machine speeds', name: 'CNC feed rate from chip load', words: ['feeds and speeds', 'chipload', 'cnc router', 'ipm'],
    inputs: [num('rpm', 'Spindle speed', '18000', 'RPM'), num('flutes', 'Flutes', '2'), num('chip', 'Chip load', '0.006', 'in')],
    run: v => {
      const ipm = n(v, 'rpm') * n(v, 'flutes') * n(v, 'chip')
      return { lines: [{ label: 'Feed rate', value: `${Math.round(ipm)} in/min (${dec(ipm / 60, 1)} in/s)` }], how: 'Feed = RPM × flutes × chip load. Use the bit maker\'s chip load for your material; too slow burns, too fast breaks bits.' }
    }
  },
  {
    id: 'lathe-rpm', group: 'Machine speeds', name: 'Lathe speed for a blank', words: ['turning speed', 'lathe rpm', 'bowl blank speed'],
    inputs: [inches('d', 'Blank diameter', '10')],
    run: v => {
      const d = n(v, 'd')
      if (d <= 0) return fail('The blank needs a diameter.')
      const lo = Math.round(6000 / d / 50) * 50, hi = Math.round(9000 / d / 50) * 50
      return { lines: [{ label: 'Start around', value: `${lo.toLocaleString()} RPM` }, { label: 'Up to about', value: `${hi.toLocaleString()} RPM once it is round and balanced` }], how: 'The turners\' rule of thumb: diameter (inches) × RPM between 6,000 and 9,000. Out-of-round or cracked blanks start lower.', note: 'Stand out of the line of fire when you switch on, and check the speed dial is low before starting.' }
    }
  },
  {
    id: 'rim-speed', group: 'Machine speeds', name: 'Rim speed (surface feet per minute)', words: ['sfm', 'surface speed', 'blade speed', 'feet per minute'],
    inputs: [inches('d', 'Diameter', '10'), num('rpm', 'Speed', '3450', 'RPM')],
    run: v => {
      const sfm = (Math.PI * n(v, 'd') * n(v, 'rpm')) / 12
      return { lines: [{ label: 'Rim speed', value: `${Math.round(sfm).toLocaleString()} ft/min (${Math.round((sfm * 60) / 5280)} mph)` }], how: 'π × diameter (inches) × RPM ÷ 12.' }
    }
  },
  {
    id: 'pulley', group: 'Machine speeds', name: 'Pulley speeds', words: ['belt', 'pulley ratio', 'motor speed', 'step pulley'],
    inputs: [num('rpm', 'Motor speed', '1725', 'RPM'), inches('m', 'Motor pulley', '2-1/2'), inches('s', 'Machine pulley', '5')],
    run: v => {
      if (n(v, 's') <= 0) return fail('The machine pulley needs a size.')
      return { lines: [{ label: 'Machine speed', value: `${Math.round((n(v, 'rpm') * n(v, 'm')) / n(v, 's')).toLocaleString()} RPM` }], how: 'Motor RPM × motor pulley ÷ machine pulley.' }
    }
  }
]
