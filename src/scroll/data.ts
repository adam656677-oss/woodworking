// The scroll saw studio's ladder: six levels from 15-minute first cuts to projects that take days, 32 projects,
// the lessons and the safety rules. Plain words; inches only.

export type Level = { n: number; name: string; time: string; skills: string; blade: string }
export const LEVELS: Level[] = [
  { n: 1, name: 'First cuts', time: '15 to 45 min', skills: 'Blade tension, squaring the table, straight lines, gentle curves, pivot turns', blade: '#5 skip-tooth in 3/4" pine or poplar' },
  { n: 2, name: 'Simple shapes', time: '1 to 2 hr', skills: 'Sticking a pattern on, following a line, sanding edges', blade: '#5 skip-tooth or reverse-tooth' },
  { n: 3, name: 'Inside cuts', time: '2 to 4 hr', skills: 'Drilling entry holes, threading the blade, small tight turns', blade: '#2 or #3 in 1/4" to 1/2" wood' },
  { n: 4, name: 'Puzzles, boxes and toys', time: '3 to 6 hr', skills: 'Stack cutting, tight-fit pieces, bevel cuts, compound cuts', blade: '#5 or #7; stack height sets the size' },
  { n: 5, name: 'Advanced', time: '1 to 2 days', skills: 'Intarsia (shaping pieces of different woods), segmentation, inlay', blade: '#5 to #9 in hardwoods' },
  { n: 6, name: 'All day and beyond', time: '8 hr to several weeks', skills: 'Hundreds of inside cuts, portraits, marquetry, large panels', blade: '#2/0 to #2, spiral for portraits' }
]

export type Who = 'Kids and adults' | 'Kids' | 'Adults'
export type ScrollProject = {
  id: string
  name: string
  level: number
  who: Who
  time: string
  /** Wood and thickness, in plain words. */
  wood: string
  thickness: number
  /** A pattern in the app's library, when there is one. */
  pattern?: string
  steps: string[]
}

const P = (id: string, name: string, level: number, who: Who, time: string, wood: string, thickness: number, steps: string[], pattern?: string): ScrollProject =>
  ({ id, name, level, who, time, wood, thickness, steps, ...(pattern ? { pattern } : {}) })

