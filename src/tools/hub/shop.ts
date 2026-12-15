// Fasteners and glue; finishing; shop and business.
import { choice, dec, fail, fmt, ftIn, inches, money, n, num, s, type HubCalc } from './types'

/** Wood screw holes by gauge (common chart values, inches): shank, pilot in hardwood, pilot in softwood, head. */
const SCREWS: [string, number, number, number, number][] = [
  ['#4', 7 / 64, 1 / 16, 3 / 64, 7 / 32], ['#6', 9 / 64, 5 / 64, 1 / 16, 17 / 64], ['#8', 11 / 64, 3 / 32, 5 / 64, 5 / 16],
  ['#10', 3 / 16, 7 / 64, 3 / 32, 23 / 64], ['#12', 7 / 32, 1 / 8, 7 / 64, 13 / 32], ['#14', 1 / 4, 9 / 64, 1 / 8, 7 / 16]
]

/** Common nails: penny size and length in inches. */
const PENNY: [number, number][] = [[2, 1], [3, 1.25], [4, 1.5], [5, 1.75], [6, 2], [7, 2.25], [8, 2.5], [9, 2.75], [10, 3], [12, 3.25], [16, 3.5], [20, 4], [30, 4.5], [40, 5], [60, 6]]

/** Drill bits in a 1/64" set, up to 1/2". */
const nearestBit = (x: number) => Math.max(1 / 64, Math.round(x * 64) / 64)

