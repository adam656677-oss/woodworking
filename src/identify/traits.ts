// What to look at to tell the Library's woods apart: the standing tree (leaves, bark, fruit, where it grows) and
// the board or log (end-grain pores, rays, colour, smell; weight and hardness come from the Library's own
// figures). Written in our own words from common field-guide features (USDA Forest Service and state extension
// tree guides) and the USDA Forest Products Laboratory's end-grain identification keys. Imported woods have no
// tree traits here: they don't grow wild in North America, so they are told apart from a board.

export type TreeQ = 'leaf' | 'arrange' | 'edge' | 'fruit' | 'bark' | 'region'
export type BoardQ = 'pores' | 'rays' | 'colour' | 'smell' | 'weight' | 'hardness'
export type Q = TreeQ | BoardQ

export type Option = { value: string; label: string; hint: string }
export type Question = { id: Q; mode: 'tree' | 'board'; ask: string; help: string; options: Option[]; /** Asked only when the leaf answer is one of these. */ onlyIfLeaf?: string[] }

const BROAD = ['simple', 'compound']

export const QUESTIONS: Question[] = [
  { id: 'leaf', mode: 'tree', ask: 'What are the leaves like?', help: 'Leaves tell trees apart best. In winter, look on the ground under the tree.', options: [
    { value: 'simple', label: 'Broad leaf, one blade', hint: 'One leaf on each stalk: oak, maple, cherry' },
    { value: 'compound', label: 'Broad leaf, many leaflets', hint: 'A stalk with a row of small leaflets: walnut, ash, hickory, locust' },
    { value: 'needles-bundle', label: 'Needles in bundles', hint: '2 to 5 long needles held together at the base: pines' },
    { value: 'needles-cluster', label: 'Soft needles in tufts', hint: 'Many short needles from little knobs, yellow and dropped in fall: larch, tamarack' },
    { value: 'needles-single', label: 'Needles one by one', hint: 'Each needle on its own along the twig: fir, spruce, hemlock, redwood' },
    { value: 'scales', label: 'Tiny scales', hint: 'Flat sprays of overlapping scales: the cedars' }
  ] },
  { id: 'arrange', mode: 'tree', ask: 'How do the leaves sit on the twig?', help: 'Look where the leaf stalks join the twig.', onlyIfLeaf: BROAD, options: [
    { value: 'opposite', label: 'In pairs, opposite', hint: 'Two leaves from the same spot, facing each other: maple, ash' },
    { value: 'alternate', label: 'One at a time', hint: 'Leaves take turns along the twig: most trees' }
  ] },
  { id: 'edge', mode: 'tree', ask: 'What is the leaf edge like?', help: 'For leaflets, look at one leaflet.', onlyIfLeaf: BROAD, options: [
    { value: 'lobed', label: 'Deep lobes', hint: 'Big rounded or pointed fingers: oak, maple, sycamore' },
    { value: 'toothed', label: 'Small teeth', hint: 'A saw-tooth edge: cherry, birch, elm, walnut' },
    { value: 'smooth', label: 'Smooth', hint: 'No teeth or lobes: tupelo, persimmon, locust' }
  ] },
  { id: 'fruit', mode: 'tree', ask: 'What fruit or seeds does it have?', help: 'On the tree or on the ground below it. Skip this if you see none.', options: [
    { value: 'acorn', label: 'Acorns', hint: 'Oaks' },
    { value: 'nut', label: 'Nuts in a husk or burr', hint: 'Walnut, hickory, pecan, beech, chestnut' },
    { value: 'keys', label: 'Winged seeds', hint: 'Helicopters or papery wings: maple, ash, elm, basswood' },
    { value: 'pod', label: 'Bean pods', hint: 'Locusts' },
    { value: 'berry', label: 'Berries or soft fruit', hint: 'Cherry, hackberry, persimmon, tupelo' },
    { value: 'ball', label: 'Hanging balls', hint: 'Spiky gumballs or soft button balls: sweetgum, sycamore' },
    { value: 'fluff', label: 'Cottony fluff', hint: 'Cottonwood, aspen' },
    { value: 'catkin', label: 'Catkins', hint: 'Small hanging tassels: birch, alder' },
    { value: 'cone', label: 'Cones', hint: 'Pines, firs, spruces and their kin' }
  ] },
  { id: 'bark', mode: 'tree', ask: 'What is the bark like?', help: 'Bark alone is often a guess (it changes with age). Use it with the leaves.', options: [
    { value: 'smooth', label: 'Smooth', hint: 'Grey and smooth like skin: beech, young maple, aspen' },
    { value: 'peeling', label: 'Peeling or patchy', hint: 'Papery curls or camouflage patches: birch, sycamore' },
    { value: 'shaggy', label: 'Long loose strips', hint: 'Strips curling away at the ends: shagbark hickory' },
    { value: 'furrowed', label: 'Deep ridges', hint: 'Ridges and grooves, often in diamonds: ash, walnut, red oak' },
    { value: 'plates', label: 'Scaly plates or blocks', hint: 'Flakes, plates or squares: cherry, white oak, pine, persimmon' },
    { value: 'warty', label: 'Corky warts', hint: 'Bumpy ridges of cork: hackberry' },
    { value: 'fibrous', label: 'Stringy and fibrous', hint: 'Soft red-brown strips: cedars, redwood, cypress' },
    { value: 'thorns', label: 'Big thorns', hint: 'Branched thorns on the trunk: honey locust' }
  ] },
  { id: 'region', mode: 'tree', ask: 'Where is the tree growing wild?', help: 'Planted trees can be anywhere; skip this for a yard tree.', options: [
    { value: 'east', label: 'East of the Rockies', hint: 'Eastern and central North America' },
    { value: 'west', label: 'Rockies to the Pacific', hint: 'Western North America' }
  ] },
  { id: 'pores', mode: 'board', ask: 'What do the pores look like on the end grain?', help: 'Pare the end clean with a sharp knife or razor and look with a 10× magnifier.', options: [
    { value: 'none', label: 'No pores', hint: 'Only the growth rings, like pine and cedar (softwoods)' },
    { value: 'ring', label: 'Big pores in a band', hint: 'A row of big pores at the start of each ring: oak, ash, elm, hickory' },
    { value: 'semi', label: 'Big pores fading out', hint: 'Bigger pores early in the ring, getting smaller: walnut, butternut' },
    { value: 'diffuse', label: 'Small pores all over', hint: 'Even, small pores across the ring: maple, cherry, birch, most imports' }
  ] },
  { id: 'rays', mode: 'board', ask: 'Can you see rays as flecks?', help: 'On a quartersawn face (or the end grain), rays show as shiny flecks or lines.', options: [
    { value: 'big', label: 'Yes, big flecks', hint: 'Shiny ribbons or flecks: oak, sycamore, beech' },
    { value: 'fine', label: 'No, or very fine', hint: 'Most woods' }
  ] },
  { id: 'colour', mode: 'board', ask: 'What colour is the heartwood?', help: 'Look at a fresh cut or sanded face; old surfaces darken.', options: [
    { value: 'pale', label: 'White to cream', hint: 'Maple, ash, basswood, spruce' },
    { value: 'yellow', label: 'Yellow, gold or greenish', hint: 'Poplar, black locust, teak, yellow cedar' },
    { value: 'tan', label: 'Light brown or pinkish tan', hint: 'Oak, elm, beech, hickory' },
    { value: 'red', label: 'Red, orange or reddish brown', hint: 'Cherry, mahogany, padauk, redwood, cedar' },
    { value: 'brown', label: 'Dark brown to black', hint: 'Walnut, wenge, ipe, rosewood' },
    { value: 'purple', label: 'Purple', hint: 'Purpleheart' }
  ] },
  { id: 'smell', mode: 'board', ask: 'How does it smell when you cut or sand it?', help: 'Fresh sawdust smells strongest.', options: [
    { value: 'cedar', label: 'Cedar, like a pencil', hint: 'Cedars' },
    { value: 'resin', label: 'Piney or resin', hint: 'Pine, fir, larch' },
    { value: 'sour', label: 'Sour, like vinegar', hint: 'Oak, chestnut, cypress' },
    { value: 'spicy', label: 'Spicy, like root beer', hint: 'Sassafras' },
    { value: 'sweet', label: 'Sweet or flowery', hint: 'Cherry, rosewood' },
    { value: 'none', label: 'Nothing strong', hint: 'Most woods' }
  ] },
  { id: 'weight', mode: 'board', ask: 'How heavy is it for its size?', help: 'Compare with a pine 2×4 (light) and an oak board (heavy).', options: [
    { value: 'light', label: 'Light', hint: 'Like pine, cedar, basswood' },
    { value: 'medium', label: 'Medium', hint: 'Like cherry, soft maple, walnut' },
    { value: 'heavy', label: 'Heavy', hint: 'Like oak, hard maple, hickory' }
  ] },
  { id: 'hardness', mode: 'board', ask: 'Press a thumbnail into it. Does it dent?', help: 'Try it on the side of the board, away from the edge.', options: [
    { value: 'soft', label: 'Dents easily', hint: 'Pine, cedar, basswood, poplar' },
    { value: 'medium', label: 'Dents a little', hint: 'Cherry, walnut, soft maple' },
    { value: 'hard', label: 'Hardly dents', hint: 'Oak, hard maple, hickory' }
  ] }
]