export const SCROLL_PROJECTS: ScrollProject[] = [
  // 1. First cuts
  P('practice-sheet', 'Practice sheet: lines, curves, circles, corners', 1, 'Kids and adults', '20 min', 'Pine or poplar', 0.75, [
    'Print the practice sheet at full size and stick it to the board with spray glue or packing tape.',
    'Check the blade is tight (it should ping, and give no more than 1/8" sideways) and square to the table.',
    'Cut the straight line, then the gentle curve, then the tight curves, feeding slowly and steering with both hands.',
    'For the points and square corners, cut in, back out, and come in from the other side.',
    'Cut the circles last, turning the board smoothly without stopping.'
  ], 'practice'),
  P('silhouettes', 'Animal silhouette shelf-sitters', 1, 'Kids and adults', '30 min each', 'Pine, poplar or plywood', 0.75, [
    'Pick a simple animal outline (cat, bird, whale) from a free pattern site and print it 4" to 6" tall.',
    'Stick it on so the grain runs along the longest part, so legs and tails stay strong.',
    'Cut the outline with a #5 blade, staying just outside the line.',
    'Sand the edges, take the paper off, and finish with oil or paint.'
  ]),
  P('xmas-ornaments', 'Christmas tree and star ornaments', 1, 'Kids and adults', '20 min each', 'Plywood or pine', 0.5, [
    'Print the star or tree pattern and stick it on.',
    'Drill the hanging hole first with a 1/8" bit.',
    'Cut each straight side into the valley, back out, and cut the next side in to meet it.',
    'Sand, paint, and add a ribbon through the hole.'
  ], 'star-ornament'),
  P('name-puzzle', "Child's name puzzle (letters fit a board)", 1, 'Kids', '45 min', 'Pine or poplar', 0.75, [
    'Print the name in a thick, rounded font, about 2" tall, with the letters touching the bottom line.',
    'Stick it on a board a little bigger than the name.',
    'Cut the letters out one by one; the board around them becomes the tray.',
    'Sand, paint each letter a different color, and seal with water-based finish (safe for little ones).'
  ]),
  // 2. Simple shapes
  P('animal-puzzle', 'Freestanding animal puzzle, 5 to 8 pieces', 2, 'Kids and adults', '1 to 2 hr', 'Hardwood or pine', 0.75, [
    'Print an animal puzzle pattern (an elephant or a dinosaur) and stick it on 3/4" wood.',
    'Cut the outline first, then cut it into pieces along the lines with a #5 blade.',
    'Keep the pieces chunky; nothing narrower than 1/2" for little hands.',
    'Sand every edge round so the pieces slide apart, and finish with oil.'
  ]),
  P('toy-plane', 'Toy airplane or car cutout', 2, 'Kids', '1 hr', 'Pine', 0.75, [
    'Print a side view of the plane or car, about 6" long.',
    'Cut the outline; drill axle holes before cutting if it has wheels.',
    'Glue on 1-1/2" wooden wheels on dowel axles, with a washer gap.',
    'Sand all corners round; no small parts for children under three.'
  ]),
  P('door-hanger', 'Door hanger and wall hooks', 2, 'Kids and adults', '1 hr', 'Plywood', 0.25, [
    'Print the door hanger at full size and stick it on 1/4" plywood.',
    'Drill an entry hole in the knob circle and cut it out.',
    'Cut the slit in from the edge to the circle, then cut the outline.',
    'Sand, then paint or wood-burn a name or "Do not disturb".'
  ], 'door-hanger'),
  P('napkin-holder', 'Napkin holder', 2, 'Kids and adults', '1 to 2 hr', 'Pine or poplar', 0.5, [
    'Tape two 1/2" blanks together and stick the side pattern on top.',
    'Drill an entry hole in the heart and cut it out of both at once.',
    'Cut the outline through both pieces so the sides match.',
    'Glue and nail the sides to a 6" × 3" base, sand and finish.'
  ], 'napkin-holder'),
  // 3. Inside cuts
  P('fret-name-sign', 'Fretwork name sign with inside letters', 3, 'Kids and adults', '2 to 3 hr', 'Baltic birch plywood', 0.25, [
    'Make or print the name in a stencil-style font, so the middles of O, A, B and R are held by bridges.',
    'Drill a 1/16" entry hole inside every letter.',
    'Thread the blade through each hole, cut the letter, and move to the next. Work from the middle out.',
    'Cut the outline last, sand lightly with the paper still on, then peel it off.'
  ]),
  P('snowflakes', 'Snowflake ornaments', 3, 'Kids and adults', '1 hr each', 'Baltic birch plywood', 0.25, [
    'Print the snowflake and stick it on; stack two or three blanks to make several at once.',
    'Drill every entry hole with a 1/16" bit and the hanging hole with a 1/16" bit.',
    'Cut all the inside shapes first with a #2 blade, then the outline.',
    'Sand lightly; finish with white paint or clear spray.'
  ], 'snowflake'),
  P('luminary', 'Candle luminary with cut-out stars', 3, 'Adults', '3 hr', 'Baltic birch plywood', 0.25, [
    'Tape four blanks into a stack and stick one star panel on top.',
    'Drill each star\'s entry hole and cut the stars with a #2 or #3 blade.',
    'Cut the outline, separate the panels, and glue them into a box with a base.',
    'Light it with an LED candle only, never a flame.'
  ], 'luminary'),
  P('lattice-trivet', 'Lattice trivet', 3, 'Adults', '2 hr', 'Maple, cherry or walnut', 0.75, [
    'Print the lattice at full size; keep the bars at least 3/8" wide.',
    'Drill an entry hole in every opening.',
    'Cut each opening with a #5 or #7 blade, keeping the feed slow so hardwood doesn\'t burn.',
    'Cut the outline, sand, and finish with oil (not a film finish, which softens under hot pots).'
  ], 'lattice-trivet'),
  P('bookmarks', 'Fretwork bookmarks (thin hardwood)', 3, 'Adults', '1 hr', 'Thin hardwood, 1/8"', 0.125, [
    'Stick the pattern on 1/8" hardwood, then tape it to a piece of 1/8" plywood underneath so the thin wood doesn\'t flutter.',
    'Drill every entry hole with a 1/16" bit.',
    'Cut the inside shapes with a #2/0 or #1 blade, slowly.',
    'Cut the outline, sand very lightly, and add a tassel.'
  ], 'bookmark'),
  // 4. Puzzles, boxes and toys
  P('noahs-ark', "Noah's Ark puzzle with animals", 4, 'Kids and adults', '4 to 6 hr', 'Pine or hardwood', 0.75, [
    'Print the ark and the animal pairs. Stack-cut the pairs so both animals match.',
    'Cut the ark body into puzzle pieces that slot together; keep every piece at least 1/2" thick at its narrowest.',
    'Sand every edge, round the corners for small hands.',
    'Finish with a food-safe oil or water-based finish.'
  ]),
  P('one-board-box', 'Box cut from one board', 4, 'Adults', '3 hr', 'Hardwood, 2" to 3" thick block', 2, [
    'Cut the outline of the box from the block with a #7 or #9 blade.',
    'Slice off a 1/4" back, then cut the inside out in one piece; it becomes the drawer.',
    'Glue the back on, then slice the drawer\'s own back and hollow it the same way.',
    'Sand the drawer until it slides, and finish with oil and wax.'
  ]),
  P('collapsible-basket', 'Collapsible basket (one spiral cut)', 4, 'Adults', '2 hr', 'Hardwood, 3/4"', 0.75, [
    'Print the spiral and stick it on a 3/4" disc.',
    'Tilt the table 3° to 6°. Drill a small entry hole at the same angle.',
    'Cut the whole spiral in one go, always turning the same way and never stopping.',
    'Push the middle down: it becomes a basket. Add a handle across the top.'
  ], 'basket'),
  P('inlay-coasters', 'Inlay coaster set (double-bevel inlay)', 4, 'Adults', '4 hr', 'Two contrasting hardwoods, 1/4"', 0.25, [
    'Tape a light and a dark board together and stick a simple shape on top.',
    'Tilt the table about 2° to 4° (test on scrap) and drill the entry hole at the same angle.',
    'Cut the shape, keeping it always on the same side of the blade.',
    'Swap the pieces: the shape from one board wedges tightly into the hole in the other. Glue, sand flush, cut the coaster round.'
  ]),
  P('compound-reindeer', 'Compound-cut 3D reindeer and ornaments', 4, 'Adults', '1 hr each', 'Hardwood block, 1-1/2" square', 1.5, [
    'Stick the front view on one face and the side view on the next face of a square block.',
    'Cut the first view, then tape the scraps back on to make it square again.',
    'Turn it 90° and cut the second view.',
    'Unwrap the scraps: the 3D shape is inside. Use a #7 or #9 blade and a slow feed.'
  ]),
  P('stack-ornaments', 'Stack-cut set of 8 matching ornaments', 4, 'Adults', '2 hr', 'Eight 1/8" plywood blanks', 0.125, [
    'Stack eight 1/8" blanks (1" in all) and wrap the edges with tape or drive brads in the waste.',
    'Stick one pattern on top; the blade helper says a #5 or #7 for a 1" stack.',
    'Drill the hanging hole through the whole stack, then cut.',
    'Separate the eight ornaments and sand each one.'
  ], 'star-ornament'),
  // 5. Advanced
  P('segmentation', 'Segmentation art (stained or painted pieces)', 5, 'Adults', '1 day', 'Poplar or pine, 3/4"', 0.75, [
    'Cut the whole picture apart along every line, numbering each piece on the back.',
    'Round the edges of each piece with a sanding mop or by hand so the lines show.',
    'Stain or paint each piece its own color; some pieces can be raised on 1/8" shims.',
    'Glue them back together on a thin backer board.'
  ]),
  P('intarsia-animal', 'Intarsia animal from 4 to 6 woods', 5, 'Adults', '1 to 2 days', 'Woods by color: maple, walnut, cherry, padauk', 0.75, [
    'Make copies of the pattern; cut out each piece\'s paper and stick it on the wood whose color matches.',
    'Run the grain the way fur or feathers lie.',
    'Cut every piece with a #5 blade, test the fit, and trim until there are no gaps.',
    'Shape each piece (rounded, some lower than others) with sanders, then glue to a backer and finish.'
  ]),
  P('ring-bowl', 'Stacked-ring bowl', 5, 'Adults', '1 day', 'Hardwood, 3/4"', 0.75, [
    'Print the ring pattern; it shows how many rings and the table tilt.',
    'Tilt the table to the angle and drill an entry hole at the same angle for each ring.',
    'Cut each ring with the waste always on the same side.',
    'Stack the rings into a cone, glue them, sand smooth, and finish.'
  ], 'ring-bowl'),
  P('fret-shelf', 'Fretwork wall shelf with brackets', 5, 'Adults', '1 day', 'Hardwood or Baltic birch, 1/4" to 1/2"', 0.375, [
    'Stack-cut the two brackets so they match.',
    'Cut all the inside openings first, then the outlines.',
    'Fit the shelf into notches cut in the back and the brackets.',
    'Glue, sand and finish; hang on screws into a stud or wall anchors.'
  ]),
  P('puzzle-box', 'Puzzle box with a secret drawer', 5, 'Adults', '1 to 2 days', 'Hardwood', 0.75, [
    'Cut the layers of the box from the same board so the grain lines up.',
    'Cut the hidden drawer and its catch from the inside layers.',
    'Glue the layers, keeping glue away from the parts that must move.',
    'Sand and test that the drawer only opens the secret way, then finish.'
  ]),
  P('rocking-clock', 'Rocking chair clock', 5, 'Adults', '1 day', 'Hardwood, 1/4" and 1/2"', 0.25, [
    'Cut the chair sides as a stacked pair, then the back fretwork with inside cuts.',
    'Drill the clock hole with a Forstner bit to fit a clock insert.',
    'Glue the chair together on a flat surface, checking it rocks evenly.',
    'Finish, then press in the clock insert.'
  ]),
  // 6. All day and beyond
  P('fret-clock', 'Freestanding fretwork clock', 6, 'Adults', '2 to 4 days', 'Baltic birch or hardwood, 1/4"', 0.25, [
    'Print every layer; most have dozens to hundreds of inside cuts.',
    'Drill all the entry holes in a layer before cutting any of it.',
    'Cut one layer at a time with a #2/0 or #2 blade, the smallest openings first.',
    'Assemble the layers, fit the clock insert, and finish with spray.'
  ]),
  P('portrait', 'Photo portrait in fretwork', 6, 'Adults', '1 to 3 days', 'Baltic birch plywood, 1/8" to 1/4"', 0.125, [
    'Turn a high-contrast photo into black and white areas where every white area joins the frame.',
    'Stick the pattern on; tape a backer board under thin plywood.',
    'Use a spiral blade, cut the small openings first, and rest often.',
    'Paint the back board black so the portrait stands out.'
  ]),
  P('marquetry', 'Marquetry picture', 6, 'Adults', '3 days to weeks', 'Veneers, 1/42" to 1/16"', 0.0625, [
    'Stack the veneers for two pieces with a waste sheet on each side and tape them into a "packet".',
    'Tilt the table about 13° (test on scrap) for a gap-free fit, and cut with a #2/0 blade.',
    'Fit each piece into the picture as it\'s cut, taping from the front.',
    'Glue the finished picture to a panel under even pressure, then sand and finish.'
  ]),
  P('intarsia-scene', 'Large intarsia scene (landscape or wildlife)', 6, 'Adults', '1 to 3 weeks', 'Many woods by color', 0.75, [
    'Plan the woods for sky, land and animals by color and grain.',
    'Cut and fit section by section, numbering every piece.',
    'Shape for depth: far things low, near things high.',
    'Glue to a backer cut to the outline and finish with clear gel.'
  ]),
  P('fret-cross', 'Ornate fretwork cross or tower', 6, 'Adults', '2 to 4 days', 'Hardwood, 1/4"', 0.25, [
    'Print each face; stack-cut matching faces.',
    'Drill every entry hole, then cut the openings smallest to largest.',
    'Assemble with glue and small clamps, checking it is square.',
    'Finish with spray so finish doesn\'t pool in the openings.'
  ]),
  P('shadow-box', 'Layered 3D shadow box', 6, 'Adults', '1 to 2 days', 'Baltic birch plywood, 1/8"', 0.125, [
    'Print the layers, from the background to the front.',
    'Cut each layer (most are fretwork with many inside cuts).',
    'Paint each layer a lighter or darker shade so it shows depth.',
    'Stack with 1/8" spacers between layers and frame it.'
  ]),
  P('fret-panel', 'Wall-sized fretwork panel or room divider', 6, 'Adults', '1 to several weeks', 'Baltic birch plywood, 1/4" to 1/2"', 0.375, [
    'Tile the pattern across many printed pages and tape them together using the + marks.',
    'Cut it in sections that fit past the saw\'s arm, or use a spiral blade.',
    'Support the big panel on a side table so it never hangs off the saw.',
    'Join the sections in a frame and finish with spray.'
  ])
]

