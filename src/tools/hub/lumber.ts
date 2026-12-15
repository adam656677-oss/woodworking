// Lumber and buying; logs and trees.
import { SPECIES, findSpecies } from '../../library/species'
import { choice, dec, fail, fmt, inches, money, n, num, s, type HubCalc } from './types'

export const speciesChoice = (key = 'species', label = 'Wood', value = 'red-oak') =>
  choice(key, label, SPECIES.map(x => [x.id, x.name] as [string, string]), SPECIES.some(x => x.id === value) ? value : SPECIES[0].id)
export const speciesOf = (id: string) => findSpecies(id) ?? SPECIES[0]

/** Nominal lumber and what it measures (dressed, dry), from the American Softwood Lumber Standard sizes. */
export const NOMINAL: [string, number, number][] = [
  ['1x2', 0.75, 1.5], ['1x3', 0.75, 2.5], ['1x4', 0.75, 3.5], ['1x6', 0.75, 5.5], ['1x8', 0.75, 7.25], ['1x10', 0.75, 9.25], ['1x12', 0.75, 11.25],
  ['2x2', 1.5, 1.5], ['2x3', 1.5, 2.5], ['2x4', 1.5, 3.5], ['2x6', 1.5, 5.5], ['2x8', 1.5, 7.25], ['2x10', 1.5, 9.25], ['2x12', 1.5, 11.25],
  ['4x4', 3.5, 3.5], ['4x6', 3.5, 5.5], ['6x6', 5.5, 5.5]
]

/** Green wood weight, lb/ft³ (rough: dry density plus the water a fresh-cut log holds, about 1.6 to 1.8 times as heavy). */
const GREEN_FACTOR = 1.7