export type TreeTraits = Partial<Record<TreeQ, string[]>>
export type BoardTraits = Record<'pores' | 'rays' | 'colour' | 'smell', string[]>

// Tree traits, by Library species id: leaf / arrange / edge / fruit / bark / region. `|` separates values that
// are all right (young and old bark, or two leaf shapes on one tree).
const TREE_TABLE: Record<string, string> = {
  'red-alder': 'simple alternate toothed cone|catkin smooth west',
  'white-ash': 'compound opposite smooth|toothed keys furrowed east',
  'aspen': 'simple alternate toothed fluff|catkin smooth east|west',
  'basswood': 'simple alternate toothed keys furrowed east',
  'american-beech': 'simple alternate toothed nut smooth east',
  'yellow-birch': 'simple alternate toothed catkin peeling east',
  'paper-birch': 'simple alternate toothed catkin peeling east|west',
  'butternut': 'compound alternate toothed nut furrowed east',
  'black-cherry': 'simple alternate toothed berry plates|smooth east',
  'american-chestnut': 'simple alternate toothed nut furrowed east',
  'cottonwood': 'simple alternate toothed fluff|catkin furrowed|smooth east',
  'american-elm': 'simple alternate toothed keys furrowed east',
  'hackberry': 'simple alternate toothed berry warty east',
  'hickory': 'compound alternate toothed nut shaggy east',
  'pecan': 'compound alternate toothed nut furrowed|plates east',
  'honey-locust': 'compound alternate smooth pod plates|thorns east',
  'black-locust': 'compound alternate smooth pod furrowed east|west',
  'hard-maple': 'simple opposite lobed keys plates|furrowed east',
  'soft-maple': 'simple opposite lobed keys smooth|plates|shaggy east',
  'red-oak': 'simple alternate lobed acorn furrowed east',
  'white-oak': 'simple alternate lobed acorn plates east',
  'live-oak': 'simple alternate smooth acorn furrowed|plates east',
  'sassafras': 'simple alternate lobed|smooth berry furrowed east',
  'sweetgum': 'simple alternate lobed ball furrowed east',
  'sycamore': 'simple alternate lobed ball peeling east',
  'tupelo': 'simple alternate smooth berry plates|furrowed east',
  'black-walnut': 'compound alternate toothed nut furrowed east',
  'yellow-poplar': 'simple alternate lobed keys|cone furrowed east',
  'persimmon': 'simple alternate smooth berry plates east',
  'eastern-white-pine': 'needles-bundle - - cone smooth|furrowed east',
  'sugar-pine': 'needles-bundle - - cone furrowed|plates west',
  'ponderosa-pine': 'needles-bundle - - cone plates west',
  'southern-yellow-pine': 'needles-bundle - - cone plates east',
  'douglas-fir': 'needles-single - - cone furrowed west',
  'white-fir': 'needles-single - - cone smooth|furrowed west',
  'balsam-fir': 'needles-single - - cone smooth east',
  'eastern-hemlock': 'needles-single - - cone furrowed east',
  'western-hemlock': 'needles-single - - cone furrowed|plates west',
  'western-red-cedar': 'scales - - cone fibrous west',
  'eastern-red-cedar': 'scales - - berry fibrous east',
  'northern-white-cedar': 'scales - - cone fibrous east',
  'alaska-yellow-cedar': 'scales - - cone fibrous west',
  'redwood': 'needles-single - - cone fibrous west',
  'bald-cypress': 'needles-single - - cone|ball fibrous east',
  'sitka-spruce': 'needles-single - - cone plates west',
  'engelmann-spruce': 'needles-single - - cone plates west',
  'eastern-spruce': 'needles-single - - cone plates east',
  'western-larch': 'needles-cluster - - cone plates west',
  'tamarack': 'needles-cluster - - cone plates east'
}