export const FASTENERS: HubCalc[] = [
  {
    id: 'screw-holes', group: 'Fasteners and glue', name: 'Pilot, clearance and countersink for a screw', words: ['pilot hole', 'clearance hole', 'screw size', 'drill bit for screw', 'countersink'],
    inputs: [choice('g', 'Screw gauge', SCREWS.map(r => [r[0], r[0]] as [string, string]), '#8'), choice('wood', 'Wood', [['hard', 'Hardwood'], ['soft', 'Softwood']])],
    run: v => {
      const r = SCREWS.find(x => x[0] === s(v, 'g')) ?? SCREWS[2]
      return { lines: [{ label: 'Clearance hole (top board)', value: fmt(r[1]) }, { label: 'Pilot hole (bottom board)', value: fmt(s(v, 'wood') === 'hard' ? r[2] : r[3]) }, { label: 'Countersink to', value: fmt(r[4]) }], how: 'From the usual wood screw chart. The top board gets a hole the screw slides through, so it pulls the boards tight. The bottom gets a smaller pilot so the threads bite without splitting.' }
    }
  },
  {
    id: 'screw-length', group: 'Fasteners and glue', name: 'Screw length for two boards', words: ['how long a screw', 'screw length rule'],
    inputs: [inches('top', 'Top board thickness', '3/4'), inches('bot', 'Bottom board thickness', '3/4')],
    run: v => {
      const want = n(v, 'top') + Math.min(n(v, 'bot') - 1 / 8, Math.max(n(v, 'top') * 2 / 3, n(v, 'bot') / 2))
      const sizes = [0.5, 0.625, 0.75, 1, 1.25, 1.5, 1.625, 2, 2.5, 3, 3.5]
      const pick = [...sizes].reverse().find(x => x <= want + 1e-9) ?? sizes[0]
      return { lines: [{ label: 'Screw length', value: fmt(pick) }], how: 'The screw goes all the way through the top board and at least half to two-thirds into the bottom one, but stops 1/8" before coming out the far side.' }
    }
  },
  {
    id: 'nail-size', group: 'Fasteners and glue', name: 'Nail size (penny) for a board', words: ['penny nail', '8d', '16d', 'nail length', 'framing nails'],
    inputs: [inches('t', 'Thickness of the board being nailed', '3/4')],
    run: v => {
      const want = n(v, 't') * 3
      const pick = PENNY.reduce((b, r) => (Math.abs(r[1] - want) < Math.abs(b[1] - want) ? r : b))
      return { lines: [{ label: 'Nail', value: `${pick[0]}d (${fmt(pick[1])} long)` }], how: 'A nail should be about 3 times as long as the board it goes through, so two-thirds of it holds the board underneath. "d" is the old penny size.' }
    }
  },
  {
    id: 'penny-chart', group: 'Fasteners and glue', name: 'Penny nail to inches', words: ['penny', 'nail chart', '10d', 'what is 8d'],
    inputs: [choice('p', 'Penny size', PENNY.map(([p]) => [String(p), `${p}d`] as [string, string]), '8')],
    run: v => {
      const r = PENNY.find(x => String(x[0]) === s(v, 'p')) ?? PENNY[6]
      return { lines: [{ label: 'Length', value: fmt(r[1]) }], how: 'The standard US penny chart: 2d is 1", each penny up to 10d adds 1/4".' }
    }
  },
  {
    id: 'plug', group: 'Fasteners and glue', name: 'Plug to hide a screw', words: ['wood plug', 'plug cutter', 'bung', 'counterbore'],
    inputs: [choice('g', 'Screw gauge', SCREWS.map(r => [r[0], r[0]] as [string, string]), '#8')],
    run: v => {
      const r = SCREWS.find(x => x[0] === s(v, 'g')) ?? SCREWS[2]
      const plug = r[4] <= 5 / 16 ? 3 / 8 : 1 / 2
      return { lines: [{ label: 'Counterbore and plug size', value: fmt(plug) }, { label: 'Counterbore depth', value: fmt(3 / 8) }], how: 'A counterbore a little bigger than the screw head, about 3/8" deep. Cut the plug from the same board, line up its grain with the board, glue, then saw and pare it flush.' }
    }
  },
  {
    id: 'clamp-spacing', group: 'Fasteners and glue', name: 'Clamps for a panel glue-up', words: ['panel glue up', 'how many clamps', 'clamp spacing', 'tabletop glue up'],
    inputs: [inches('l', 'Panel length', '48'), inches('t', 'Board thickness', '3/4')],
    run: v => {
      const space = Math.max(4, Math.min(12, n(v, 't') * 10))
      const count = Math.max(2, Math.ceil((n(v, 'l') - 4) / space) + 1)
      return { lines: [{ label: 'Clamps', value: String(count) }, { label: 'Every', value: fmt((n(v, 'l') - 4) / (count - 1)) }], how: 'Each clamp spreads its pressure out at about 45°, so clamps about 10 times the board thickness apart (up to 12") keep the whole joint tight. Start 2" in from the ends and alternate above and below.' }
    }
  },
  {
    id: 'bolt-hole', group: 'Fasteners and glue', name: 'Bolt clearance hole', words: ['bolt hole', 'lag', 'carriage bolt', 'threaded insert'],
    inputs: [inches('d', 'Bolt size', '3/8'), choice('fit', 'Fit', [['close', 'Close fit'], ['free', 'Free fit (easier to line up)']])],
    run: v => {
      const add = s(v, 'fit') === 'close' ? 1 / 64 : 1 / 32
      const lag = nearestBit(n(v, 'd') * 0.65)
      return { lines: [{ label: 'Clearance hole', value: fmt(n(v, 'd') + add) }, { label: 'Lag screw pilot (hardwood)', value: fmt(lag) }, { label: 'Lag screw pilot (softwood)', value: fmt(nearestBit(n(v, 'd') * 0.55)) }], how: 'A clearance hole 1/64" to 1/32" over the bolt. Lag screws need a pilot about 60 to 70% of their size in hardwood and 50 to 60% in softwood.' }
    }
  },
  {
    id: 'fastener-spacing', group: 'Fasteners and glue', name: 'Even fastener spacing', words: ['screw spacing', 'nail spacing', 'how far apart', 'edge distance'],
    inputs: [inches('l', 'Length to fasten', '36'), inches('max', 'Most space between', '8'), inches('end', 'In from each end', '2')],
    run: v => {
      const run = n(v, 'l') - 2 * n(v, 'end')
      if (run < 0) return fail('The ends overlap. Use a smaller end distance.')
      const count = Math.max(2, Math.ceil(run / n(v, 'max') - 1e-9) + 1)
      const each = run / (count - 1)
      return { lines: [{ label: 'Fasteners', value: String(count) }, { label: 'Space between', value: fmt(each) }, { label: 'Marks from one end', value: Array.from({ length: count }, (_, i) => fmt(n(v, 'end') + i * each)).join(', ') }], how: 'Takes off the end distance, then fits the fewest fasteners that keep the space under your limit.' }
    }
  }
]