export const levelOf = (n: number) => LEVELS[n - 1]

export type Lesson = { id: string; title: string; steps: string[] }
export const SCROLL_LESSONS: Lesson[] = [
  { id: 'tension', title: 'Blade tension', steps: ['Tighten until the blade gives no more than 1/8" when pushed sideways at the middle.', 'Pluck it: a high "ping" is about right.', 'Too loose and it wanders and breaks; too tight and it snaps.'] },
  { id: 'square', title: 'Squaring the blade', steps: ['Unplug the saw. Set a small square on the table against the blade.', 'Tilt the table until the blade touches the square all along.', 'Check by cutting into a scrap, turning it round, and seeing if the blade slides back into the kerf.'] },
  { id: 'patterns', title: 'Attaching patterns', steps: ['Cover the wood with blue painter\'s tape, then spray glue the pattern onto the tape.', 'The tape lets the pattern peel off clean and helps lubricate the blade.', 'Line the grain up with the longest, thinnest parts.'] },
  { id: 'entry', title: 'Entry holes and threading', steps: ['Drill entry holes near a corner of each inside cut, in the waste.', 'Release the top of the blade, pass it up through the hole, and clamp and tension it again.', 'Drill every hole before cutting anything.'] },
  { id: 'feed', title: 'Feeding and turning', steps: ['Push gently forward and let the blade cut; never force it.', 'Turn the wood, not the blade. For a sharp corner, cut in, back out and come from the other side, or loop round in the waste.', 'Top-feeding: start at the end of a line; bottom-feeding saves threading long blades.'] },
  { id: 'stack', title: 'Stack cutting', steps: ['Stack thin blanks and hold them with tape around the edges, brads in the waste, or double-sided tape.', 'Size the blade by the whole stack.', 'Cut slowly; every piece comes out the same.'] },
  { id: 'bevel', title: 'Bevel and inlay cuts', steps: ['Tilt the table a few degrees; the piece cut out is then slightly bigger at one face.', 'Keep the piece on the same side of the blade the whole way round.', 'Test the angle on scraps of the same wood and blade first.'] },
  { id: 'compound', title: 'Compound cutting', steps: ['Put two views of the shape on two faces of a square block.', 'Cut the first view, tape the waste back on, turn 90°, cut the second.', 'Use a bigger blade (#7 to #9) and a slow feed through thick wood.'] },
  { id: 'sanding', title: 'Sanding small parts', steps: ['Sand the faces before cutting, while the board is big.', 'Use a sanding mop, needle files, or sandpaper folded on a stick for openings.', 'Never hold a tiny part to a power sander; use a jig or sand by hand.'] },
  { id: 'finish', title: 'Finishing fretwork', steps: ['Spray finish works best: brushing pools in the openings.', 'Dip small ornaments in oil, then wipe and let them drip.', 'Blow out dust from openings before the finish.'] }
]

export const SCROLL_SAFETY: string[] = [
  'Keep your fingers to the sides of the blade, never in front of it.',
  'Set the hold-down foot just above the wood so it can\'t lift and chatter.',
  'Wear eye protection and a dust mask; fine dust from hardwoods is harmful.',
  'Unplug the saw to change blades.',
  'Tie back long hair and loose sleeves.',
  'Kids: a grown-up checks the saw set-up and watches the first cuts. A scroll saw is the safest power saw, but still a power saw.'
]

export const PATTERN_SOURCES: { name: string; url: string; about: string }[] = [
  { name: "Steve Good's Scroll Saw Workshop", url: 'https://scrollsawworkshop.blogspot.com/', about: 'Thousands of free patterns, from ornaments to clocks.' },
  { name: 'Northern Nester: free scroll saw patterns', url: 'https://northernnester.com/free-scroll-saw-patterns', about: 'A list of free pattern sources.' }
]
