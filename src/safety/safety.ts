// Shop safety that runs through the app: a card and a pre-use checklist for each machine, a one-line reminder on every
// Shop Mode step that uses one, dust and wood-health notes, finish safety, and an emergency card.
// Facts from the CPSC 2017 table saw study and OSHA's wood dust page; the rest is standard shop practice in plain words.

export type Machine = {
  id: string
  name: string
  /** Words in a step's tool list that mean this machine. */
  match: RegExp
  /** One line for a Shop Mode step. */
  reminder: string
  dangers: string[]
  checklist: string[]
  never: string[]
}

export const MACHINES: Machine[] = [
  {
    id: 'table-saw', name: 'Table saw', match: /table saw|dado stack|tenoning jig|box-joint jig/i,
    reminder: 'Table saw: riving knife and guard on, push stick ready, blade about 1/4" above the wood, stand to the side of the blade.',
    dangers: ['Kickback: the blade grabs the wood and throws it back at you, often pulling your hand in.', 'Touching the blade, most often on rip cuts with the guard off.', 'Freehand cuts (no fence or miter gauge) twist and kick back.'],
    checklist: ['Riving knife or splitter on and lined up with the blade', 'Blade guard on (take it off only for cuts that need it, then put it back)', 'Blade sharp and about 1/4" above the wood', 'Fence parallel to the blade', 'Push stick or push block within reach', 'Outfeed support for long boards', 'Eye and ear protection on'],
    never: ['Never use the fence and the miter gauge together for a crosscut: the offcut gets trapped and kicks back.', 'Never reach over or behind a spinning blade.', 'Never cut freehand.', 'Never wear gloves, loose sleeves or dangling cords at the saw.']
  },
  {
    id: 'router', name: 'Router and router table', match: /router|slot cutter|rabbeting bit|dovetail bit|lock-miter/i,
    reminder: 'Router: bit tight and fully seated, feed against the spin (left to right on a table), light passes, both hands on the router.',
    dangers: ['Climb cutting (feeding the wrong way) lets the bit grab and pull the wood or router.', 'Big bits at high speed can shatter.', 'Small parts get pulled into the bit opening.'],
    checklist: ['Router unplugged while changing bits', 'Bit at least 3/4 into the collet and tight', 'Speed set for the bit size (big bits slower; see the router speed calculator)', 'Featherboards and push blocks ready on the table', 'Fence opening as small as the bit allows', 'Eye and ear protection on'],
    never: ['Never rout tiny parts by hand; use a jig or a bigger blank.', 'Never take one deep pass; take several light ones.']
  },
  {
    id: 'jointer', name: 'Jointer', match: /jointer/i,
    reminder: 'Jointer: guard on, push blocks for faces, nothing shorter than 12" or thinner than 1/2", hands never over the cutter.',
    dangers: ['Hands sliding onto the cutter head at the end of a pass.', 'Short pieces tipping into the opening.'],
    checklist: ['Guard springs back over the cutter', 'Knives sharp, tables set', 'Push blocks within reach', 'Board at least 12" long'],
    never: ['Never joint end grain on narrow pieces.', 'Never pass your hands directly over the cutter.']
  },
  {
    id: 'planer', name: 'Thickness planer', match: /planer/i,
    reminder: 'Planer: boards 12" or longer, no loose knots or nails, light cuts, stand to the side of the outfeed.',
    dangers: ['Boards or chips thrown back out of the infeed.', 'Hidden nails or grit wrecking knives and flying out.'],
    checklist: ['Board checked for nails and grit', 'Dust collection on (planers make the most chips)', 'Cut depth 1/16" or less on wide hardwood', 'Infeed and outfeed support', 'Ear protection on'],
    never: ['Never look into the infeed while it runs.', 'Never plane pieces shorter than the distance between the rollers.']
  },
  {
    id: 'band-saw', name: 'Band saw', match: /band saw/i,
    reminder: 'Band saw: upper guide about 1/4" above the wood, fingers to the side of the blade, round stock held in a jig.',
    dangers: ['Fingers drifting into the blade on curves.', 'Round stock spinning and pulling the hand in.'],
    checklist: ['Blade tension and tracking set', 'Upper guide just above the wood', 'Push stick for narrow rips', 'V-block or jig for round stock'],
    never: ['Never back out of a long curve with the saw running; turn it off first.', 'Never cut round stock without a jig.']
  },
  {
    id: 'miter-saw', name: 'Miter saw', match: /miter saw|chop saw/i,
    reminder: 'Miter saw: wood held tight to the fence, hands at least 6" from the blade, let the blade stop before lifting.',
    dangers: ['Short offcuts thrown by the blade.', 'Hands too close to the cut line.'],
    checklist: ['Wood flat on the table and tight to the fence', 'Long boards supported at the same height', 'Clamp for short pieces', 'Eye and ear protection on'],
    never: ['Never cross your arms to hold the wood.', 'Never cut pieces too small to hold safely; cut them from a longer board.']
  },
  {
    id: 'lathe', name: 'Lathe', match: /lathe|turning/i,
    reminder: 'Lathe: face shield on, tool rest close and locked, speed low to start, spin the blank by hand first.',
    dangers: ['Blanks coming off the lathe at speed.', 'Catches throwing the tool.', 'Long hair or sleeves wrapping on the spindle.'],
    checklist: ['Blank checked for cracks', 'Tool rest close, locked, and clear of the blank', 'Speed set low for the size (see the lathe speed calculator)', 'Face shield on', 'Sleeves rolled, hair tied back'],
    never: ['Never adjust the tool rest with the lathe running.', 'Never stand in line with a big blank on start-up.']
  },
  {
    id: 'drill-press', name: 'Drill press', match: /drill press|forstner/i,
    reminder: 'Drill press: clamp the wood, chuck key out, slower speeds for big bits.',
    dangers: ['The bit grabbing the wood and spinning it.'],
    checklist: ['Wood clamped or held against a fence', 'Chuck key removed', 'Speed set for the bit (bigger bits slower)'],
    never: ['Never hold small parts by hand.']
  },
  {
    id: 'sander', name: 'Sanders', match: /sander|sanding/i,
    reminder: 'Sanding: dust mask on and dust collection running; hold small parts in a jig.',
    dangers: ['Fine dust in the lungs.', 'Small parts snatched by belts and disks.'],
    checklist: ['Dust collection or vacuum on', 'Dust mask (N95 or better) on', 'Paper not worn through'],
    never: ['Never sand on the up-moving side of a disc sander.']
  },
  {
    id: 'scroll-saw', name: 'Scroll saw', match: /scroll saw/i,
    reminder: 'Scroll saw: hold-down foot set, blade tensioned, fingers to the side of the blade.',
    dangers: ['Fingers in front of the blade on tight turns.'],
    checklist: ['Blade tensioned', 'Hold-down foot just above the wood', 'Table square', 'Eye protection on'],
    never: ['Never change blades with the saw plugged in.']
  },
  {
    id: 'hand-tools', name: 'Chisels and hand saws', match: /chisel|dovetail saw|tenon saw|japanese saw|carving|knife/i,
    reminder: 'Chisels and saws: clamp the work, keep both hands behind the cutting edge, and keep tools sharp.',
    dangers: ['Slips from dull tools or work that isn\'t held.'],
    checklist: ['Work clamped', 'Edges sharp'],
    never: ['Never cut toward your hand or body.']
  }
]