/** Rough coverage, square feet per quart, one coat — from typical can labels. People should check their own can. */
const COVERAGE: [string, string, number][] = [
  ['oil-stain', 'Oil-based stain', 125], ['water-stain', 'Water-based stain', 110], ['gel-stain', 'Gel stain', 110],
  ['poly-oil', 'Oil-based polyurethane', 125], ['poly-water', 'Water-based polyurethane', 125], ['wipe-poly', 'Wipe-on poly', 150],
  ['shellac', 'Shellac (2 lb cut)', 100], ['lacquer', 'Brushing lacquer', 100], ['danish', 'Danish or tung oil finish', 125],
  ['blo', 'Boiled linseed oil', 150], ['paint', 'Latex paint', 100], ['primer', 'Primer', 85], ['wax', 'Paste wax', 400]
]

export const FINISHING: HubCalc[] = [
  {
    id: 'finish-amount', group: 'Finishing', name: 'How much stain or finish to buy', words: ['stain', 'coverage', 'how much finish', 'polyurethane', 'quarts', 'paint'],
    inputs: [choice('f', 'Finish', COVERAGE.map(([k, l]) => [k, l] as [string, string])), num('area', 'Area to cover', '40', 'sq ft'), num('coats', 'Coats', '3'), num('cov', 'Coverage on your can, 0 for typical', '0', 'sq ft per quart')],
    run: v => {
      const row = COVERAGE.find(x => x[0] === s(v, 'f')) ?? COVERAGE[0]
      const cov = n(v, 'cov') > 0 ? n(v, 'cov') : row[2]
      const qt = (n(v, 'area') * n(v, 'coats')) / cov
      return { lines: [{ label: 'Finish needed', value: `${dec(qt, 2)} quarts (${dec(qt * 32, 0)} fl oz)` }, { label: 'Buy', value: qt <= 0.5 ? '1 half-pint or pint' : qt <= 1 ? '1 quart' : qt <= 4 ? `${Math.ceil(qt)} quarts or 1 gallon` : `${Math.ceil(qt / 4)} gallons` }], how: `Area × coats ÷ coverage (${cov} sq ft per quart${n(v, 'cov') > 0 ? ', from your can' : ', typical for this finish'}).`, note: 'Raw, open-grained or end-grain wood drinks more on the first coat. Check the label on your can.' }
    }
  },
  {
    id: 'surface-area', group: 'Finishing', name: 'Surface area of a box or board', words: ['area to finish', 'sq ft', 'square feet', 'both sides'],
    inputs: [inches('l', 'Length', '48'), inches('w', 'Width', '20'), inches('t', 'Thickness or height', '3/4'), choice('k', 'Count', [['all', 'All 6 faces'], ['top', 'Top and edges only'], ['two', 'Two faces only']])],
    run: v => {
      const L = n(v, 'l'), W = n(v, 'w'), T = n(v, 't')
      const sq = s(v, 'k') === 'all' ? 2 * (L * W + L * T + W * T) : s(v, 'k') === 'top' ? L * W + 2 * (L * T + W * T) : 2 * L * W
      return { lines: [{ label: 'Area', value: `${dec(sq / 144, 2)} sq ft` }], how: 'Adds the faces in square inches, then ÷ 144 for square feet.' }
    }
  },
  {
    id: 'sanding-steps', group: 'Finishing', name: 'Sanding grits to use', words: ['grit', 'sandpaper', 'sanding schedule', 'what grit'],
    inputs: [choice('start', 'Surface now', [['rough', 'Rough sawn or very marked'], ['planed', 'Planed or jointed'], ['ply', 'Plywood or smooth veneer']]), choice('finish', 'Finish going on', [['film', 'Film finish (poly, lacquer)'], ['oil', 'Oil or wipe-on'], ['stain', 'Stain'], ['paint', 'Paint']])],
    run: v => {
      const first = s(v, 'start') === 'rough' ? 60 : s(v, 'start') === 'planed' ? 100 : 150
      const last = s(v, 'finish') === 'paint' ? 150 : s(v, 'finish') === 'stain' ? 180 : s(v, 'finish') === 'oil' ? 220 : 180
      const all = [60, 80, 100, 120, 150, 180, 220, 320].filter(g => g >= first && g <= last)
      return { lines: [{ label: 'Grits in order', value: all.join(', ') }], how: 'Never skip more than one grit, so each one takes out the scratches of the one before. Stop at 150 to 180 for stain so it soaks in evenly. Go finer for oils.', note: 'Between coats of film finish, sand lightly with 320 or 400.' }
    }
  },
  {
    id: 'thinning', group: 'Finishing', name: 'Thinning finish for wiping or spraying', words: ['thin', 'mineral spirits', 'reduce', 'wiping varnish', 'spray'],
    inputs: [num('amt', 'Finish', '8', 'fl oz'), num('pct', 'Thin by', '10', '%')],
    run: v => {
      const add = (n(v, 'amt') * n(v, 'pct')) / 100
      return { lines: [{ label: 'Add thinner', value: `${dec(add, 2)} fl oz (${dec(add * 29.57, 0)} ml)` }, { label: 'Total', value: `${dec(n(v, 'amt') + add, 2)} fl oz` }], how: 'Finish × percent. Spray often wants 10%; wiping varnish is about 50/50. Use the thinner the can says (mineral spirits for oil-based, water for water-based).' }
    }
  },
  {
    id: 'dry-time', group: 'Finishing', name: 'Drying time in a cold or warm shop', words: ['dry time', 'recoat', 'cold shop', 'how long to dry'],
    inputs: [num('can', 'Recoat time on the can', '4', 'hours'), num('t', 'Shop temperature', '60', '°F')],
    run: v => {
      const factor = Math.pow(2, (70 - n(v, 't')) / 18)
      return { lines: [{ label: 'Plan on about', value: `${dec(n(v, 'can') * factor, 1)} hours` }], how: 'A rule of thumb: drying takes about twice as long for every 18 °F below the 70 °F most cans assume, and less when warmer.', note: n(v, 't') < 50 ? 'Most finishes should not go on below 50 °F. Warm the shop or the piece.' : 'High humidity slows water-based finishes too.' }
    }
  },
  {
    id: 'finish-cost', group: 'Finishing', name: 'Finish cost for a project', words: ['finish price', 'cost of stain', 'cost per coat'],
    inputs: [num('area', 'Area', '40', 'sq ft'), num('coats', 'Coats', '3'), num('cov', 'Coverage', '125', 'sq ft per quart'), num('price', 'Price per quart', '18', '$')],
    run: v => {
      const qt = (n(v, 'area') * n(v, 'coats')) / n(v, 'cov')
      return { lines: [{ label: 'Finish used', value: `${dec(qt, 2)} quarts` }, { label: 'Cost', value: money(qt * n(v, 'price')) }], how: 'Area × coats ÷ coverage = quarts. Quarts × price = cost.' }
    }
  },
  {
    id: 'epoxy-pour', group: 'Finishing', name: 'Epoxy for a flood coat or river', words: ['epoxy', 'river table', 'resin', 'flood coat', 'pour'],
    inputs: [inches('l', 'Length', '48'), inches('w', 'Width', '6'), inches('d', 'Depth', '1-1/2'), num('waste', 'Extra', '10', '%')],
    run: v => {
      const ci = n(v, 'l') * n(v, 'w') * n(v, 'd') * (1 + n(v, 'waste') / 100)
      const gal = ci / 231
      return { lines: [{ label: 'Epoxy', value: `${dec(gal, 2)} gallons (${dec(gal * 3.785, 2)} liters)` }], how: 'Length × width × depth in cubic inches, plus extra, ÷ 231 cubic inches a gallon.', note: 'Check your epoxy\'s deepest pour per layer. Many table-top epoxies are 1/8" to 1/4"; deep-pour epoxies go 1" to 2".' }
    }
  }
]

