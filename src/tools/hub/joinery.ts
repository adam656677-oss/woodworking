// Joinery; furniture sizing.
import { choice, dec, deg, fail, fmt, ftIn, inches, n, num, s, toDeg, type HubCalc } from './types'

export const JOINERY: HubCalc[] = [
  {
    id: 'dovetail-angle', group: 'Joinery', name: 'Dovetail angle from a slope (1:6, 1:8)', words: ['dovetail slope', 'dovetail ratio', 'tail angle', 'bevel gauge'],
    inputs: [num('r', 'Slope 1 in', '8')],
    run: v => {
      if (n(v, 'r') <= 0) return fail('The slope must be more than 0.')
      return { lines: [{ label: 'Angle off square', value: deg(toDeg(Math.atan(1 / n(v, 'r')))) }, { label: 'Bevel gauge reads', value: deg(90 - toDeg(Math.atan(1 / n(v, 'r')))) }], how: 'Angle = arctan(1 ÷ slope). 1:6 (about 9.5°) is common for softwood, 1:8 (about 7.1°) for hardwood.' }
    }
  },
  {
    id: 'dovetail-layout', group: 'Joinery', name: 'Dovetail spacing across a board', words: ['dovetail layout', 'pins and tails', 'through dovetail', 'spacing'],
    inputs: [inches('w', 'Board width', '6'), num('tails', 'How many tails', '3'), inches('pin', 'Narrow end of each pin', '1/4'), inches('half', 'Half-pin at each edge (narrow end)', '3/8')],
    run: v => {
      const t = Math.round(n(v, 'tails'))
      if (t < 1) return fail('Use at least 1 tail.')
      const left = n(v, 'w') - 2 * n(v, 'half') - (t - 1) * n(v, 'pin')
      if (left <= 0) return fail('The pins take up the whole board. Use fewer tails or thinner pins.')
      const tail = left / t
      const marks: string[] = []
      let x = n(v, 'half')
      for (let i = 0; i < t; i++) { marks.push(`${fmt(x)} to ${fmt(x + tail)}`); x += tail + n(v, 'pin') }
      return { lines: [{ label: 'Each tail (wide end)', value: fmt(tail) }, { label: 'Tails sit at (from the edge)', value: marks.join(', ') }], how: 'Width − 2 half-pins − the pins between = room for the tails, shared equally. Marks are taken on the side where the pins are narrowest.' }
    }
  },
  {
    id: 'mortise-tenon', group: 'Joinery', name: 'Mortise and tenon sizes', words: ['tenon thickness', 'mortise size', 'shoulder', 'rule of thirds'],
    inputs: [inches('t', 'Thickness of the tenon piece', '3/4'), inches('w', 'Width of the tenon piece', '3'), inches('leg', 'Thickness of the mortise piece', '1-1/2')],
    run: v => {
      const tenon = n(v, 't') / 3
      const len = Math.min(n(v, 'leg') * (2 / 3), 1.5 + 0.0001)
      const wide = n(v, 'w') > 4
      return {
        lines: [{ label: 'Tenon thickness', value: `${fmt(tenon)} (pick the chisel nearest this)` }, { label: 'Tenon length', value: fmt(len) }, { label: 'Tenon width', value: fmt(n(v, 'w') - 0.5) }, { label: 'Mortise depth', value: fmt(len + 1 / 16) }],
        how: 'Rule of thirds: the tenon is about 1/3 the thickness of its piece. Make it about 2/3 into the mortise piece, up to about 1-1/2". Leave a 1/4" shoulder at top and bottom, and cut the mortise 1/16" deeper for glue.',
        ...(wide ? { note: 'Tenons wider than about 4" should be split into two (a twin tenon), so the wood can move.' } : {})
      }
    }
  },
  {
    id: 'box-joint', group: 'Joinery', name: 'Box joint fingers', words: ['finger joint', 'comb joint', 'box joint jig'],
    inputs: [inches('w', 'Board width', '6'), inches('f', 'Finger width you want', '1/2')],
    run: v => {
      let count = Math.max(1, Math.round(n(v, 'w') / n(v, 'f')))
      if (count % 2 === 0) count += 1
      const exact = n(v, 'w') / count
      return { lines: [{ label: 'Fingers and slots', value: String(count) }, { label: 'Each one exactly', value: fmt(exact) }], how: 'Width ÷ finger size, rounded to an odd count so both edges start with a full finger. Then width ÷ count gives the exact size to set your jig to.' }
    }
  },
  {
    id: 'dowel-spacing', group: 'Joinery', name: 'Dowel size and spacing', words: ['dowel joint', 'dowel jig', 'dowel diameter'],
    inputs: [inches('t', 'Board thickness', '3/4'), inches('w', 'Joint length', '12')],
    run: v => {
      const dia = n(v, 't') / 2
      const sizes = [1 / 4, 5 / 16, 3 / 8, 1 / 2]
      const d = sizes.reduce((b, x) => (Math.abs(x - dia) < Math.abs(b - dia) && x <= dia + 1e-9 ? x : b), 1 / 4)
      const count = Math.max(2, Math.floor((n(v, 'w') - 2) / 4) + 1)
      const space = count > 1 ? (n(v, 'w') - 2) / (count - 1) : 0
      return { lines: [{ label: 'Dowel size', value: fmt(d) }, { label: 'Dowels', value: String(count) }, { label: 'Spacing', value: `1" in from each end, then every ${fmt(space)}` }, { label: 'Dowel length', value: fmt(Math.min(2, d * 5)) }], how: 'Dowels about half the board thickness, no more than about 4" apart, 1" in from the ends. Each hole a little deeper than half the dowel.' }
    }
  },
  {
    id: 'biscuit', group: 'Joinery', name: 'Biscuit size and count', words: ['plate joiner', 'biscuit joint', '#20', '#10', '#0'],
    inputs: [inches('t', 'Board thickness', '3/4'), inches('w', 'Joint length', '24')],
    run: v => {
      const size = n(v, 'w') < 3 ? 'FF or #0' : n(v, 't') < 5 / 8 ? '#0' : n(v, 't') < 3 / 4 ? '#10' : '#20'
      const count = Math.max(1, Math.ceil((n(v, 'w') - 4) / 8) + 1)
      return { lines: [{ label: 'Biscuit size', value: size }, { label: 'How many', value: String(count) }, { label: 'Spacing', value: '2" in from each end, then about every 8"' }], how: '#20 fits 3/4" stock, #10 fits 5/8", #0 fits thinner or narrow parts. Biscuits mostly line boards up; the glue does the holding.' }
    }
  },
  {
    id: 'pocket-screw', group: 'Joinery', name: 'Pocket screw length and thread', words: ['kreg', 'pocket hole', 'pocket screw size', 'coarse or fine thread'],
    inputs: [inches('t', 'Board thickness', '3/4'), choice('wood', 'Wood', [['soft', 'Softwood, plywood, MDF'], ['hard', 'Hardwood']])],
    run: v => {
      const t = n(v, 't')
      const table: [number, string][] = [[0.5, '1"'], [0.625, '1"'], [0.75, '1-1/4"'], [0.875, '1-1/2"'], [1, '1-1/2"'], [1.125, '1-1/2"'], [1.25, '2"'], [1.5, '2-1/2"']]
      const row = table.reduce((b, r) => (Math.abs(r[0] - t) < Math.abs(b[0] - t) ? r : b))
      return { lines: [{ label: 'Screw length', value: row[1] }, { label: 'Thread', value: s(v, 'wood') === 'hard' ? 'Fine thread' : 'Coarse thread' }, { label: 'Set the jig and stop collar for', value: fmt(row[0]) }], how: 'From the usual pocket-hole chart: 3/4" stock takes 1-1/4" screws, 1-1/2" stock takes 2-1/2". Coarse threads grip soft wood; fine threads keep hardwood from splitting.' }
    }
  },
  {
    id: 'glue-clamp', group: 'Joinery', name: 'Clamp pressure for a glue joint', words: ['clamping force', 'glue pressure', 'psi', 'how many clamps'],
    inputs: [inches('w', 'Joint width (thickness of the boards)', '3/4'), inches('l', 'Joint length', '36'), choice('wood', 'Wood', [['150', 'Softwood (about 150 psi)'], ['200', 'Medium hardwood (about 200 psi)'], ['250', 'Dense hardwood (about 250 psi)']]), num('clamp', 'Force one clamp gives', '600', 'lb')],
    run: v => {
      const area = n(v, 'w') * n(v, 'l')
      const force = area * Number(s(v, 'wood'))
      const clamps = Math.max(2, Math.ceil(force / n(v, 'clamp')))
      return { lines: [{ label: 'Glue area', value: `${dec(area, 1)} sq in` }, { label: 'Total force needed', value: `${Math.round(force)} lb` }, { label: 'Clamps', value: String(clamps) }], how: 'Glue area × pressure the wood needs (glue makers give 100 to 250 psi). A hand-tight bar clamp gives roughly 300 to 1,000 lb, so check your clamp.' }
    }
  },
  {
    id: 'drawbore', group: 'Joinery', name: 'Drawbore offset and peg', words: ['drawbore', 'pegged tenon', 'peg size', 'pinned mortise'],
    inputs: [inches('t', 'Tenon thickness', '1/2'), choice('wood', 'Wood', [['hard', 'Hardwood'], ['soft', 'Softwood']])],
    run: v => {
      const peg = n(v, 't') >= 0.75 ? 3 / 8 : n(v, 't') >= 0.5 ? 5 / 16 : 1 / 4
      const off = s(v, 'wood') === 'hard' ? 1 / 16 : 3 / 32
      return { lines: [{ label: 'Peg size', value: fmt(peg) }, { label: 'Move the tenon hole toward the shoulder by', value: fmt(off) }, { label: 'Hole from the shoulder', value: `about ${fmt(peg * 1.5)}` }], how: 'Bore the mortise, mark through onto the tenon, then drill the tenon hole a little closer to the shoulder. The peg pulls the joint tight. Hardwood takes less offset than softwood so it does not split.' }
    }
  },
  {
    id: 'spline', group: 'Joinery', name: 'Miter spline size', words: ['spline', 'key', 'miter key', 'picture frame spline'],
    inputs: [inches('t', 'Frame thickness', '3/4')],
    run: v => {
      const t = n(v, 't')
      return { lines: [{ label: 'Spline thickness', value: fmt(Math.max(1 / 8, t / 3)) }, { label: 'Slot depth', value: fmt(t * 0.6) }], how: 'A spline about 1/3 of the stock thick, cut to fit the saw kerf. Run the spline grain across the joint, never along it, or it will snap.' }
    }
  }
]