/** The machines a Shop Mode step uses, from its tools and text. */
export function machinesFor(tools: string[], text = ''): Machine[] {
  const hay = [...tools, text].join(' ')
  return MACHINES.filter(m => m.match.test(hay))
}

export const GEAR = [
  { what: 'Eyes', how: 'Safety glasses for every power tool; a face shield at the lathe.' },
  { what: 'Ears', how: 'Ear muffs or plugs for routers, planers, table saws and dust collectors.' },
  { what: 'Lungs', how: 'An N95 or better mask for sanding and dusty cuts; a respirator with organic-vapour cartridges for solvent finishes.' },
  { what: 'Hands', how: 'No gloves near anything that spins: a glove can be grabbed and pull the hand in.' },
  { what: 'Clothes', how: 'No loose sleeves, jewelry or dangling cords; tie back long hair.' }
]

export const TABLE_SAW_FACTS = [
  'About 26,500 table saw blade-contact injuries are treated in US emergency rooms each year; about 1 in 10 is an amputation.',
  '89% happened with no blade guard in use.',
  'In the cases looked at closely, 63% were rip cuts and about 40% involved the wood moving unexpectedly, including kickback.'
]
export const TABLE_SAW_SOURCE = { label: 'CPSC 2017 table saw study', url: 'https://www.cpsc.gov/s3fs-public/2017%20Table%20Saw%20Special%20Study%20BP.PDF' }

export const DUST_FACTS = [
  'Wood dust can cause skin rashes, asthma and allergies.',
  'Dust from some hardwoods (such as oak, mahogany, beech, walnut, birch, elm and ash) is linked to nasal cancer.',
  'NIOSH recommends keeping wood dust under 1 mg/m³ over a working day; OSHA\'s limit is 15 mg/m³ total dust.',
  'Collect dust at the machine, wear a mask for sanding, and clean with a vacuum, not a broom or compressed air.'
]
export const DUST_SOURCE = { label: 'OSHA: wood dust', url: 'https://www.osha.gov/etools/woodworking/production/wood-dust' }

export const FINISH_SAFETY = [
  'Rags with oil finishes (linseed, tung, Danish oil, oil-based stain) can heat up and catch fire on their own. Lay them out flat to dry outdoors, or put them in a sealed metal can with water.',
  'Open a window and run a fan blowing out when using solvent finishes; wear a respirator with organic-vapour cartridges.',
  'Keep solvents and finishes in a metal cabinet away from heat, pilot lights and sparks.',
  'Read the label and data sheet for every product; never mix finishes or solvents the label doesn\'t list.'
]

export const FIRST_AID = [
  'Call 911 (or your local emergency number) for deep cuts, heavy bleeding or any amputation.',
  'Press firmly on the wound with a clean cloth and keep pressing; raise it above the heart.',
  'For an amputated part: wrap it in clean, damp gauze, put it in a sealed plastic bag, and put the bag on ice (never directly on ice). Take it with you.',
  'Eye injury: don\'t rub; rinse with clean water for dust, and get help for anything stuck in the eye.',
  'Keep a first-aid kit and a phone within reach of the machines.'
]

/** The mask a wood needs, from its health note. */
export function maskFor(caution: string): string {
  if (!caution) return 'A dust mask (N95) for sanding, as for any wood.'
  if (/sensiti|allerg|asthma|lungs|breath/i.test(caution)) return 'A well-fitted N95 or better for all cutting and sanding, with dust collection running. If you react, stop and use a powered respirator.'
  return 'An N95 dust mask for cutting and sanding, and gloves or long sleeves if it bothers your skin.'
}

/** The safety lines for one build step: each machine it uses, and finishing when it's a finish step. */
export function stepSafety(step: { title: string; text: string; tools: string[] }): string[] {
  const out = machinesFor(step.tools, `${step.title} ${step.text}`).map(m => m.reminder)
  if (/\b(finish|stain|oil|lacquer|polyurethane|shellac|varnish|wax)\b/i.test(step.title)) out.push('Finishing: open a window and run a fan, and spread oily rags flat outdoors to dry (they can catch fire in a pile).')
  return out
}