// Board traits: pores / rays / colour / smell.
const BOARD_TABLE: Record<string, string> = {
  'red-alder': 'diffuse fine tan|red none',
  'white-ash': 'ring fine pale|tan none',
  'aspen': 'diffuse fine pale none',
  'basswood': 'diffuse fine pale none',
  'american-beech': 'diffuse big|fine tan none',
  'yellow-birch': 'diffuse fine pale|tan none',
  'paper-birch': 'diffuse fine pale none',
  'butternut': 'semi fine tan none',
  'black-cherry': 'diffuse|semi fine red|tan sweet|none',
  'american-chestnut': 'ring fine tan sour',
  'cottonwood': 'diffuse fine pale none',
  'american-elm': 'ring fine tan none',
  'hackberry': 'ring fine pale|yellow none',
  'hickory': 'ring fine pale|tan none',
  'pecan': 'semi|ring fine pale|tan none',
  'honey-locust': 'ring fine tan|red none',
  'black-locust': 'ring fine yellow none',
  'hard-maple': 'diffuse fine pale none',
  'soft-maple': 'diffuse fine pale|tan none',
  'red-oak': 'ring big tan|red sour',
  'white-oak': 'ring big tan sour',
  'live-oak': 'diffuse|semi big tan|brown sour',
  'sassafras': 'ring fine tan spicy',
  'sweetgum': 'diffuse fine pale|tan none',
  'sycamore': 'diffuse big pale|tan none',
  'tupelo': 'diffuse fine pale|tan none',
  'black-walnut': 'semi fine brown none',
  'yellow-poplar': 'diffuse fine yellow|pale none',
  'persimmon': 'semi fine pale|brown none',
  'eastern-white-pine': 'none fine pale|tan resin',
  'sugar-pine': 'none fine pale resin',
  'ponderosa-pine': 'none fine pale|yellow resin',
  'southern-yellow-pine': 'none fine yellow|tan resin',
  'douglas-fir': 'none fine tan|red resin',
  'white-fir': 'none fine pale none',
  'balsam-fir': 'none fine pale resin|none',
  'eastern-hemlock': 'none fine pale|tan sour|none',
  'western-hemlock': 'none fine pale|tan sour|none',
  'western-red-cedar': 'none fine red|tan cedar',
  'eastern-red-cedar': 'none fine red|purple cedar',
  'northern-white-cedar': 'none fine tan|pale cedar',
  'alaska-yellow-cedar': 'none fine yellow cedar',
  'redwood': 'none fine red none',
  'bald-cypress': 'none fine tan|yellow sour',
  'sitka-spruce': 'none fine pale none|resin',
  'engelmann-spruce': 'none fine pale none|resin',
  'eastern-spruce': 'none fine pale none|resin',
  'western-larch': 'none fine red|tan resin',
  'tamarack': 'none fine tan resin',
  'genuine-mahogany': 'diffuse fine red|brown none',
  'african-mahogany': 'diffuse fine red|tan none',
  'sapele': 'diffuse fine red|brown none',
  'teak': 'semi|ring fine yellow|brown none',
  'iroko': 'diffuse fine yellow|brown none',
  'purpleheart': 'diffuse fine purple none',
  'padauk': 'diffuse fine red none',
  'wenge': 'diffuse fine brown none',
  'bubinga': 'diffuse fine red none',
  'jatoba': 'diffuse fine red|brown none',
  'ipe': 'diffuse fine brown none',
  'spanish-cedar': 'semi|diffuse fine red|tan cedar',
  'european-beech': 'diffuse big|fine tan none',
  'indian-rosewood': 'diffuse fine brown|purple sweet',
  'cocobolo': 'diffuse fine red|brown sweet|spicy'
}