/** Mattress sizes in inches (US), width × length. */
const MATTRESS: [string, string, number, number][] = [
  ['crib', 'Crib', 28, 52], ['twin', 'Twin', 38, 75], ['twinxl', 'Twin XL', 38, 80], ['full', 'Full (double)', 54, 75],
  ['queen', 'Queen', 60, 80], ['king', 'King', 76, 80], ['calking', 'California king', 72, 84]
]

/** Common heights, from standard furniture guides. */
const STANDARD: [string, string, string][] = [
  ['dining', 'Dining table', 'Top 29 to 30" high, 24" of edge for each person, 30" deep minimum'],
  ['coffee', 'Coffee table', '16 to 18" high, about the height of the sofa seat or 1 to 2" lower'],
  ['end', 'End table', 'About the sofa arm height, often 22 to 26"'],
  ['desk', 'Desk', '28 to 30" high, at least 24" deep, 30" knee room'],
  ['counter', 'Kitchen counter', '36" high, 24" deep (25" with the top)'],
  ['bar', 'Bar top', '40 to 42" high, with 28 to 30" stools'],
  ['chair', 'Chair', 'Seat 17 to 19" high, 16 to 18" deep, 10 to 12" from seat to table top'],
  ['bench', 'Bench', 'Seat 17 to 19" high, 14 to 16" deep'],
  ['nightstand', 'Nightstand', 'Within 2" of the mattress top, often 24 to 28"'],
  ['bookcase', 'Bookcase', 'Shelves 10 to 12" deep, 9 to 13" apart, spans of 32" or less in 3/4" plywood']
]

