// The joinery school: one lesson card for every joint, all in the same shape so the school can grow one joint at a
// time. Strength is a plain 1 to 5 guide for furniture use, not a lab number.

export const FAMILIES = ['Butt and edge', 'Fastened', 'Lap', 'Housing', 'Mortise and tenon', 'Dovetail', 'Finger', 'Miter', 'Frame and panel', 'Edge and board', 'Japanese', 'Timber frame', 'Bent and curved'] as const
export type Family = typeof FAMILIES[number]

export type Glue = 'Long grain to long grain (glues very well)' | 'End grain (glue alone is weak)' | 'Mixed long and end grain' | 'Mechanical (pins, wedges or hardware)' | 'Not a glued joint'
export type Quiz = { q: string; choices: string[]; right: number; why: string }
export type JointCard = {
  id: string
  name: string
  family: Family
  /** Which teaching model shows it (models.ts). */
  model: string
  strength: 1 | 2 | 3 | 4 | 5
  glue: Glue
  use: string
  avoid: string
  tools: string[]
  steps: string[]
  mistakes: [string, string][]
  quiz: Quiz
  /** Start the joint designer from this preset. */
  designer?: 'lap' | 'tenon' | 'dovetail'
  /** How to use it in a design. */
  inDesign?: string
}

const LG: Glue = 'Long grain to long grain (glues very well)', EG: Glue = 'End grain (glue alone is weak)', MX: Glue = 'Mixed long and end grain', ME: Glue = 'Mechanical (pins, wedges or hardware)', NG: Glue = 'Not a glued joint'
const q = (question: string, choices: string[], right: number, why: string): Quiz => ({ q: question, choices, right, why })
const J = (id: string, name: string, family: Family, model: string, strength: JointCard['strength'], glue: Glue, use: string, avoid: string, tools: string[], steps: string[], mistakes: [string, string][], quiz: Quiz, extra: Partial<JointCard> = {}): JointCard =>
  ({ id, name, family, model, strength, glue, use, avoid, tools, steps, mistakes, quiz, ...extra })

const ROUTER = 'Router with a straight bit and a guide or jig'
const BUTT_DESIGN = 'In Design, two boards that touch are joined with a butt joint; pick Butt in the joint box.'