/** Air a machine needs at its port, cubic feet per minute (common dust collector guides). */
const MACHINES: [string, string, number][] = [
  ['tablesaw', 'Table saw', 350], ['jointer6', 'Jointer, 6"', 350], ['jointer8', 'Jointer, 8"', 450], ['planer13', 'Planer, 13"', 450],
  ['planer15', 'Planer, 15"', 550], ['bandsaw', 'Band saw', 350], ['router', 'Router table', 300], ['drum', 'Drum sander', 550],
  ['miter', 'Miter saw', 350], ['spindle', 'Spindle or belt sander', 350], ['drill', 'Drill press', 300], ['lathe', 'Lathe', 450]
]

export const SHOP: HubCalc[] = [
  {
    id: 'dust-cfm', group: 'Shop and business', name: 'Dust collection: air and duct size', words: ['dust collector', 'cfm', 'duct size', 'dust collection'],
    inputs: [choice('m', 'Machine', MACHINES.map(([k, l]) => [k, l] as [string, string]))],
    run: v => {
      const r = MACHINES.find(x => x[0] === s(v, 'm')) ?? MACHINES[0]
      const area = r[2] / 4000
      const dia = Math.sqrt((4 * area) / Math.PI) * 12
      const pick = [3, 4, 5, 6, 7, 8].find(x => x >= dia - 0.05) ?? 8
      return { lines: [{ label: 'Air needed', value: `${r[2]} CFM` }, { label: 'Duct size', value: `${pick}" (${dec(dia, 1)}" exact)` }], how: 'Common guide values for each machine. The duct is sized so the air moves about 4,000 feet a minute, fast enough to keep chips from settling: area = CFM ÷ 4,000.' }
    }
  },
  {
    id: 'circuit-load', group: 'Shop and business', name: 'Will my circuit handle it? (amps and watts)', words: ['amps', 'watts', 'breaker', 'circuit', 'electric', '240'],
    inputs: [num('a', 'Total amps of tools running at once', '15', 'A'), choice('v', 'Volts', [['120', '120 V'], ['240', '240 V']]), num('br', 'Breaker size', '20', 'A')],
    run: v => {
      const safe = n(v, 'br') * 0.8
      const ok = n(v, 'a') <= safe
      return { lines: [{ label: 'Watts', value: `${Math.round(n(v, 'a') * Number(s(v, 'v')))} W` }, { label: 'Safe steady load on this breaker', value: `${dec(safe, 1)} A` }, { label: 'Result', value: ok ? 'Fits' : 'Too much — split onto another circuit' }], how: 'Watts = amps × volts. A breaker should carry no more than 80% of its rating for a long run (the US electrical code rule for continuous loads).', note: 'Motors pull far more for a moment when they start. Have an electrician check new shop wiring.' }
    }
  },
  {
    id: 'shop-space', group: 'Shop and business', name: 'Room needed around a machine', words: ['infeed', 'outfeed', 'shop layout', 'clearance', 'room for table saw'],
    inputs: [inches('stock', 'Longest board you cut', "8'"), inches('machine', 'Machine length (front to back)', '36'), choice('k', 'Machine', [['rip', 'Table saw ripping, planer, jointer (in and out)'], ['cross', 'Miter saw (both sides)']])],
    run: v => {
      const total = n(v, 'machine') + 2 * n(v, 'stock')
      return { lines: [{ label: s(v, 'k') === 'rip' ? 'Infeed + machine + outfeed' : 'Left + saw + right', value: ftIn(total) }], how: 'The board has to fit fully before and after the blade or knives, so you need about twice the longest board plus the machine. Putting machines on wheels or lined up with a door or window saves room.' }
    }
  },
  {
    id: 'job-price', group: 'Shop and business', name: 'Price a piece to sell', words: ['pricing', 'what to charge', 'commission', 'quote', 'sell'],
    inputs: [num('mat', 'Materials', '120', '$'), num('hrs', 'Hours', '10', 'h'), num('rate', 'Your hourly rate', '35', '$'), num('over', 'Shop overhead (tools, power, wear)', '15', '%'), num('profit', 'Profit', '20', '%')],
    run: v => {
      const labor = n(v, 'hrs') * n(v, 'rate')
      const base = n(v, 'mat') + labor
      const withOver = base * (1 + n(v, 'over') / 100)
      const price = withOver * (1 + n(v, 'profit') / 100)
      return { lines: [{ label: 'Materials + labor', value: money(base) }, { label: 'With overhead', value: money(withOver) }, { label: 'Price', value: money(price) }], how: '(Materials + hours × rate) × (1 + overhead) × (1 + profit). Profit is what is left for the business after paying yourself a wage.' }
    }
  },
  {
    id: 'hourly-rate', group: 'Shop and business', name: 'Hourly rate you need', words: ['shop rate', 'how much per hour', 'income goal'],
    inputs: [num('goal', 'Yearly pay you want', '50000', '$'), num('costs', 'Yearly shop costs', '8000', '$'), num('hrs', 'Paid hours a week', '25', 'h'), num('weeks', 'Working weeks a year', '48')],
    run: v => {
      const hours = n(v, 'hrs') * n(v, 'weeks')
      if (hours <= 0) return fail('Hours and weeks must be more than 0.')
      return { lines: [{ label: 'Charge at least', value: `${money((n(v, 'goal') + n(v, 'costs')) / hours)} an hour` }, { label: 'Paid hours a year', value: String(Math.round(hours)) }], how: '(Pay + shop costs) ÷ paid hours. Only count hours you can bill; quoting, cleaning and buying wood are not paid hours.' }
    }
  },
  {
    id: 'tool-per-use', group: 'Shop and business', name: 'Tool cost per use (is it worth it?)', words: ['tool payback', 'rent or buy', 'worth buying'],
    inputs: [num('price', 'Tool price', '600', '$'), num('uses', 'Times you will use it', '50'), num('rent', 'Cost to rent or hire out each time', '40', '$')],
    run: v => {
      const per = n(v, 'price') / Math.max(1, n(v, 'uses'))
      return { lines: [{ label: 'Cost per use', value: money(per) }, { label: 'Pays for itself after', value: `${Math.ceil(n(v, 'price') / Math.max(0.01, n(v, 'rent')))} uses` }], how: 'Price ÷ uses. Compare that with what it costs to rent the tool or pay someone each time.' }
    }
  },
  {
    id: 'markup-margin', group: 'Shop and business', name: 'Markup and margin', words: ['markup', 'margin', 'profit percent', 'wholesale', 'retail'],
    inputs: [num('cost', 'Your cost', '60', '$'), num('price', 'Selling price', '100', '$')],
    run: v => {
      if (n(v, 'cost') <= 0 || n(v, 'price') <= 0) return fail('Cost and price must be more than 0.')
      const profit = n(v, 'price') - n(v, 'cost')
      return { lines: [{ label: 'Profit', value: money(profit) }, { label: 'Markup', value: `${dec((profit / n(v, 'cost')) * 100, 1)}%` }, { label: 'Margin', value: `${dec((profit / n(v, 'price')) * 100, 1)}%` }], how: 'Markup is profit ÷ cost. Margin is profit ÷ price. A 100% markup is a 50% margin.' }
    }
  },
  {
    id: 'mileage', group: 'Shop and business', name: 'Trip cost (wood run or delivery)', words: ['mileage', 'gas', 'delivery cost', 'drive to lumber yard'],
    inputs: [num('mi', 'Miles round trip', '60', 'mi'), num('mpg', 'Miles per gallon', '20'), num('gas', 'Price per gallon', '3.50', '$')],
    run: v => {
      if (n(v, 'mpg') <= 0) return fail('Miles per gallon must be more than 0.')
      const g = n(v, 'mi') / n(v, 'mpg')
      return { lines: [{ label: 'Gas', value: `${dec(g, 1)} gallons` }, { label: 'Cost', value: money(g * n(v, 'gas')) }], how: 'Miles ÷ mpg = gallons. Gallons × price = cost. Add it to the job if you are delivering.' }
    }
  },
  {
    id: 'board-bundle', group: 'Shop and business', name: 'Boards to cover a floor, wall or deck', words: ['flooring', 'decking', 'shiplap', 'paneling', 'how many boards'],
    inputs: [num('area', 'Area', '120', 'sq ft'), inches('w', 'Board face width (showing)', '5-1/2'), inches('l', 'Board length', "8'"), num('waste', 'Extra', '10', '%')],
    run: v => {
      const boardSq = (n(v, 'w') * n(v, 'l')) / 144
      const count = Math.ceil((n(v, 'area') * (1 + n(v, 'waste') / 100)) / boardSq - 1e-9)
      return { lines: [{ label: 'Boards', value: String(count) }, { label: 'Lineal feet', value: dec((count * n(v, 'l')) / 12, 0) }], how: 'Each board covers face width × length. Area with extra ÷ that, rounded up. Use the width that shows after the boards overlap or interlock, not the full board.' }
    }
  }
]