export const LUMBER: HubCalc[] = [
  {
    id: 'lineal-feet', group: 'Lumber and buying', name: 'Lineal feet and cost', words: ['linear feet', 'running feet', 'trim', 'moulding', 'price per foot'],
    inputs: [num('qty', 'How many pieces', '6'), inches('len', 'Length of each', "8'"), num('price', 'Price per lineal foot', '1.50', '$')],
    run: v => {
      const ft = (n(v, 'qty') * n(v, 'len')) / 12
      return { lines: [{ label: 'Lineal feet', value: dec(ft) }, { label: 'Cost', value: money(ft * n(v, 'price')) }], how: 'Pieces × length in inches ÷ 12 = lineal feet. Lineal feet × price per foot = cost.' }
    }
  },
  {
    id: 'sheet-count', group: 'Lumber and buying', name: 'Sheets of plywood needed', words: ['plywood', 'mdf', 'sheet goods', '4x8', 'how many sheets'],
    inputs: [num('area', 'Total area of all parts', '50', 'sq ft'), num('waste', 'Extra for saw kerfs and offcuts', '15', '%'), choice('sheet', 'Sheet size', [['32', "4' × 8' (32 sq ft)"], ['50', "5' × 5' Baltic birch (25 sq ft)"], ['40', "4' × 10' (40 sq ft)"]])],
    run: v => {
      const sheetArea = s(v, 'sheet') === '50' ? 25 : Number(s(v, 'sheet'))
      const need = n(v, 'area') * (1 + n(v, 'waste') / 100)
      return { lines: [{ label: 'Sheets', value: String(Math.ceil(need / sheetArea - 1e-9)) }, { label: 'Area with extra', value: `${dec(need, 1)} sq ft` }], how: `Parts' area × (1 + extra %) ÷ ${sheetArea} sq ft a sheet, rounded up. For an exact count, use Sheet layout on your design.` }
    }
  },
  {
    id: 'rough-to-finished', group: 'Lumber and buying', name: 'Rough lumber to buy for a finished size', words: ['rough sawn', 'surfacing', 'milling allowance', 'quarters', '4/4', '8/4', 'S4S'],
    inputs: [inches('t', 'Finished thickness', '3/4'), inches('w', 'Finished width', '5'), inches('l', 'Finished length', '30')],
    run: v => {
      // Milling takes about 1/8" off each face of rough stock; extra width for jointing edges and length for snipe and checks.
      const rt = n(v, 't') + 0.25, rw = n(v, 'w') + 0.5, rl = n(v, 'l') + 2
      const quarters = Math.ceil(rt * 4 - 1e-9)
      return { lines: [{ label: 'Rough thickness', value: `${fmt(rt)} — buy ${quarters}/4 stock` }, { label: 'Rough width', value: fmt(rw) }, { label: 'Rough length', value: fmt(rl) }], how: 'Add about 1/4" to thickness (1/8" a face to flatten), 1/2" to width for jointing and ripping, and 2" to length for snipe and end checks. Rough lumber is sold in quarters of an inch: 4/4 is about 1".' }
    }
  },
  {
    id: 'buy-with-waste', group: 'Lumber and buying', name: 'Board feet to buy, with waste', words: ['yield', 'waste factor', 'how much lumber', 'overage'],
    inputs: [num('bf', 'Board feet in the cut list', '20', 'bd ft'), choice('grade', 'Lumber', [['20', 'Clear, straight (20% extra)'], ['30', 'Average (30% extra)'], ['50', 'Knotty or rough (50% extra)']], '30'), num('price', 'Price per board foot', '7', '$')],
    run: v => {
      const buy = n(v, 'bf') * (1 + Number(s(v, 'grade')) / 100)
      return { lines: [{ label: 'Board feet to buy', value: dec(buy, 1) }, { label: 'Cost', value: money(buy * n(v, 'price')) }], how: 'Cut-list board feet × (1 + waste). Waste covers knots, checks, cupped boards and the offcuts that are too short to use.' }
    }
  },
  {
    id: 'kerf-pieces', group: 'Lumber and buying', name: 'Pieces from one board (with saw kerf)', words: ['kerf', 'blade width', 'how many pieces', 'crosscut'],
    inputs: [inches('board', 'Board length', "8'"), inches('piece', 'Piece length', '14'), inches('kerf', 'Saw kerf', '1/8')],
    run: v => {
      const b = n(v, 'board'), p = n(v, 'piece'), k = n(v, 'kerf')
      if (p <= 0) return fail('The piece needs a length.')
      const count = Math.max(0, Math.floor((b + k) / (p + k) + 1e-9))
      const left = b - count * p - Math.max(0, count - 1) * k
      return { lines: [{ label: 'Pieces', value: String(count) }, { label: 'Left over', value: fmt(Math.max(0, left)) }, { label: 'Lost to the saw', value: fmt(Math.max(0, count - 1) * k) }], how: 'Each cut between pieces turns one kerf width into sawdust: pieces = (board + kerf) ÷ (piece + kerf), rounded down.' }
    }
  },
  {
    id: 'project-cost', group: 'Lumber and buying', name: 'Project cost', words: ['materials cost', 'budget', 'total'],
    inputs: [num('wood', 'Wood', '120', '$'), num('hardware', 'Hardware', '25', '$'), num('finish', 'Finish and glue', '20', '$'), num('abrasives', 'Sandpaper and blades', '10', '$'), num('tax', 'Sales tax', '7', '%')],
    run: v => {
      const sub = n(v, 'wood') + n(v, 'hardware') + n(v, 'finish') + n(v, 'abrasives')
      const total = sub * (1 + n(v, 'tax') / 100)
      return { lines: [{ label: 'Before tax', value: money(sub) }, { label: 'Total', value: money(total) }], how: 'Everything added up, then sales tax on top.' }
    }
  },
  {
    id: 'nominal-actual', group: 'Lumber and buying', name: 'Nominal to actual lumber sizes', words: ['2x4 size', '1x6 actual', 'dimensional lumber', 'dressed size'],
    inputs: [choice('size', 'Nominal size', NOMINAL.map(([k]) => [k, k] as [string, string]), '2x4')],
    run: v => {
      const row = NOMINAL.find(r => r[0] === s(v, 'size'))!
      return { lines: [{ label: 'Actual size', value: `${fmt(row[1])} × ${fmt(row[2])}` }], how: 'Boards are named by their rough size before drying and planing. A 2x4 really measures 1-1/2" × 3-1/2". Hardwood sold "S4S" usually follows the same 3/4" for 1" rule.' }
    }
  },
  {
    id: 'price-per-bf', group: 'Lumber and buying', name: 'Price per board foot (compare two boards)', words: ['which is cheaper', 'compare prices', 'cost per board foot'],
    inputs: [num('p1', 'Board A price', '24', '$'), inches('t1', 'A thickness', '1'), inches('w1', 'A width', '6'), inches('l1', 'A length', "8'"), num('p2', 'Board B price', '30', '$'), inches('t2', 'B thickness', '1'), inches('w2', 'B width', '8'), inches('l2', 'B length', "8'")],
    run: v => {
      const bf1 = (n(v, 't1') * n(v, 'w1') * n(v, 'l1')) / 144, bf2 = (n(v, 't2') * n(v, 'w2') * n(v, 'l2')) / 144
      if (bf1 <= 0 || bf2 <= 0) return fail('Both boards need a size.')
      const a = n(v, 'p1') / bf1, b = n(v, 'p2') / bf2
      return { lines: [{ label: 'Board A', value: `${money(a)} a board foot (${dec(bf1)} bd ft)` }, { label: 'Board B', value: `${money(b)} a board foot (${dec(bf2)} bd ft)` }, { label: 'Better buy', value: Math.abs(a - b) < 0.005 ? 'The same' : a < b ? 'Board A' : 'Board B' }], how: 'Price ÷ board feet, where board feet = thickness × width × length (inches) ÷ 144.' }
    }
  },
  {
    id: 'lumber-weight', group: 'Lumber and buying', name: 'Lumber weight', words: ['how heavy', 'pounds', 'weight of wood', 'shipping'],
    inputs: [speciesChoice(), inches('t', 'Thickness', '1'), inches('w', 'Width', '8'), inches('l', 'Length', "8'"), num('qty', 'How many', '1')],
    run: v => {
      const sp = speciesOf(s(v, 'species'))
      const cuFt = (n(v, 't') * n(v, 'w') * n(v, 'l') * n(v, 'qty')) / 1728
      return { lines: [{ label: 'Weight (dry)', value: `${dec(cuFt * sp.density, 1)} lb` }, { label: 'Volume', value: `${dec(cuFt, 3)} cu ft (${dec(cuFt * 12, 2)} bd ft)` }], how: `Volume in cubic feet × ${sp.name}'s density at 12% moisture (${sp.density} lb/cu ft, USDA Wood Handbook). Green or wet wood weighs much more.` }
    }
  }
]