export const FURNITURE: HubCalc[] = [
  {
    id: 'standard-sizes', group: 'Furniture sizing', name: 'Standard furniture sizes', words: ['table height', 'chair height', 'desk height', 'counter height', 'how tall'],
    inputs: [choice('k', 'Piece', STANDARD.map(([k, l]) => [k, l] as [string, string]))],
    run: v => {
      const r = STANDARD.find(x => x[0] === s(v, 'k')) ?? STANDARD[0]
      return { lines: [{ label: r[1], value: r[2] }], how: 'Common sizes used by furniture makers and designers. Bodies vary, so sit at something you like and measure it too.' }
    }
  },
  {
    id: 'bed-frame', group: 'Furniture sizing', name: 'Bed frame inside size', words: ['bed', 'mattress size', 'queen bed', 'king bed', 'headboard'],
    inputs: [choice('m', 'Mattress', MATTRESS.map(([k, l]) => [k, l] as [string, string]), 'queen'), inches('room', 'Room around the mattress', '1/2'), inches('rail', 'Side rail thickness', '1-1/2')],
    run: v => {
      const m = MATTRESS.find(x => x[0] === s(v, 'm')) ?? MATTRESS[4]
      const iw = m[2] + n(v, 'room'), il = m[3] + n(v, 'room')
      return { lines: [{ label: 'Mattress', value: `${m[2]}" × ${m[3]}"` }, { label: 'Inside of the frame', value: `${fmt(iw)} × ${fmt(il)}` }, { label: 'Outside of the frame', value: `${fmt(iw + 2 * n(v, 'rail'))} × ${fmt(il + 2 * n(v, 'rail'))}` }], how: 'Standard US mattress size plus a little room so sheets fit. Measure your own mattress; they can be off by an inch.' }
    }
  },
  {
    id: 'shelf-count', group: 'Furniture sizing', name: 'Bookcase shelf spacing', words: ['shelves', 'shelf spacing', 'how many shelves', 'bookshelf'],
    inputs: [inches('h', 'Inside height', '72'), inches('t', 'Shelf thickness', '3/4'), inches('gap', 'Space you want between shelves', '11')],
    run: v => {
      const count = Math.max(0, Math.round((n(v, 'h') + n(v, 't')) / (n(v, 'gap') + n(v, 't'))) - 1)
      const gap = (n(v, 'h') - count * n(v, 't')) / (count + 1)
      return { lines: [{ label: 'Shelves (not counting top and bottom)', value: String(count) }, { label: 'Equal space between', value: fmt(gap) }, { label: 'Centers every', value: fmt(gap + n(v, 't')) }], how: 'Fits the number of shelves that gives spaces closest to what you asked, then shares the height out equally.' }
    }
  },
  {
    id: 'hinge-count', group: 'Furniture sizing', name: 'How many hinges on a door', words: ['hinges', 'door hinges', 'cabinet door', 'hinge spacing'],
    inputs: [inches('h', 'Door height', '30')],
    run: v => {
      const h = n(v, 'h')
      const c = h <= 40 ? 2 : h <= 60 ? 3 : h <= 80 ? 4 : 5
      const off = 3
      const each = c > 1 ? (h - 2 * off) / (c - 1) : 0
      return { lines: [{ label: 'Hinges', value: String(c) }, { label: 'Place them', value: Array.from({ length: c }, (_, i) => fmt(off + i * each)).join(', ') + ' from the top' }], how: 'Up to 40" tall: 2 hinges. Up to 60": 3. Up to 80": 4 (a common cabinet hinge guide). Top and bottom hinges about 3" in, the rest evenly between. Heavy or wide doors need one more.' }
    }
  },
  {
    id: 'cabinet-run', group: 'Furniture sizing', name: 'Kitchen cabinet widths for a wall', words: ['kitchen layout', 'base cabinets', 'filler', 'cabinet run'],
    inputs: [inches('wall', 'Wall length', "10' 4"), inches('max', 'Widest cabinet', '36'), inches('min', 'Narrowest cabinet', '12')],
    run: v => {
      const wall = n(v, 'wall'), max = Math.floor(n(v, 'max') / 3) * 3, min = Math.ceil(n(v, 'min') / 3) * 3
      if (max < min || min < 9) return fail('Pick a widest cabinet bigger than the narrowest, and a narrowest of 9" or more.')
      const count = Math.ceil(wall / max - 1e-9)
      const each = Math.floor(wall / count / 3) * 3
      if (each < min) return fail('The wall is too short for cabinets that narrow. Try a smaller narrowest size.')
      const widths = Array(count).fill(each)
      let left = wall - each * count
      for (let i = 0; i < count && left >= 3; i++) { const add = Math.min(max - widths[i], Math.floor(left / 3) * 3); widths[i] += add; left -= add }
      return { lines: [{ label: 'Cabinets', value: widths.map(w => `${w}"`).join(' + ') }, { label: 'Filler strip', value: fmt(left) }], how: 'Stock cabinets come in 3" steps (9" to 36"). This uses as few boxes as it can, as even as it can, and puts what is left in a filler strip next to a wall.' }
    }
  },
  {
    id: 'stairs', group: 'Furniture sizing', name: 'Stair risers and treads', words: ['stairs', 'stringer', 'rise and run', 'steps', 'deck stairs'],
    inputs: [inches('rise', 'Total rise (floor to floor)', '108'), inches('maxr', 'Tallest riser allowed', '7-3/4'), inches('tread', 'Tread depth (run)', '10')],
    run: v => {
      const steps = Math.ceil(n(v, 'rise') / n(v, 'maxr') - 1e-9)
      const r = n(v, 'rise') / steps
      const sum = 2 * r + n(v, 'tread')
      return {
        lines: [{ label: 'Risers', value: `${steps}, each ${fmt(r)}` }, { label: 'Treads', value: String(steps - 1) }, { label: 'Total run', value: ftIn((steps - 1) * n(v, 'tread')) }, { label: 'Stringer length about', value: ftIn(Math.hypot(n(v, 'rise'), (steps - 1) * n(v, 'tread'))) }],
        how: 'Total rise ÷ tallest riser, rounded up, then shared equally. US houses (IRC) allow risers up to 7-3/4" and treads of at least 10". 2 risers + 1 tread near 25" feels comfortable.',
        ...(sum < 24 || sum > 26 ? { note: `2 risers + 1 tread is ${dec(sum, 1)}", outside the comfortable 24 to 26". Check your local code.` } : {})
      }
    }
  },
  {
    id: 'picture-frame', group: 'Furniture sizing', name: 'Picture frame stock length', words: ['frame', 'picture frame', 'rabbet', 'moulding length'],
    inputs: [inches('w', 'Picture width', '8'), inches('h', 'Picture height', '10'), inches('mw', 'Frame moulding width', '1-1/2'), inches('rab', 'Room in the rabbet', '1/8')],
    run: v => {
      const iw = n(v, 'w') + n(v, 'rab'), ih = n(v, 'h') + n(v, 'rab'), m = n(v, 'mw')
      const longW = iw + 2 * m, longH = ih + 2 * m
      const total = 2 * longW + 2 * longH + 8 * 0.125 + 6
      return { lines: [{ label: 'Top and bottom (long point)', value: fmt(longW) }, { label: 'Sides (long point)', value: fmt(longH) }, { label: 'Moulding to buy', value: ftIn(total) }], how: 'Rabbet opening = picture + a little room. Each piece\'s long point = opening + 2 × moulding width. Buy the four pieces plus kerfs and 6" extra.' }
    }
  },
  {
    id: 'mat-border', group: 'Furniture sizing', name: 'Mat border for a picture', words: ['mat', 'matting', 'mat border', 'frame size'],
    inputs: [inches('fw', 'Frame opening width', '11'), inches('fh', 'Frame opening height', '14'), inches('aw', 'Picture width', '8'), inches('ah', 'Picture height', '10'), inches('drop', 'Extra at the bottom', '1/4')],
    run: v => {
      const side = (n(v, 'fw') - n(v, 'aw') + 0.25) / 2
      const top = (n(v, 'fh') - n(v, 'ah') + 0.25 - n(v, 'drop')) / 2
      if (side <= 0 || top <= 0) return fail('The picture is bigger than the frame.')
      return { lines: [{ label: 'Mat opening', value: `${fmt(n(v, 'aw') - 0.25)} × ${fmt(n(v, 'ah') - 0.25)}` }, { label: 'Side borders', value: fmt(side) }, { label: 'Top border', value: fmt(top) }, { label: 'Bottom border', value: fmt(top + n(v, 'drop')) }], how: 'The opening is 1/4" smaller than the picture so it overlaps 1/8" all round. The bottom is a little wider than the top so the picture does not look like it is sliding down.' }
    }
  },
  {
    id: 'table-seating', group: 'Furniture sizing', name: 'Table size for a number of people', words: ['dining table size', 'seats', 'how many people', 'round table'],
    inputs: [num('p', 'People', '6'), choice('shape', 'Shape', [['rect', 'Rectangle, people on the long sides'], ['ends', 'Rectangle, one at each end too'], ['round', 'Round']])],
    run: v => {
      const p = Math.max(2, Math.round(n(v, 'p')))
      if (s(v, 'shape') === 'round') return { lines: [{ label: 'Diameter', value: fmt(Math.max(36, (p * 24) / Math.PI)) }], how: 'About 24" of edge for each person: circumference = people × 24, so diameter = that ÷ π.' }
      const side = s(v, 'shape') === 'ends' ? Math.ceil((p - 2) / 2) : Math.ceil(p / 2)
      return { lines: [{ label: 'Length', value: ftIn(Math.max(36, side * 24 + 12)) }, { label: 'Width', value: s(v, 'shape') === 'ends' ? '36 to 40"' : '30 to 36"' }], how: 'About 24" of edge for each person, plus 6" at each corner. Leave 36" behind chairs for people to walk.' }
    }
  }
]