export const JOINTS: JointCard[] = [
  // ---- Butt and edge ----
  J('butt', 'Butt joint', 'Butt and edge', 'butt', 1, EG, 'Quick boxes, shop jigs, painted projects, and anything held with screws, nails or brackets.', 'On its own with glue only: end grain barely glues, so it pulls apart.', ['Saw', 'Square', 'Drill and screws or nails'], [
    'Cut both ends dead square; check with a square.', 'Mark where the boards meet and drill pilot holes through the outer board.', 'Glue (helps a little), clamp square, and drive screws or nails.'
  ], [['Ends not square, so the joint gaps.', 'Use a crosscut sled or a stop block and check each cut with a square.'], ['Split wood near the end.', 'Drill pilot holes and stay at least 3/4" from the end.']],
    q('Why is a glued butt joint weak?', ['The glue dries too fast', 'End grain soaks up glue and holds poorly', 'The boards are too thin'], 1, 'End grain is like a bundle of straws: glue wicks in and leaves little holding the faces together.'), { inDesign: BUTT_DESIGN }),
  J('edge-glue', 'Edge glue-up (panel)', 'Butt and edge', 'edge', 5, LG, 'Wide panels for tabletops, case sides and doors from narrower boards.', 'Boards with twisted or cupped edges; joint them straight first.', ['Jointer or hand plane', 'Bar or pipe clamps', 'Glue'], [
    'Joint each edge straight and square, then dry-fit: no light should show.', 'Lay out boards for looks and alternate growth rings if you like, then mark a big triangle across them.', 'Glue both edges thinly and clamp every 10 to 12", alternating above and below.', 'Scrape the squeeze-out once it turns rubbery.'
  ], [['Gaps at the ends.', 'Plane a hair hollow in the middle (a spring joint) so the ends close first.'], ['Panel bows under clamps.', 'Alternate clamps top and bottom and don\'t over-tighten.']],
    q('How strong is a good long-grain glue joint?', ['Weaker than the wood', 'Stronger than the wood around it', 'Only as strong as the clamps'], 1, 'Long grain to long grain with modern glue is usually stronger than the wood itself.')),
  J('rub-joint', 'Rub joint', 'Butt and edge', 'edge', 4, LG, 'Short, thin edge joints glued without clamps, using hot hide glue or fresh PVA.', 'Long or thick boards; they need clamps.', ['Hand plane', 'Hide glue or PVA'], [
    'Plane both edges until they meet perfectly.', 'Glue both edges and rub the top board back and forth to squeeze glue out until it grabs.', 'Lean it upright to set without clamps.'
  ], [['It slides apart.', 'Use thinner glue and rub longer until you feel suction.']], q('What holds a rub joint while the glue sets?', ['Clamps', 'Suction and tacky glue', 'Nails'], 1, 'Rubbing pushes out air and extra glue, so the boards stick by suction.')),
  J('spring-joint', 'Spring joint', 'Butt and edge', 'edge', 5, LG, 'Long edge glue-ups, so the ends never open up as the wood dries.', 'Short boards, where a straight edge is easier.', ['Hand plane or jointer'], [
    'Plane each edge very slightly hollow: about the thickness of a sheet of paper in the middle of a 4\' board.', 'Check that the ends touch with a small gap in the middle.', 'One clamp in the middle closes it; add the rest and glue as usual.'
  ], [['Too much spring, so the panel is stressed.', 'Keep the gap to a paper thickness; one clamp should close it easily.']], q('Where does a spring joint touch before clamping?', ['In the middle', 'At the ends', 'Nowhere'], 1, 'The ends dry first and shrink first, so starting them tight keeps them closed.')),
  // ---- Fastened ----
  J('pocket-screw', 'Pocket screw joint', 'Fastened', 'pocket', 3, ME, 'Face frames, cabinets, quick furniture and anything with hidden backs.', 'Show faces where the pockets would be seen, and outdoor work without coated screws.', ['Pocket-hole jig and stepped bit', 'Square-drive driver', 'Face clamp'], [
    'Set the jig and the bit\'s stop collar for the board thickness.', 'Drill the pockets in the board\'s back face, about 1" from each edge.', 'Clamp the parts flush with a face clamp and drive the screws.'
  ], [['Boards shift as the screw goes in.', 'Clamp right at the joint, flush, before driving.'], ['Screw tip pokes through.', 'Match the screw length to the board (the calculator hub has a chart).']],
    q('Which screw for 3/4" hardwood?', ['1-1/4" coarse thread', '1-1/4" fine thread', '2-1/2" coarse thread'], 1, 'Fine threads for hardwood, coarse for softwood and plywood; 1-1/4" suits 3/4" stock.'), { inDesign: 'In Design, pick Pocket screw in the joint box between two boards.' }),
  J('dowel', 'Dowel joint', 'Fastened', 'dowel', 3, MX, 'Panel alignment, chair rails, and frames where a tenon is too much work.', 'Joints that twist or rack hard, like chair seats, unless the dowels are large and many.', ['Doweling jig', 'Drill with brad-point bits', 'Fluted dowels'], [
    'Mark matching lines across both parts.', 'Drill with a jig, about half the board thickness for the dowel, a little deeper than half the dowel length.', 'Glue the holes, tap in the dowels, and clamp.'
  ], [['Holes don\'t line up.', 'Reference the jig from the same face on both parts.'], ['Joint won\'t close.', 'Drill 1/16" deeper than needed so glue has room.']], q('About how thick should a dowel be?', ['A quarter of the board', 'Half the board', 'As thick as the board'], 1, 'Half the thickness leaves enough wood on each side.')),
  J('biscuit', 'Biscuit joint', 'Fastened', 'biscuit', 2, LG, 'Lining up panels and case parts so faces come out flush.', 'Joints that carry load; the biscuit mostly aligns.', ['Plate joiner', 'Biscuits #0, #10, #20'], [
    'Mark across the joint every 6 to 8".', 'Cut slots in both parts with the joiner referenced from the same face.', 'Glue the slots and biscuits, assemble quickly (they swell), and clamp.'
  ], [['Biscuit shows through after sanding.', 'Don\'t plane or sand the area for a day; the swelling goes down.']], q('What is a biscuit\'s main job?', ['Holding heavy loads', 'Lining parts up', 'Replacing glue'], 1, 'Biscuits line faces up; the glue on the long grain does the holding.')),
  J('loose-tenon', 'Loose tenon (Domino style)', 'Fastened', 'mt', 4, LG, 'Chairs, tables and frames with the strength of a tenon and the speed of a dowel.', 'Rarely a bad choice; needs the mortiser or a router jig.', ['Domino-style joiner, or a router mortising jig', 'Tenon stock'], [
    'Mark centers across both parts.', 'Cut a mortise in each part to the same depth.', 'Glue the tenon into both mortises and clamp.'
  ], [['Parts don\'t line up.', 'Use the tight setting on one side and the wide setting on the other.']], q('Why is a loose tenon strong?', ['It is made of plastic', 'Long-grain cheeks glue to long-grain walls', 'It is nailed'], 1, 'Like a regular tenon, its wide cheeks glue long grain to long grain.')),
  J('knock-down', 'Knock-down hardware', 'Fastened', 'butt', 3, ME, 'Beds, big tables and flat-pack furniture that comes apart to move.', 'Fine furniture where hardware would show.', ['Drill', 'Bed bolts, cross dowels or cam locks'], [
    'Mark the bolt line on both parts.', 'Drill the bolt hole through one part and into the end of the other.', 'Drill the cross hole for the barrel nut so it meets the bolt, then assemble dry.'
  ], [['Bolt misses the barrel nut.', 'Use a drilling guide and drill the long hole first.']], q('What makes knock-down joints handy?', ['They are glued', 'They come apart', 'They need no tools'], 1, 'They hold firmly but can be taken apart to move.')),
  // ---- Lap ----
  J('half-lap', 'Half lap', 'Lap', 'endlap', 4, LG, 'Frames, face frames and splicing two boards end to end.', 'Outdoor joints that trap water unless sealed.', ['Table saw with dado stack, router, or handsaw and chisel'], [
    'Mark the width of the other part and half the thickness on both.', 'Cut the shoulder, then remove the waste to the line.', 'Test-fit: faces should come out flush; glue and clamp.'
  ], [['Faces not flush.', 'Cut each part a little shallow and creep up to half.']], q('How deep is each cut in a half lap?', ['A quarter of the thickness', 'Half the thickness', 'The full thickness'], 1, 'Two halves make the full thickness, so the faces come out flush.'), { designer: 'lap' }),
  J('cross-lap', 'Cross lap', 'Lap', 'crosslap', 4, LG, 'Crossing parts in a grid, stretchers, and egg-crate dividers.', 'Very thin parts where removing half leaves too little.', ['Dado stack or router', 'Chisel'], [
    'Mark both edges of the crossing part on each piece.', 'Cut to half depth between the lines with several passes.', 'Pare the bottom flat and fit snug.'
  ], [['Joint too loose.', 'Cut inside the lines and creep up until it slides in with hand pressure.']], q('Where are the cuts in a cross lap?', ['At the ends', 'In the middle of both parts', 'On one part only'], 1, 'Both parts are notched where they cross.'), { designer: 'lap' }),
  J('end-lap', 'End lap (corner lap)', 'Lap', 'endlap', 4, LG, 'Corners of simple frames, workbench parts and doors.', 'Frames that need to resist pulling apart; add a pin or screw.', ['Table saw or handsaw', 'Chisel'], [
    'Mark the width and half-thickness at the end of both parts.', 'Saw the shoulder and the cheek, removing the waste.', 'Glue and clamp square.'
  ], [['Shoulder gaps.', 'Saw just to the waste side of the line and pare to it.']], q('An end lap is cut where?', ['At the ends of both parts', 'In the middle', 'On the edge'], 0, 'Both parts are lapped at their ends to make a corner.'), { designer: 'lap' }),
  J('dovetail-lap', 'Dovetail lap', 'Lap', 'endlap', 5, MX, 'Rails into the top of a leg or post that must not pull out sideways.', 'Places where the flared shape can\'t be reached for cutting.', ['Handsaw', 'Chisel', 'Bevel gauge'], [
    'Cut a half lap whose end flares like a dovetail (about 1:6).', 'Trace it onto the other part and cut the socket to match.', 'Tap it down into the socket and glue.'
  ], [['Socket too wide.', 'Saw inside the traced line and pare to fit.']], q('What does the flare stop?', ['Lifting up', 'Pulling out sideways', 'Twisting'], 1, 'The flared end can only go in from above, so it can\'t pull out along its length.'), { designer: 'dovetail' }),
  J('bridle', 'Bridle joint (open and corner)', 'Lap', 'bridle', 4, LG, 'Frame corners, table legs into aprons, and outdoor frames.', 'Places where the open slot would show and look wrong.', ['Table saw with a tenoning jig, or band saw', 'Chisel'], [
    'Split the thickness in thirds; the middle third becomes the tenon on one part.', 'Cut the open slot in the other part to the width of the tenon part.', 'Fit, glue and clamp across the cheeks; add a peg for outdoor frames.'
  ], [['Slot cheeks break off.', 'Keep each cheek at least a third of the thickness.']], q('A bridle joint is like a mortise and tenon where the mortise is…', ['Open at the end', 'Round', 'Glued only'], 0, 'The mortise is an open slot at the end, easy to cut on a saw.'), { designer: 'tenon' }),
  // ---- Housing ----
  J('dado', 'Dado', 'Housing', 'dado', 4, MX, 'Shelves in bookcases and cabinets, and drawer dividers.', 'Plywood edges that will show the dado at the front; stop it instead.', ['Dado stack', ROUTER], [
    'Measure the real thickness of the shelf (plywood is often under 3/4").', 'Cut the dado about a third of the side\'s thickness deep.', 'Test-fit; it should slide in with hand pressure. Glue and clamp.'
  ], [['Too loose with undersized plywood.', 'Use an undersized plywood bit or two passes.']], q('How deep is a dado usually?', ['A third of the side\'s thickness', 'Half', 'All the way through'], 0, 'About a third leaves the side strong while holding the shelf.'), { inDesign: 'In Design, pick Dado in the joint box between a side and a shelf.' }),
  J('rabbet', 'Rabbet', 'Housing', 'rabbet', 3, MX, 'Cabinet backs, box corners, and the top and bottom of cases.', 'Corners that need to resist pulling apart without fasteners.', ['Table saw', 'Router with a rabbeting bit'], [
    'Cut the rabbet half to two-thirds of the board\'s thickness.', 'Make it as wide as the part that fits into it.', 'Glue, then pin or screw.'
  ], [['Tear-out on the edge.', 'Use a sacrificial fence or climb-cut lightly with the router.']], q('A rabbet is…', ['A groove in the middle', 'A step cut on an edge or end', 'A hole'], 1, 'A rabbet is open on one side: a step along an edge or end.'), { inDesign: 'In Design, pick Rabbet in the joint box.' }),
  J('groove', 'Groove', 'Housing', 'tg', 3, LG, 'Drawer bottoms, panels in frames, and back panels.', 'Gluing a solid-wood panel in it: let it float.', ['Table saw', 'Router', 'Plough plane'], [
    'Cut the groove along the grain about 1/4" from the bottom edge.', 'Make it 1/4" to 3/8" deep.', 'Slide the panel in; glue plywood, but let solid wood float.'
  ], [['Panel rattles.', 'Add space balls or a dab of silicone in the groove.']], q('A groove runs…', ['With the grain', 'Across the grain', 'Through the end'], 0, 'Along the grain is a groove; across the grain is a dado.')),
  J('stopped-dado', 'Stopped dado', 'Housing', 'dado', 4, MX, 'Shelves where the front of the dado should not show.', 'Quick shop furniture where a through dado is fine.', [ROUTER, 'Chisel'], [
    'Mark where the dado stops, about 3/4" from the front.', 'Rout from the back and stop at the mark; square the end with a chisel.', 'Notch the front corner of the shelf to fit.'
  ], [['Shelf notch too big.', 'Mark from the actual dado, not the drawing.']], q('Why stop a dado?', ['It is stronger', 'So it doesn\'t show at the front', 'It is faster'], 1, 'A stopped dado hides the joint at the front.')),
  J('sliding-dovetail', 'Sliding dovetail', 'Housing', 'dado', 5, MX, 'Shelves that hold the sides together, table tops onto bases, and drawer rails.', 'Long joints in wood that moves a lot; glue only the front few inches.', ['Router with a dovetail bit', 'Router table for the tail'], [
    'Rout the socket with the dovetail bit in one pass after hogging out with a straight bit.', 'Rout the tail on both faces in a router table, creeping up to a snug fit.', 'Slide it in; glue just the front 2".'
  ], [['Tail sticks halfway.', 'Make the tail taper slightly (tapered sliding dovetail) or wax it.']], q('A sliding dovetail stops the shelf from…', ['Sliding in', 'Pulling straight out of the side', 'Sagging'], 1, 'The flared shape locks the side and shelf together.'), { designer: 'dovetail' }),
  // ---- Mortise and tenon ----
  J('mt-blind', 'Blind mortise and tenon', 'Mortise and tenon', 'mt', 5, LG, 'Tables, chairs, doors: the main joint of furniture.', 'Thin parts under 5/8"; use dowels or loose tenons.', ['Mortiser or drill and chisel', 'Table saw or tenon saw'], [
    'Tenon about a third of the stock thick, two-thirds into the leg, with 1/4" shoulders.', 'Cut the mortise first, then cut the tenon to fit it.', 'Fit should go together with hand pressure; glue cheeks and walls.'
  ], [['Tenon too thin after fitting.', 'Cut the tenon fat and pare it with a shoulder plane.'], ['Mortise walls not straight.', 'Drill out most of the waste, then pare with a chisel the width of the mortise.']],
    q('About how thick is a tenon?', ['A third of the stock', 'Half', 'All of it'], 0, 'Rule of thirds: a third for the tenon, a third for each side of the mortise.'), { designer: 'tenon' }),
  J('mt-through', 'Through mortise and tenon', 'Mortise and tenon', 'throughmt', 5, LG, 'Workbenches, Arts and Crafts furniture, and joints you want to show.', 'Where the end grain showing looks wrong.', ['Mortiser or chisel', 'Saw'], [
    'Lay out the mortise on both faces of the leg.', 'Chop or drill halfway from each side so both faces stay clean.', 'Make the tenon a little long and plane it flush after gluing.'
  ], [['Blow-out where the mortise exits.', 'Work from both sides toward the middle.']], q('Why cut a through mortise from both sides?', ['It\'s faster', 'To avoid blow-out on the far face', 'It\'s stronger'], 1, 'Chopping through from one side tears the far face.'), { designer: 'tenon' }),
  J('mt-wedged', 'Wedged through tenon', 'Mortise and tenon', 'throughmt', 5, ME, 'Joints that must never pull out, even if the glue fails: workbenches, chairs, timber work.', 'Blind mortises (use a fox wedge, which is tricky).', ['Saw', 'Chisel', 'Wedges of hardwood'], [
    'Flare the ends of the mortise about 1/16" on the outside face.', 'Saw kerfs in the tenon across the grain of the leg.', 'Glue, assemble, and drive glued wedges into the kerfs, then trim flush.'
  ], [['Leg splits.', 'Wedge across the leg\'s grain, never along it.']], q('Wedges should spread the tenon…', ['Along the leg\'s grain', 'Across the leg\'s grain', 'Any way'], 1, 'Spreading along the grain would split the leg.')),
  J('mt-haunched', 'Haunched mortise and tenon', 'Mortise and tenon', 'mt', 5, LG, 'Frame-and-panel doors, where the tenon fills the panel groove at the corner.', 'Frames without a groove.', ['Table saw', 'Mortiser or chisel'], [
    'Cut the groove for the panel first.', 'Lay out the tenon with a short haunch that fills the groove.', 'Cut the mortise and a shallow haunch slot, then fit.'
  ], [['Gap at the end of the stile.', 'Make the haunch exactly the groove depth.']], q('What does the haunch fill?', ['The panel groove near the corner', 'The glue', 'The mortise'], 0, 'It fills the groove so no gap shows at the top of the door.'), { designer: 'tenon' }),
  J('mt-pinned', 'Pinned (drawbored) mortise and tenon', 'Mortise and tenon', 'mt', 5, ME, 'Doors, timber frames and chairs where the joint is pulled tight by a peg, with or without glue.', 'Very thin tenons, which the peg can split.', ['Drill', 'Chisel', 'Hardwood pegs'], [
    'Drill through the mortise walls.', 'Assemble, mark the hole on the tenon, take it apart, and drill the tenon hole about 1/16" closer to the shoulder.', 'Drive a tapered peg: it pulls the shoulders tight.'
  ], [['Peg snaps.', 'Use straight-grained riven pegs and taper the tip.']], q('Why offset the tenon hole?', ['So the peg pulls the joint tight', 'To save wood', 'So it looks nice'], 0, 'The offset makes the peg bend and draw the tenon in.'), { designer: 'tenon' }),
  J('mt-tusk', 'Tusk tenon', 'Mortise and tenon', 'throughmt', 4, ME, 'Knock-down trestle tables and benches.', 'Pieces that need to look small and quiet.', ['Saw', 'Chisel', 'Wedge (the tusk)'], [
    'Make a long through tenon that sticks out past the leg.', 'Cut a tapered hole through the tenon, just inside the leg\'s face.', 'Drive a tapered key through: it pulls the joint tight; knock it out to take the table apart.'
  ], [['Key bottoms out.', 'Set the key hole 1/16" inside the leg so it pulls before it bottoms.']], q('A tusk tenon is held by…', ['Glue', 'A removable wedge', 'Screws'], 1, 'The wedge pulls it tight and comes out for moving.')),
  J('mt-twin', 'Twin tenon', 'Mortise and tenon', 'mt', 5, LG, 'Wide rails and thick drawer rails where one wide tenon would move too much.', 'Narrow rails.', ['Mortiser', 'Saw'], [
    'Split the tenon into two, side by side or one above the other.', 'Cut two mortises to match.', 'Glue as usual.'
  ], [['Mortises don\'t line up.', 'Set the mortiser fence once and cut both from the same face.']], q('Why use two tenons instead of one wide one?', ['Less wood movement fighting the glue', 'It\'s faster', 'It needs no glue'], 0, 'Two narrower tenons move less across their width than one wide one.'), { designer: 'tenon' }),
  J('mt-loose', 'Slip tenon (loose tenon by hand)', 'Mortise and tenon', 'mt', 4, LG, 'Making a mortise and tenon with only a router: mortise both parts.', 'When you already have a mortiser and tenon saw set up.', [ROUTER, 'Planer for tenon stock'], [
    'Rout matching mortises in both parts.', 'Plane tenon stock to fit and round its edges to match.', 'Glue into both parts.'
  ], [['Tenon stock too tight.', 'Plane until it pushes in with firm hand pressure.']], q('In a slip tenon, the tenon is…', ['Part of the rail', 'A separate piece', 'A dowel'], 1, 'Both parts get mortises and a separate tenon joins them.')),
  // ---- Dovetail ----
  J('dt-through', 'Through dovetail', 'Dovetail', 'dovetail', 5, MX, 'Drawer backs, boxes and chests: the strongest corner against pulling.', 'Fronts where you don\'t want end grain showing (use half-blind).', ['Dovetail saw', 'Chisels', 'Marking gauge', 'or a router dovetail jig'], [
    'Gauge the baseline on both boards at the other board\'s thickness.', 'Lay out tails at 1:6 (soft) or 1:8 (hard) and saw them.', 'Trace the tails onto the pin board, saw on the waste side, and chop out the waste.', 'Test, pare and glue.'
  ], [['Gaps between pins and tails.', 'Saw exactly on the waste side of the line and leave the line.'], ['Baseline gaps.', 'Chop just behind the gauge line first so the chisel can\'t drift back.']],
    q('Which way does a drawer front pull on its dovetails?', ['The way the tails lock', 'Sideways', 'It doesn\'t'], 0, 'Tails go on the sides so the front can\'t pull off when the drawer opens.'), { designer: 'dovetail' }),
  J('dt-half-blind', 'Half-blind dovetail', 'Dovetail', 'dovetail', 5, MX, 'Drawer fronts, where the joint must not show from the front.', 'Plywood (it chips).', ['Dovetail saw and chisels', 'or a half-blind router jig'], [
    'Gauge the pin board leaving a lip about a quarter of its thickness.', 'Cut tails as for a through dovetail.', 'Saw the pins at an angle and chop the sockets from the end and the face.'
  ], [['Saw cuts show on the front.', 'Stop the saw at the lip line and finish with a chisel.']], q('From the front, a half-blind dovetail shows…', ['Tails', 'Nothing', 'Pins and tails'], 1, 'The lip hides the joint on the drawer front.'), { designer: 'dovetail' }),
  J('dt-sliding', 'Sliding dovetail (as a dovetail)', 'Dovetail', 'dado', 5, MX, 'Shelves locked into sides and legs into pedestal tables.', 'Wide panels glued full length.', ['Router with a dovetail bit'], [
    'Rout the socket, then the tail to fit.', 'Slide it home; glue only the front.'
  ], [['Binding partway.', 'Taper it slightly so it only gets tight at the end.']], q('A sliding dovetail goes together by…', ['Dropping in', 'Sliding along its length', 'Twisting'], 1, 'It slides in along the socket.'), { designer: 'dovetail' }),
  J('dt-secret-miter', 'Secret mitered dovetail', 'Dovetail', 'miter', 5, MX, 'Show pieces where the corner looks like a miter but is locked like a dovetail.', 'Your first dovetails; it takes practice.', ['Dovetail saw', 'Chisels', 'Shoulder plane'], [
    'Leave a mitered lip on both boards\' outer edges and ends.', 'Cut tails and pins inside the lips.', 'Cut the miters on the lips last and fit.'
  ], [['Miter lip breaks.', 'Keep the lips at least 1/8" and cut the miters last.']], q('What do you see of a secret mitered dovetail?', ['The tails', 'Only a miter line', 'Pins'], 1, 'It looks like a plain miter from outside.')),
  J('dt-houndstooth', 'Houndstooth dovetail', 'Dovetail', 'dovetail', 5, MX, 'Decorative boxes and drawers, with two-tone stacked tails.', 'Quick work.', ['Dovetail saw', 'Chisels'], [
    'Lay out tails in pairs, one inside the other.', 'Cut the outer tails, then the inner ones.', 'Trace and cut the pins carefully; many small sockets.'
  ], [['Inner tails split.', 'Keep at least 1/8" of wood between them.']], q('A houndstooth dovetail is mainly…', ['Stronger', 'Decorative', 'Faster'], 1, 'It\'s about the look of the stacked tails.')),
  J('dt-single', 'Single-pin dovetail', 'Dovetail', 'dovetail', 4, MX, 'Narrow parts like drawer rails into the top of a case.', 'Wide boards, which need more tails.', ['Dovetail saw', 'Chisel'], [
    'Cut one tail on the rail end.', 'Trace it into the top of the side and chop the socket.', 'Fit and glue.'
  ], [['Socket too deep.', 'Mark the depth with a gauge and chop to it.']], q('A single-pin dovetail suits…', ['Wide panels', 'Narrow rails', 'Plywood'], 1, 'A narrow rail only has room for one tail.')),
  // ---- Finger ----
  J('box-joint', 'Box joint', 'Finger', 'box', 4, LG, 'Boxes, drawers and toy chests: lots of glue surface and easy on a jig.', 'Places where the corner must resist pulling one way only; dovetails do that better.', ['Table saw or router table with a box-joint jig'], [
    'Pick a finger width; the hub works out an odd count for the board width.', 'Set the jig\'s key one finger from the blade and cut the first board.', 'Cut the second board starting with a slot.'
  ], [['Fingers too tight.', 'Move the key a hair further from the blade.'], ['Error adds up across the board.', 'Test on scrap until the spacing is exact.']], q('Why is a box joint strong?', ['Nails', 'Lots of long-grain glue surface', 'It is through'], 1, 'Every finger has two long-grain cheeks to glue.')),
  J('comb-joint', 'Comb joint', 'Finger', 'box', 4, LG, 'Corner joints for frames and boxes with many thin fingers; also finger-jointing short boards end to end.', 'End-to-end joints that carry big loads (structural finger joints need factory pressure).', ['Router table finger-joint bit', 'Table saw jig'], [
    'Set the bit or jig for even fingers.', 'Cut matching parts.', 'Glue and clamp end to end.'
  ], [['Glue starved.', 'Glue both parts and clamp firmly.']], q('A comb joint end to end is used to…', ['Make long boards from short ones', 'Bend wood', 'Join plywood'], 0, 'Finger-jointing lets short boards make a long one.')),
  // ---- Miter ----
  J('miter-plain', 'Plain miter', 'Miter', 'miter', 2, EG, 'Picture frames, trim and boxes where no end grain should show.', 'Anything that carries load without a spline or key.', ['Miter saw or sled', 'Band clamp'], [
    'Cut both parts at 45° (for a square corner).', 'Size the end grain with thinned glue, then glue again.', 'Clamp with a band clamp or tape.'
  ], [['Gap at the inside or outside.', 'Check the saw is exactly 45° with test cuts; a 1/2° error doubles at the joint.']], q('A frame miter for 4 sides is cut at…', ['30°', '45°', '60°'], 1, '360° ÷ 4 corners ÷ 2 parts a corner = 45°.'), { inDesign: 'In Design, pick Miter in the joint box.' }),
  J('miter-splined', 'Splined miter', 'Miter', 'miter', 4, LG, 'Boxes and frames that need strength with a clean miter look.', 'Very thin stock.', ['Table saw with a spline jig'], [
    'Glue the miter.', 'Cut a kerf across the corner with a jig.', 'Glue in a spline with its grain across the joint, then trim flush.'
  ], [['Spline snaps.', 'Run the spline grain across the joint, never along it.']], q('Which way does spline grain run?', ['Along the joint', 'Across the joint', 'Either'], 1, 'Grain across the joint makes the spline strong.')),
  J('miter-keyed', 'Keyed miter', 'Miter', 'miter', 4, LG, 'Picture frames and boxes with contrasting keys for looks and strength.', 'Very small frames.', ['Table saw jig', 'Flush-cut saw'], [
    'Glue the miter.', 'Cut slots across the outside corner.', 'Glue in contrasting keys and trim flush.'
  ], [['Tear-out at the slot.', 'Back the cut with scrap in the jig.']], q('Keys in a keyed miter add…', ['Long-grain glue surface', 'Color only', 'Nothing'], 0, 'Keys add long-grain glue across the end grain.')),
  J('miter-biscuit', 'Biscuited miter', 'Miter', 'miter', 3, MX, 'Wide miters in casework.', 'Narrow frames where the biscuit would show.', ['Plate joiner'], [
    'Cut the miters.', 'Cut biscuit slots square to the miter face.', 'Glue and clamp.'
  ], [['Biscuit pokes through.', 'Use #0 biscuits in narrow parts and set the joiner depth.']], q('The biscuit in a miter mainly…', ['Aligns and adds a little glue surface', 'Replaces glue', 'Hides the joint'], 0, 'It keeps faces flush and adds some long-grain glue.')),
  J('lock-miter', 'Lock miter', 'Miter', 'miter', 4, MX, 'Plywood and solid boxes, legs made of four mitered boards.', 'Very thin stock; set-up is fussy.', ['Router table with a lock-miter bit'], [
    'Set bit height to the middle of the stock and test on scrap.', 'Run one part flat on the table and the other upright against the fence.', 'Glue; the shape locks the parts in line.'
  ], [['Corner steps.', 'Adjust height in tiny steps until test pieces are flush.']], q('Why use a lock miter?', ['It aligns itself and adds glue surface', 'It is faster to set up', 'It needs no glue'], 0, 'The interlocking shape lines the parts up.')),
  J('miter-compound', 'Compound miter', 'Miter', 'miter', 2, EG, 'Splayed boxes, crown moulding and planters with sloping sides.', 'Guessing the angles: use the calculator.', ['Miter saw or table saw with blade tilt'], [
    'Work out the miter and bevel angles with the compound miter calculator.', 'Cut test pieces and adjust.', 'Glue and band-clamp.'
  ], [['Gaps because of wrong angles.', 'Use the Compound miter & crown calculator in Shop Tools.']], q('A compound miter has…', ['One angle', 'A miter and a bevel', 'No angle'], 1, 'Both the miter angle and blade tilt are set.')),
  // ---- Frame and panel ----
  J('cope-stick', 'Cope and stick', 'Frame and panel', 'mt', 3, MX, 'Cabinet doors made quickly on a router table.', 'Big or heavy doors; add loose tenons.', ['Router table with matched rail-and-stile bits'], [
    'Run the profile (sticking) on the inside edges of all rails and stiles.', 'Cut the coped ends of the rails with the matching bit and a sled.', 'Glue the rails to the stiles; let the panel float.'
  ], [['Tear-out on the cope.', 'Back the cut with a profiled backer board.']], q('Cope-and-stick doors are held by…', ['A short stub tenon and glue', 'Screws', 'Dovetails'], 0, 'The short tongue and profile give some glue surface; big doors need more.')),
  J('breadboard', 'Breadboard end', 'Frame and panel', 'tg', 4, MX, 'Table ends that keep a wide top flat while letting it move.', 'Gluing all the way across: the top will crack.', ['Router or table saw', 'Drill', 'Pegs'], [
    'Cut a tongue on the end of the top and a groove in the breadboard.', 'Glue only the middle few inches; pin the outer pegs in slotted holes in the tongue.', 'Let the ends hang 1/16" long so the top can shrink.'
  ], [['Top cracks in winter.', 'Elongate the outer peg holes in the tongue so it can move.']], q('Where do you glue a breadboard end?', ['All the way', 'Only the middle', 'Nowhere'], 1, 'Gluing just the middle lets the top move from the center out.')),
  J('floating-panel', 'Floating panel', 'Frame and panel', 'tg', 4, NG, 'Doors, chests and wainscot: wide solid panels that can move.', 'Gluing solid panels into the frame.', ['Table saw or router for the grooves and raised panel'], [
    'Size the panel to leave room to swell (the hub works out the gap).', 'Finish the panel before assembly so no bare edge shows when it shrinks.', 'Center it with space balls and don\'t glue it.'
  ], [['Bare strip shows in winter.', 'Pre-finish the panel.']], q('Why let the panel float?', ['So it can swell and shrink', 'It\'s faster', 'Glue doesn\'t stick'], 0, 'A wide panel moves with the seasons; a frame around it barely does.')),
  // ---- Edge and board ----
  J('tongue-groove', 'Tongue and groove', 'Edge and board', 'tg', 4, LG, 'Floors, paneling, backs of cabinets and wide glue-ups.', 'Very thin boards.', ['Router table with a matched set', 'Table saw'], [
    'Cut the groove centered on one edge.', 'Cut the tongue on the next board to fit snugly.', 'Glue for panels, or leave dry for backs and floors so they move.'
  ], [['Tongue snaps.', 'Make the tongue a third of the board thickness.']], q('For a cabinet back, tongue and groove boards are…', ['Glued', 'Left dry to move', 'Screwed together'], 1, 'Left dry, each board can move without cracking.')),
  J('shiplap', 'Shiplap', 'Edge and board', 'shiplap', 2, NG, 'Cabinet backs, siding and wall paneling.', 'Glued panels.', ['Table saw or router rabbeting bit'], [
    'Cut a rabbet half the thickness on opposite faces of each edge.', 'Overlap the rabbets and nail each board on its own.', 'Leave a small gap so boards can move.'
  ], [['Gaps show in winter.', 'Pre-finish the edges.']], q('Shiplap boards are held by…', ['Glue', 'Nails or screws, each board on its own', 'Nothing'], 1, 'Each board is fixed on its own so it can move.')),
  J('spline', 'Spline joint', 'Edge and board', 'tg', 4, LG, 'Edge-joining plywood and lining up wide panels.', 'Thin stock.', ['Table saw or slot cutter'], [
    'Cut matching grooves in both edges.', 'Make a spline of plywood or cross-grain solid wood to fit.', 'Glue and clamp.'
  ], [['Spline too thick.', 'Cut it to slide in with hand pressure.']], q('A spline joins boards by…', ['A separate strip in two grooves', 'Nails', 'Tape'], 0, 'Both edges get grooves and a strip joins them.')),
  J('scarf', 'Scarf joint', 'Edge and board', 'scarf', 4, LG, 'Making long boards from short ones: trim, boat parts, timbers.', 'Short slopes: keep the slope at least 1:8.', ['Hand plane', 'Band saw', 'Jig'], [
    'Cut matching long slopes on both ends (1:8 to 1:12).', 'Plane the slopes flat and true together.', 'Glue and clamp with cauls so it doesn\'t slide.'
  ], [['Slides when clamped.', 'Drive two brads or use stops before clamping.']], q('Why make the slope long?', ['More long-grain glue surface', 'It looks better', 'It\'s easier'], 0, 'A long slope turns end grain into nearly long grain.')),
  // ---- Japanese ----
  J('kanawa-tsugi', 'Kanawa tsugi', 'Japanese', 'scarf', 5, ME, 'Splicing beams end to end in timber framing, locked by a key.', 'Small parts; it\'s a beam joint.', ['Japanese saws', 'Chisels', 'Square'], [
    'Lay out the stepped faces on both beams from the same reference.', 'Saw and chop the steps.', 'Slide together and drive the key through the middle.'
  ], [['Key loose.', 'Taper the key and the slot to match.']], q('What holds a kanawa tsugi tight?', ['Glue', 'A driven key', 'Bolts'], 1, 'The key wedges the two halves together.'), { inDesign: 'The joint designer has Japanese joints built from straight cuts.' }),
  J('okkake-daisen', 'Okkake daisen tsugi', 'Japanese', 'scarf', 5, ME, 'Long beam splices with sloping, stepped faces and two pins.', 'Small work.', ['Japanese saws', 'Chisels'], [
    'Lay out the long slope with a step at each end.', 'Cut both halves to match.', 'Slide together sideways and drive the two pins.'
  ], [['Halves don\'t meet.', 'Mark both from the same template.']], q('An okkake daisen tsugi goes together by…', ['Sliding sideways, then pinned', 'Gluing', 'Nailing'], 0, 'The halves slide together and pins lock them.')),
  J('sampo-zashi', 'Sampo-zashi', 'Japanese', 'mt', 5, ME, 'Three beams meeting at one post, each locked to the others.', 'Beginners; it needs three parts cut perfectly.', ['Japanese saws', 'Chisels'], [
    'Lay out the post and all three tenons together.', 'Cut each tenon so it locks the last one in.', 'Assemble in order.'
  ], [['Last piece won\'t go.', 'Dry-assemble in order and check after each part.']], q('How many beams meet in a sampo-zashi?', ['Two', 'Three', 'Four'], 1, 'Three beams meet at a post.')),
  J('kawai-tsugi', 'Kawai tsugi', 'Japanese', 'scarf', 4, ME, 'Splicing beams end to end with interlocking tongues.', 'Small parts.', ['Japanese saws', 'Chisels'], [
    'Lay out matching tongues on both beam ends.', 'Cut and fit.', 'Pin or wedge if needed.'
  ], [['Tongues split.', 'Keep tongues thick and the grain straight.']], q('Kawai tsugi joins beams…', ['End to end', 'At right angles', 'Face to face'], 0, 'It\'s a splice.')),
  // ---- Timber frame ----
  J('timber-scarf', 'Stop-splayed scarf (timber frame)', 'Timber frame', 'scarf', 5, ME, 'Long plates and sills made from two timbers.', 'Short spans.', ['Big saws', 'Chisels', 'Pegs'], [
    'Lay out the long splay with stops at each end.', 'Cut, fit, and drive wedges in the middle.', 'Peg through.'
  ], [['Joint loose after drying.', 'Let green timber season or re-wedge.']], q('Timber scarfs are held by…', ['Glue', 'Wedges and pegs', 'Screws'], 1, 'Timber framing relies on wood pegs and wedges.')),
  J('tying-joint', 'Tying joint', 'Timber frame', 'throughmt', 5, ME, 'Where post, plate and tie beam meet at the top of a wall.', 'Small furniture.', ['Big chisels', 'Saws', 'Pegs'], [
    'Lay out the post\'s tenons for both the plate and the tie.', 'Cut the dovetail on the tie that drops over the plate.', 'Assemble and peg.'
  ], [['Parts misaligned.', 'Use a story pole for all layout.']], q('A tying joint keeps the walls from…', ['Spreading apart', 'Lifting', 'Rotting'], 0, 'The tie beam holds the walls together.')),
  J('pegged-mortise', 'Pegged mortise and tenon (timber)', 'Timber frame', 'mt', 5, ME, 'Posts and beams in barns and houses.', 'Small furniture (use the furniture version).', ['Boring machine or auger', 'Chisels', 'Pegs'], [
    'Bore and chop the mortise.', 'Cut the tenon with a long relish beyond the peg.', 'Drawbore and drive the peg.'
  ], [['Peg tears out the tenon end.', 'Leave at least 2 to 3 peg diameters of wood past the peg.']], q('Timber tenons are usually…', ['Glued', 'Drawbored and pegged', 'Screwed'], 1, 'Pegs pull them tight with no glue.')),
  J('timber-dovetail-lap', 'Dovetail lap (timber)', 'Timber frame', 'endlap', 5, ME, 'Tie beams over plates, joists into beams.', 'Thin stock.', ['Saws', 'Chisels'], [
    'Cut the flared lap on the tie.', 'Trace and cut the housing.', 'Drop in and peg.'
  ], [['Shrinkage loosens it.', 'Use a wedge or re-tighten after drying.']], q('A dovetail lap in a timber frame stops the tie from…', ['Pulling out', 'Lifting', 'Bending'], 0, 'The flare locks it against pulling out.'), { designer: 'dovetail' }),
  // ---- Bent and curved ----
  J('kerf-bend', 'Kerf bending', 'Bent and curved', 'kerf', 2, NG, 'Curved aprons and boxes that will be covered or veneered.', 'Show faces on the kerf side.', ['Table saw or band saw'], [
    'Cut kerfs across the back, leaving about 1/8" of wood.', 'Space them closer for tighter bends (the hub\'s kerf-bend calculator).', 'Bend, then glue a backer or fill kerfs with glue to hold the shape.'
  ], [['Board cracks.', 'Leave more wood or space the kerfs closer.']], q('Closer kerfs make…', ['A tighter bend', 'A looser bend', 'No change'], 0, 'More kerfs means each closes a little less for the same curve.')),
  J('steam-bend', 'Steam bending', 'Bent and curved', 'lam', 4, NG, 'Chair backs, bows and rockers from solid air-dried wood.', 'Kiln-dried wood (it cracks) and figured grain.', ['Steam box', 'Bending form', 'Steel strap'], [
    'Use straight-grained air-dried oak, ash or hickory.', 'Steam about 1 hour per inch of thickness.', 'Bend quickly over the form with a strap on the outside, and let it dry on the form.'
  ], [['Wood cracks on the outside.', 'Use a steel strap to keep the outside from stretching.']], q('About how long to steam a 1" board?', ['5 minutes', '1 hour', '1 day'], 1, 'About an hour per inch of thickness.')),
  J('bent-lam', 'Bent lamination', 'Bent and curved', 'lam', 5, LG, 'Curved legs, rockers and aprons that hold their shape exactly.', 'Show edges where the glue lines would look wrong.', ['Band saw or planer for strips', 'Bending form', 'Clamps', 'Glue (urea or epoxy for less spring-back)'], [
    'Rip thin strips (1/8" or less for tight curves) and keep them in order.', 'Spread glue and clamp over the form.', 'Let it cure, then joint and plane the edges.'
  ], [['Springs back.', 'Use thinner strips or a rigid glue like urea-formaldehyde.']], q('Thinner strips…', ['Bend more easily and spring back less', 'Are weaker', 'Don\'t glue'], 0, 'Thin strips bend easily and more glue lines hold the shape.')),
  J('coopering', 'Coopering', 'Bent and curved', 'cooper', 4, LG, 'Curved doors, round columns and barrels.', 'Tight curves with few staves (looks faceted).', ['Table saw or jointer with a tilt', 'Band clamps'], [
    'Work out the bevel: 180° ÷ number of staves for a full circle.', 'Bevel both edges of each stave.', 'Glue up in halves, then join them; plane the outside round.'
  ], [['Last gap won\'t close.', 'Glue in halves and true the joining edges.']], q('For 12 staves in a full circle, each edge is beveled…', ['7.5°', '15°', '30°'], 1, '180° ÷ 12 = 15° on each edge, so each joint closes 30° and 12 joints make 360°.'))
]

export const jointById = (id: string) => JOINTS.find(j => j.id === id)