/** International 1/4-inch rule: board feet in one 4-foot section whose small end is d inches. */
const intlSection = (d: number) => Math.max(0, 0.22 * d * d - 0.71 * d)

export const LOGS: HubCalc[] = [
  {
    id: 'log-bf', group: 'Logs and trees', name: 'Log board feet (Doyle, Scribner, International)', words: ['log scale', 'log rule', 'sawmill', 'how much lumber in a log', 'milling'],
    inputs: [inches('d', 'Small-end diameter inside the bark', '16'), num('len', 'Log length', '12', 'ft')],
    run: v => {
      const d = n(v, 'd'), L = n(v, 'len')
      if (d < 6) return fail('Log rules start at about 6" diameter.')
      const doyle = ((d - 4) / 4) ** 2 * L
      const scribner = ((0.79 * d * d - 2 * d - 4) * L) / 16
      // International 1/4": each 4 ft section, with the log taken to grow 1/2" in diameter every 4 ft.
      let intl = 0, left = L, dd = d
      while (left >= 4 - 1e-9) { intl += intlSection(dd); dd += 0.5; left -= 4 }
      if (left > 0) intl += (intlSection(dd) * left) / 4
      return {
        lines: [{ label: 'Doyle', value: `${Math.round(doyle)} bd ft` }, { label: 'Scribner (formula)', value: `${Math.round(scribner)} bd ft` }, { label: 'International 1/4"', value: `${Math.round(intl)} bd ft` }],
        how: 'Doyle: ((D − 4) ÷ 4)² × L. Scribner (Bruce and Schumacher formula): (0.79D² − 2D − 4) × L ÷ 16. International 1/4": (0.22D² − 0.71D) per 4-ft section, the diameter growing 1/2" a section. D is the small end inside the bark, L the length in feet.',
        note: 'Doyle reads low on small logs; International is closest to what a careful sawyer gets. Buyers in your area use one of them — ask which.'
      }
    }
  },
  {
    id: 'log-weight', group: 'Logs and trees', name: 'Log weight (green)', words: ['how heavy is a log', 'moving logs', 'trailer'],
    inputs: [speciesChoice(), inches('d', 'Average diameter', '18'), num('len', 'Length', '8', 'ft')],
    run: v => {
      const sp = speciesOf(s(v, 'species'))
      const r = n(v, 'd') / 2 / 12
      const cuFt = Math.PI * r * r * n(v, 'len')
      const lb = cuFt * sp.density * GREEN_FACTOR
      return { lines: [{ label: 'About', value: `${Math.round(lb / 10) * 10} lb` }, { label: 'Volume', value: `${dec(cuFt, 1)} cu ft` }], how: `π × radius² × length, × ${sp.name}'s dry density × ${GREEN_FACTOR} for the water in fresh-cut wood.`, note: 'A rough guide: green wood varies a lot with species and season. Never lift a log you are unsure of.' }
    }
  },
  {
    id: 'firewood-cords', group: 'Logs and trees', name: 'Firewood cords', words: ['cord', 'face cord', 'stack of wood'],
    inputs: [num('l', 'Stack length', '16', 'ft'), num('h', 'Stack height', '4', 'ft'), num('d', 'Stack depth (log length)', '4', 'ft')],
    run: v => {
      const cu = n(v, 'l') * n(v, 'h') * n(v, 'd')
      return { lines: [{ label: 'Full cords', value: dec(cu / 128, 2) }, { label: 'Cubic feet', value: dec(cu, 0) }], how: 'A full cord is a stack 4\' × 4\' × 8\' = 128 cubic feet. A "face cord" is one row of shorter logs, usually a third of a cord.' }
    }
  },
  {
    id: 'air-dry-time', group: 'Logs and trees', name: 'Air-drying time for lumber', words: ['drying', 'seasoning', 'how long to dry', 'stickering'],
    inputs: [inches('t', 'Board thickness', '1'), choice('kind', 'Wood', [['soft', 'Softwood'], ['hard', 'Hardwood'], ['dense', 'Dense hardwood (oak, hickory)']], 'hard')],
    run: v => {
      const per = s(v, 'kind') === 'soft' ? 0.5 : s(v, 'kind') === 'dense' ? 1.25 : 1
      const years = n(v, 't') * per
      return { lines: [{ label: 'Roughly', value: `${dec(years, 1)} year${years === 1 ? '' : 's'}` }], how: 'The old rule: about one year of air drying per inch of thickness for hardwoods, less for softwoods and more for dense woods. Check with a moisture meter; air drying stops near 12–18% outdoors.', note: 'Sticker the boards with spacers, cover the top, seal the ends, and keep air moving.' }
    }
  },
  {
    id: 'slab-yield', group: 'Logs and trees', name: 'Boards from a log (flat-sawn)', words: ['milling yield', 'chainsaw mill', 'slabs', 'how many boards'],
    inputs: [inches('d', 'Log diameter (small end)', '20'), inches('t', 'Board thickness', '1-1/8'), inches('kerf', 'Saw kerf', '1/4'), inches('min', 'Narrowest board worth keeping', '4')],
    run: v => {
      const R = n(v, 'd') / 2, t = n(v, 't'), k = n(v, 'kerf'), minW = n(v, 'min')
      if (t <= 0) return fail('Boards need a thickness.')
      // Boards stacked through the log, centred; each board's width is the chord at its narrower face.
      const count = Math.floor((2 * R + k) / (t + k))
      const start = -R + (2 * R - (count * t + (count - 1) * k)) / 2
      let good = 0
      const widths: number[] = []
      for (let i = 0; i < count; i++) {
        const a = start + i * (t + k), b = a + t
        const far = Math.max(Math.abs(a), Math.abs(b))
        const w = far >= R ? 0 : 2 * Math.sqrt(R * R - far * far)
        if (w >= minW) { good++; widths.push(w) }
      }
      return { lines: [{ label: 'Boards worth keeping', value: String(good) }, { label: 'Widest', value: widths.length ? fmt(Math.max(...widths)) : '—' }], how: 'Slices the round log into boards of your thickness plus a kerf each; a board\'s width is the chord across the log at its outer face. Bark and wane come off later, so real widths are a little less.' }
    }
  }
]