const vals = (s: string) => (s === '-' ? undefined : s.split('|'))

export function treeTraits(id: string): TreeTraits | undefined {
  const row = TREE_TABLE[id]
  if (!row) return undefined
  const [leaf, arrange, edge, fruit, bark, region] = row.split(' ')
  const t: TreeTraits = { leaf: vals(leaf), fruit: vals(fruit), bark: vals(bark), region: vals(region) }
  if (vals(arrange)) t.arrange = vals(arrange)
  if (vals(edge)) t.edge = vals(edge)
  return t
}

export function boardTraits(id: string): BoardTraits | undefined {
  const row = BOARD_TABLE[id]
  if (!row) return undefined
  const [pores, rays, colour, smell] = row.split(' ').map(s => s.split('|'))
  return { pores, rays, colour, smell }
}

export const TREE_IDS = Object.keys(TREE_TABLE)
export const BOARD_IDS = Object.keys(BOARD_TABLE)

/** The tell-tale sign that settles it between look-alikes, in plain words. */
export const TELLS: Record<string, string> = {
  'red-alder': 'Western tree with smooth grey bark, often white with lichen; the cut wood turns orange-red within minutes.',
  'white-ash': 'Leaves in pairs with 5 to 9 leaflets; diamond-patterned bark. Ash is heavier and harder than hackberry and elm.',
  'aspen': 'Round leaves on flat stalks that flutter in the slightest wind; white-green bark with black scars.',
  'basswood': 'Big heart-shaped, lopsided leaves; the wood is very light and soft (a thumbnail dents it easily).',
  'american-beech': 'Smooth, elephant-grey bark even on big trees; long, sharp, cigar-shaped buds. Small, dense ray flecks on every face of the wood.',
  'yellow-birch': 'Bronze bark peeling in thin curls; a scraped twig smells of wintergreen.',
  'paper-birch': 'Chalk-white bark peeling in papery sheets.',
  'butternut': 'Like walnut but with a sticky, oblong nut and pale, light, soft wood (walnut is chocolate brown).',
  'black-cherry': 'Dark bark like burnt potato chips; a scraped twig smells of bitter almond. The wood darkens to red-brown in light and burns easily on the saw.',
  'american-chestnut': 'Long leaves with a bristle on every tooth; spiny burrs. Lumber is almost always reclaimed, with worm holes; ring pores like oak but no big rays.',
  'cottonwood': 'Triangular leaves on flat stalks; cotton in early summer. The wood is woolly and smells unpleasant when wet.',
  'american-elm': 'Lopsided leaf base, rough on top; vase-shaped tree. On the end grain the late pores form wavy bands, like a feather.',
  'hackberry': 'Corky, warty bark; small purple berries. The wood looks like ash but lighter in weight, with a greyer colour.',
  'hickory': 'Shaggy strips peeling off the trunk; 5 leaflets. Very heavy and tough wood that dulls tools.',
  'pecan': 'Many (9 to 17) narrow, curved leaflets; the familiar pecan nut. The wood is like hickory, slightly lighter.',
  'honey-locust': 'Feathery leaves of tiny leaflets, big branched thorns on many trees, long twisted pods. Reddish-brown heartwood.',
  'black-locust': 'Paired thorns at the twigs, white sweet flowers in spring; the wood is yellow-green and glows under UV light.',
  'hard-maple': 'Leaves in pairs with smooth-edged lobes and U-shaped notches; sap is sweet. A thumbnail barely dents the wood.',
  'soft-maple': 'Leaves in pairs with toothed lobes and V-shaped notches; red twigs and buds. The wood dents more easily than hard maple.',
  'red-oak': 'Lobes end in bristle points. On the end grain the big pores are open: you can blow through a thin end-grain slice.',
  'white-oak': 'Rounded lobes with no bristles. On the end grain the big pores are plugged (tyloses): you can\'t blow through it, so it holds water.',
  'live-oak': 'Small, leathery, evergreen leaves on a wide, low-spreading tree in the Southeast; very heavy wood.',
  'sassafras': 'Three leaf shapes on one tree (mitten, three-lobed, plain); crushed leaves and the sawdust smell like root beer.',
  'sweetgum': 'Star-shaped, five-pointed leaves; spiky gumballs on the ground. The wood twists as it dries.',
  'sycamore': 'Bark peeling in patches, bright white higher up; huge maple-like leaves that take turns along the twig. Quartersawn wood shows dense flecks (lacewood look).',
  'tupelo': 'Glossy oval leaves that turn scarlet early in fall; the wood has twisted, interlocked grain that won\'t split.',
  'black-walnut': 'Many leaflets, a round green husk around the nut; the husk stains hands brown. Chocolate-brown heartwood.',
  'yellow-poplar': 'Tulip-shaped leaves with a flat, notched tip; tulip flowers. The wood is greenish, often with purple streaks.',
  'persimmon': 'Bark in small square blocks like alligator skin; orange fruit after frost. The heartwood (rare) is nearly black.',
  'eastern-white-pine': '5 soft needles in each bundle; long, thin cones. Light, soft, creamy wood.',
  'sugar-pine': '5 needles in each bundle; the longest cones of any pine (often over a foot). Sugary resin.',
  'ponderosa-pine': '3 long needles in a bundle; orange bark plates like puzzle pieces that smell of vanilla.',
  'southern-yellow-pine': '2 or 3 needles in a bundle in the Southeast; heavy, resinous wood with hard, dark late-wood bands.',
  'douglas-fir': 'Cones with three-pointed bracts sticking out like mouse tails. Strong orange late-wood bands in the lumber.',
  'white-fir': 'Long, blue-green flat needles; cones stand upright on the branches. Plain, pale wood with no resin smell.',
  'balsam-fir': 'Flat needles with two white stripes underneath; resin blisters in the smooth bark; Christmas-tree smell.',
  'eastern-hemlock': 'Short, flat needles on tiny stalks; small cones less than an inch long. The wood splinters and smells sour when wet.',
  'western-hemlock': 'Drooping top leader; short flat needles of uneven length. Even, pale wood.',
  'western-red-cedar': 'Flat sprays of scales with white bow-tie marks underneath; the wood is very light, reddish, and smells strongly of cedar.',
  'eastern-red-cedar': 'Blue berry-like cones; purple-red heartwood with cream sapwood; the smell of a cedar chest.',
  'northern-white-cedar': 'Flat, fan-like sprays; small upright cones. Light tan wood with a mild cedar smell.',
  'alaska-yellow-cedar': 'Drooping branch sprays; the wood is bright yellow with a smell like raw potato.',
  'redwood': 'Coastal California giants; flat needles in two rows; thick, soft, red fibrous bark. Light, red, non-resinous wood.',
  'bald-cypress': 'Needles that turn copper and drop in fall; "knees" poking up from wet ground. The wood smells sour and feels slightly greasy.',
  'sitka-spruce': 'Stiff, sharp needles that prick your hand; coastal Pacific Northwest. Pale, even, light wood (used for guitar tops).',
  'engelmann-spruce': 'Sharp needles; high Rocky Mountain forests. Very light, pale wood.',
  'eastern-spruce': 'Sharp, square needles you can roll between your fingers; small cones. Pale, light wood.',
  'western-larch': 'Soft needles in tufts that turn gold and fall in autumn; thick cinnamon bark. Heavy for a softwood.',
  'tamarack': 'Soft needles in tufts that turn gold and fall; small cones; northern bogs.',
  'genuine-mahogany': 'Pinkish brown that darkens to deep red-brown; ribbon figure when quartersawn. Lighter in colour and weight than most "mahogany" look-alikes.',
  'african-mahogany': 'Like genuine mahogany but with more ribbon stripe and fuzzier grain.',
  'sapele': 'Strong, even ribbon stripe on quartersawn faces; a faint cedar-like smell when cut.',
  'teak': 'Feels oily or waxy, smells of leather; golden brown. Dulls tools quickly.',
  'iroko': 'Golden to brown, darkens with age; often has hard stone-like deposits that chip blades.',
  'purpleheart': 'Brown when freshly cut, turning purple within hours in light.',
  'padauk': 'Bright orange-red when fresh, fading to brown over time; dust stains skin orange.',
  'wenge': 'Nearly black with light tan stripes; coarse and splintery.',
  'bubinga': 'Pink-red with purple veins; very heavy; often sold as figured slabs.',
  'jatoba': 'Salmon-red to reddish brown, very hard and heavy; sold as Brazilian cherry flooring.',
  'ipe': 'Olive-brown, extremely heavy (it sinks in water); yellow powder in its pores.',
  'spanish-cedar': 'Light pinkish brown with a spicy cedar smell; used for cigar boxes. Sticky resin may weep out.',
  'european-beech': 'Like American beech but often steamed to an even pinkish tan.',
  'indian-rosewood': 'Purple-brown with dark streaks, a sweet rose smell when cut; oily.',
  'cocobolo': 'Orange-red with black streaks, very oily and heavy; spicy smell. A strong skin and lung irritant.'
}
