// The Master Shop help topics. Edit the words here.
//
// Rules for writing a topic:
//  - Plain words and short steps. Say what to press, then what happens.
//  - Wrap the name of every button, menu, tab or box in **double stars**, spelled exactly as it is on screen.
//  - Repeat each starred name once in `labels`. tests/help/topics.test.ts checks every label is still in the app's
//    source, so help can't quietly go out of date when a button is renamed or removed.
//  - Only describe what the app really does (check the code when unsure).
import type { HelpTopic } from './types'

/** Every **starred** name in a topic's steps and tip. */
export function boldLabels(topic: HelpTopic): string[] {
  const out: string[] = []
  for (const text of [...topic.steps, topic.tip ?? '']) {
    const parts = text.split('**')
    for (let i = 1; i < parts.length; i += 2) out.push(parts[i])
  }
  return out
}

export const MASTER_TOPICS: HelpTopic[] = [
  // ---------------------------------------------------------------- Getting started
  {
    id: 'getting-started', group: 'Getting started', title: 'How does the Studio fit together?',
    summary: 'A short tour of the parts of the Studio and how they connect.',
    keywords: ['overview', 'tour', 'begin', 'first time', 'start', 'welcome', 'workflow'],
    steps: [
      'On Home, press **Master Shop** to open the designer. The bar across the top (**Dashboard**, **Design**, **My Plans**, **Library**, **Joinery**, **Finishing**, **Shop Tools**) moves you between the parts of the Studio.',
      'Design your piece once, in **Design**. Its **Draw in 3D** button turns on the 3D modeling tools. Boards, joints, the cut list and the build plan all come from that one design, so there is nothing to draw twice.',
      'When it looks right, press **Create Build Plan** to get drawings, a cut list, a shopping list and building steps.',
      'At the bench, press **Shop Mode** for big-text steps you can follow with dusty hands.',
      'The **Kids\' Workshop** on Home is a separate, simpler place for young makers, with its own Help.'
    ],
    tip: 'Press F1 on any screen to open the help for that screen.',
    labels: ['Master Shop', 'Dashboard', 'Design', 'Draw in 3D', 'My Plans', 'Library', 'Joinery', 'Finishing', 'Shop Tools', 'Create Build Plan', 'Shop Mode', "Kids' Workshop"],
    shortcuts: ['help']
  },
  {
    id: 'commands', group: 'Getting started', title: 'How do I find a command quickly?',
    summary: 'The command finder lists the main actions so you can type instead of hunting through menus.',
    keywords: ['palette', 'search commands', 'ctrl k', 'quick', 'find'],
    steps: [
      'In the Design screen, press Ctrl+K (or press **Commands · Ctrl/Cmd+K** in the bottom corner).',
      'Type a few letters, like "front", "cut" or "save".',
      'Use the up and down arrows to pick one, then press Enter. Esc closes the box without doing anything.'
    ],
    tip: 'Greyed-out commands, like Undo when there is nothing to undo, cannot be run.',
    labels: ['Commands · Ctrl/Cmd+K'], shortcuts: ['palette', 'palette-keys']
  },
  {
    id: 'panels', group: 'Getting started', title: 'How do I make the panels fit my screen?',
    summary: 'The Parts panel on the left and the Inspector on the right can be made wider, narrower or tucked away.',
    keywords: ['resize', 'collapse', 'layout', 'width', 'small screen', 'inspector', 'sidebar'],
    steps: [
      'Drag the thin edge of a panel left or right to change its width.',
      'Double-click the edge to put it back to its usual width. You can also click the edge, then use the arrow keys.',
      'Press the − button at the top of a panel to tuck it away, and + to bring it back.',
      'The Inspector has four tabs: **Properties**, **Template**, **References** and **Checks**.'
    ],
    labels: ['Properties', 'Template', 'References', 'Checks'], shortcuts: ['resize-panel', 'inspector-tabs']
  },

  // ---------------------------------------------------------------- Designing
  {
    id: 'template', group: 'Designing', title: 'How do I start from a template?',
    summary: 'Templates give you a finished design with sizes you can change, like a box, bookshelf or workbench.',
    keywords: ['new', 'start', 'box', 'bookshelf', 'birdhouse', 'side table', 'workbench', 'cabinet', 'cutting board', 'step stool', 'wall shelf', 'live template', 'unlock'],
    steps: [
      'Open the **Master Shop**. An empty design asks one thing: start from scratch (**Start drawing** opens the 3D drawing tools), **Custom**, or start with a plan. Under **Custom** there is a button for each template: Box, Bookshelf, Birdhouse, Side table, Workbench, Base cabinet, Cutting board, Step stool and Wall shelf.',
      'Press one. You can also press **New** in the toolbar and choose a template there, or choose **Blank project** for an empty design.',
      'If you have unsaved work, the Studio asks first: **Save**, **Don\'t Save** or **Cancel**.',
      'Open the **Template** tab on the right and change the sizes. The parts follow the new sizes.',
      'To move boards around one by one instead, press **Unlock for free-form editing**, then **Unlock**. The template sizes stop updating, but you can **Undo** it.'
    ],
    tip: 'Not sure which template? Press **✨ Describe what you want to make…** and type it in your own words. It works without an internet connection.',
    labels: ['Master Shop', 'Start drawing', 'Custom', 'New', 'Blank project', 'Save', "Don't Save", 'Cancel', 'Template', 'Unlock for free-form editing', 'Unlock', 'Undo', '✨ Describe what you want to make…']
  },
  {
    id: 'boards', group: 'Designing', title: 'How do I add a board and set its size?',
    summary: 'Add boards one at a time and type their sizes in inches.',
    keywords: ['add board', 'width', 'length', 'thickness', 'wood', 'inches', 'fraction', 'size', 'dimension', 'part', 'grain', 'new board'],
    steps: [
      'Press **Add board** in the toolbar. A new board appears beside your other parts.',
      'Click the board in the 3D view or in the parts list, then open the **Properties** tab.',
      'Pick the **Wood**. The thickness comes from the wood, so it cannot be typed.',
      'Type the **Width** and **Length** in inches and press Enter. Fractions work: 11-3/4, 3/4, 11.75, or 1\' 2".',
      'Use **Grain** to say which way the grain runs. The **Ends & edges** section sets mitered ends and bevelled edges.'
    ],
    tip: 'Sizes are kept to the nearest 1/64 inch. Press Esc in a size box to put back what was there before.',
    labels: ['Add board', 'Properties', 'Wood', 'Width', 'Length', 'Grain', 'Ends & edges'], shortcuts: ['box-enter', 'box-esc']
  },
  {
    id: 'move', group: 'Designing', title: 'How do I move, copy, turn and line up parts?',
    summary: 'Drag parts into place and use the toolbar to copy, turn, mirror and align them.',
    keywords: ['position', 'drag', 'gizmo', 'snap', 'rotate', 'copy', 'duplicate', 'mirror', 'align', 'delete', 'x y z', 'arrows', 'undo'],
    steps: [
      'Click a part. Drag its arrows in the 3D view to move it. It snaps to the faces, edges and corners of other parts, or to a 1/16 inch grid, and says what it snapped to. Hold Alt while dragging to turn snapping off.',
      'For exact spots, type into the **X**, **Y** and **Z** boxes in **Properties**. They give the low corner of the part.',
      'Press **Duplicate** to copy the selected parts. **Delete** removes them.',
      'Use **Rotate 90°** to turn the selection a quarter turn. For other angles, use the **Rotation** boxes in **Properties**.',
      'Pick two or more parts and use **Align** to line them up on one side or on their centres. **Mirror** flips the selected parts over, around their own centre. (To make a mirrored copy, press **Duplicate** first.)',
      'If something goes wrong, press **Undo**. **Redo** brings it back.'
    ],
    tip: 'Parts of a live template cannot be moved by hand until you unlock it. See "How do I start from a template?".',
    labels: ['X', 'Y', 'Z', 'Properties', 'Duplicate', 'Delete', 'Rotate 90°', 'Rotation', 'Align', 'Mirror', 'Undo', 'Redo'],
    shortcuts: ['duplicate', 'delete', 'undo', 'redo']
  },
  {
    id: 'groups', group: 'Designing', title: 'How do I pick several parts, group them or hide some?',
    summary: 'Work on a few parts at a time, or treat several parts as one assembly.',
    keywords: ['select', 'multiple', 'group', 'assembly', 'ungroup', 'isolate', 'hide', 'show', 'linked copy', 'parts list'],
    steps: [
      'Ctrl-click or Shift-click parts in the 3D view to add them to the selection. In the parts list, Shift-click picks a whole range.',
      'Press **Group** to make the selected parts one assembly. Give it a name. **Ungroup** splits it again.',
      'Press **Isolate** to show only the selected parts. **Show all** brings everything back.',
      'The eye next to a part in the list hides or shows just that part. Hidden parts are still in the design and the cut list.',
      'Double-click a part\'s name in the list to rename it.'
    ],
    labels: ['Group', 'Ungroup', 'Isolate', 'Show all'], shortcuts: ['multi-select', 'list-range', 'list-add', 'rename-part']
  },
  {
    id: 'views', group: 'Designing', title: 'How do I look around, measure and see inside?',
    summary: 'Change the view, measure between two points, pull the design apart or cut through it.',
    keywords: ['3d', 'front', 'side', 'top', 'zoom', 'orbit', 'rotate view', 'measure', 'explode', 'section', 'realistic', 'picture', 'png', 'camera', 'look'],
    steps: [
      'Press **3D**, **Front**, **Side** or **Top** for a different view. **Fit** zooms to show the whole design.',
      'In the 3D view, drag to turn, right-drag to slide and use the wheel to zoom.',
      'Press **Measure**, then click two points on the model. The distance shows. Press **Keep** to keep that dimension.',
      'The little bar over the 3D view has **Explode** (pulls parts apart), **Section** (cuts through the design), and **Open doors & drawers** when the design has doors or drawers.',
      'Change **Look** to **Realistic wood** to see grain and finish, or back to **Drawing (CAD)**.',
      'Press **📷 Picture…** to save the 3D view as a PNG picture.'
    ],
    labels: ['3D', 'Front', 'Side', 'Top', 'Fit', 'Measure', 'Keep', 'Explode', 'Section', 'Open doors & drawers', 'Look', 'Realistic wood', 'Drawing (CAD)', '📷 Picture…'],
    shortcuts: ['orbit', 'cancel-tool']
  },
  {
    id: 'joints', group: 'Designing', title: 'How do I join two parts?',
    summary: 'Pick two parts that touch and choose how they are joined, from simple butt joints to dovetails.',
    keywords: ['joint', 'butt', 'dado', 'rabbet', 'pocket screws', 'miter', 'mortise', 'tenon', 'dovetail', 'box joint', 'dowel', 'biscuit', 'join', 'glue', 'screws'],
    steps: [
      'Click one part, then Ctrl-click the part it touches. If they do not touch, move them together first; snapping helps.',
      'The **Properties** tab shows the choices that fit this pair under **Choose a joint**, like Butt, Dado, Rabbet, Pocket screws or Miter.',
      'For woodworking joints, use the **Cut joints** list, which offers the ones that suit how the two parts meet (mortise and tenon, dovetail, dowel and more).',
      'Set the joint\'s sizes, fasteners and counts below it. The cuts show on both parts, and the cut list notes them.',
      'Press **Remove joint** to take it away.'
    ],
    tip: 'A warning appears under the parts list if a joint cannot be cut the way it is set up. Open **Joint designer** to invent your own joint on a grid.',
    labels: ['Properties', 'Choose a joint', 'Cut joints', 'Remove joint', 'Joint designer']
  },
  {
    id: 'formulas', group: 'Designing', title: 'How do I use named sizes and formulas?',
    summary: 'Name a size once, use it in many boxes, and change the whole design from one place.',
    keywords: ['formula', 'parametric', 'variable', 'rule', 'equals', 'named size', 'sizes tab', 'expression', 'space evenly', 'center', 'count'],
    steps: [
      'In the Parts panel on the left, open the **Sizes** tab.',
      'Type a short **Name** and a value (like 30) in the new size boxes, then press **Add size**.',
      'In any size box, such as a board\'s **Width**, type an equals sign and the name: =H. You can do sums too: =H - 2*T.',
      'A box with a formula shows a small ƒ. Change the named size and every box that uses it follows.',
      'To keep parts in place, open **Rules** in a part\'s **Properties** and press **Add a rule** (for example, centre a shelf between two sides).'
    ],
    tip: 'Typing a plain size over a formula asks first, so you do not lose it by accident.',
    labels: ['Sizes', 'Name', 'Add size', 'Width', 'Rules', 'Properties', 'Add a rule']
  },
  {
    id: 'custom-3d', group: 'Designing', title: 'How do I model a piece in 3D (like Fusion)?',
    summary: 'Custom turns on 3D modeling: sketch a shape on the floor, a wall or a part, push/pull it into a solid, and every solid is a woodworking part with a cut list.',
    keywords: ['custom', 'model', '3d', 'fusion', 'sketchup', 'push pull', 'extrude', 'move', 'rotate', 'tape', 'measure', 'eraser', 'erase', 'arc', 'curve', 'offset', 'paint', 'wood', 'sketch', 'rectangle', 'circle', 'outline', 'cut', 'hole', 'notch', 'split', 'panels', 'block', 'pocket'],
    steps: [
      'In **Design**, press **Draw in 3D**. The **Custom modeling** bar opens over the 3D view.',
      'Under **Sketch on**, pick the **Floor**, the **Front** or **Side** wall, or **Part face** and then click a part.',
      'Pick **Rectangle**, **Circle** or **Outline**. Click to place corners, or type sizes in the box: 24 x 12 for a rectangle, a radius for a circle, 11-3/4@90 or 3,4 for outline corners. Click the first corner or press **Close** to finish an outline.',
      'Drag to pull the shape into a solid, or type how far (3/4, 30, -1). Typing the wood\'s thickness, like 3/4 for plywood, gives the wood\'s real thickness.',
      'Sketch on a part and pull into it (a negative distance) to cut into it: less than the part is thick makes a pocket that deep, more goes right through. Sketch on an edge to cut a notch. A small circle becomes a drilled hole.',
      'Pick **Push/Pull** and click a face to make a part longer, wider or thicker.',
      'A solid at least 4" on every side is a block: select it and press **Split into panels…** to turn it into sides, top, bottom, back and shelves.',
      'Press **Done** when you are finished. Every solid is already a part in the **Parts** list, the **Cut List** and **Drawings**.'
    ],
    tip: 'Drag still turns the view while you model; a click (without dragging) places a point. Esc drops the shape you are drawing.',
    labels: ['Design', 'Draw in 3D', 'Custom modeling', 'Sketch on', 'Floor', 'Front', 'Side', 'Part face', 'Rectangle', 'Circle', 'Outline', 'Close', 'Push/Pull', 'Split into panels…', 'Done', 'Parts', 'Cut List', 'Drawings']
  },
  {
    id: 'custom-3d-tools', group: 'Designing', title: 'How do I use Move, Arc, Offset, Paint and the other 3D tools?',
    summary: 'The 3D drawing tools down the left side: curves, frames and trays, moving, turning, measuring and changing the wood.',
    keywords: ['3d', 'sketchup', 'move', 'rotate', 'tape', 'measure', 'eraser', 'erase', 'arc', 'curve', 'offset', 'frame', 'tray', 'overhang', 'paint', 'wood', 'species'],
    steps: [
      'In **Design**, press **Draw in 3D**, then pick a tool on the left. With a keyboard, one letter picks it: L, R, C, A, P, F, M, Q, B, E or T.',
      'Pick **Arc** for a curved shape: click both ends, then how far it bows out (or type each one). Pull it into a solid like any other shape.',
      'Pick **Offset** and click a face, then type how far in from the edge. Push that shape in for a tray, or right through for a frame. A negative distance goes out past the edge, for a top that hangs over.',
      'Pick **Move** and click a part, then click where it goes or type how far (6,0 along the plane, 12@90, or 0,0,12 to lift it). **Rotate** turns a clicked part by a typed angle or **Turn 90°**. **Tape** measures between two clicked points. **Eraser** removes the line or part you click, or everything you drag across (Undo brings it back). With the Eraser on, hold the wheel button to turn the view.',
      'Lines show which way they run: red is **X** (left to right), green is **Y** (front to back) and blue is **Z** (up and down). To stay on one, press **X**, **Y** or **Z** under **Lock axis** on the Tip card, or the Right, Left or Up arrow key. Then click, or type how far. A lock lets go after each point of a line; press it again to unlock sooner.',
      'Pick **Paint**, choose the wood at the top, then click the parts to make from it. A part cut from stock takes the new stock\'s thickness.',
    ],
    tip: 'The Tip card at the bottom right says what to click or type next for the tool in use.',
    labels: ['Design', 'Draw in 3D', 'Arc', 'Offset', 'Move', 'Rotate', 'Turn 90°', 'Tape', 'Eraser', 'Paint', 'X', 'Y', 'Z', 'Lock axis']
  },
  {
    id: 'custom-arrange', group: 'Designing', title: 'How do I mirror, repeat or round parts in 3D?',
    summary: 'In Custom modeling, pick parts and use Mirror copy for the other half, Pattern for a row of copies, and Fillet to round or chamfer their edges.',
    keywords: ['mirror', 'copy', 'symmetric', 'pattern', 'array', 'repeat', 'row', 'slats', 'spindles', 'fillet', 'round', 'roundover', 'chamfer', 'edges', 'fusion'],
    steps: [
      'In **Design**, press **Draw in 3D**, then pick the parts in the **Parts** list (Ctrl-click for more than one).',
      '**Mirror copy…**: choose the **Direction** and press **Make the mirror copy**. The copy is flipped across the middle of the design, so a left side makes the right side.',
      '**Pattern…**: choose the **Direction**, type **How many in all**, then either how far **apart** (centre to centre) or the length to **spread evenly over**, and press **Make the copies**.',
      '**Fillet…**: choose **Round over** or **Chamfer**, the **Size**, and the **Edges**, then press **Shape the edges**. It is cut with a router bit, so it shows in the cut list notes.'
    ],
    tip: 'The new parts are picked after Mirror copy or Pattern, so you can Fillet them straight away.',
    labels: ['Design', 'Draw in 3D', 'Parts', 'Mirror copy…', 'Direction', 'Make the mirror copy', 'Pattern…', 'How many in all', 'apart', 'spread evenly over', 'Make the copies', 'Fillet…', 'Round over', 'Chamfer', 'Size', 'Edges', 'Shape the edges']
  },
  {
    id: 'suggest-joints', group: 'Designing', title: 'How do I add joints to parts I modeled?',
    summary: 'Suggest joints finds every pair of parts that touch with no joint yet and picks a joint for each: a dado for a shelf, a rabbet for a top or a back, pocket screws for a face frame.',
    keywords: ['joint', 'joints', 'suggest', 'auto', 'dado', 'rabbet', 'pocket screw', 'butt', 'miter', 'joinery', 'touching', 'custom', '3d'],
    steps: [
      'Model the piece with its parts touching (with **Draw in 3D**, or any other way).',
      'Press **Suggest joints…** in the toolbar (or on the **Custom modeling** bar).',
      'Each row shows the part the joint is cut in, the part that goes in it, and the suggested joint with why. Change a **Joint**, or pick **None** to skip it.',
      'Press **Add** to add them. Grooves get cut into the parts, and every joint shows in the cut list, the drawings and the build plan.'
    ],
    tip: 'Change one later in the joint panel: select the two parts.',
    labels: ['Draw in 3D', 'Suggest joints…', 'Custom modeling', 'Joint', 'None', 'Add']
  },
  {
    id: 'custom-3d-timeline', group: 'Designing', title: 'How do I join parts, cut one out of another, or change an earlier step?',
    summary: 'In Custom modeling, Join glues parts into one, Subtract cuts one part\'s shape out of another, and the Timeline lets you change any step and have the rest redone.',
    keywords: ['join', 'combine', 'glue up', 'subtract', 'boolean', 'dado', 'notch', 'timeline', 'history', 'earlier step', 'parametric', 'roll back', 'fusion'],
    steps: [
      'In **Design**, press **Draw in 3D** to open the **Custom modeling** bar.',
      'Pick **Join**, click one part and then another that touches it. They become one piece of wood (glued edge to edge, or blocks that make a bigger block); the first keeps its name.',
      'Pick **Subtract**, click the part to cut, then the part whose shape to cut out of it. A shelf running into a side cuts its own dado. Untick **Keep the cutting part** when it was drawn only to cut with.',
      'The **Timeline** along the bottom shows every step in order. Tap a step to see it.',
      'Type new numbers (a width, a distance, a depth) and press **Change it**. The steps after it are done again on top; one that no longer works turns red and says why.',
      '**Roll back to here** shows the model as it was right after that step; new steps go in there. **Roll forward** brings the rest back. **Delete step** takes a step out.',
      'Moves, sizes and joints made with the other tools between steps are kept as **Changes** steps, so changing an earlier step keeps them.'
    ],
    tip: 'Undo (Ctrl+Z) takes back a timeline change like any other.',
    labels: ['Design', 'Draw in 3D', 'Custom modeling', 'Join', 'Subtract', 'Keep the cutting part', 'Timeline', 'Change it', 'Roll back to here', 'Roll forward', 'Delete step', 'Changes']
  },
  {
    id: 'case-generator', group: 'Designing', title: 'How do I make a bookcase or cabinet from a few sizes?',
    summary: 'New case… builds a bookcase, base cabinet or wall cabinet from its sizes and construction, shows the parts and cut list first, then adds it to your design.',
    keywords: ['case', 'carcass', 'bookcase', 'bookshelf', 'cabinet', 'base cabinet', 'wall cabinet', 'generator', 'plans', 'shelves', 'dado', 'rabbet', 'pocket screws', 'preview'],
    steps: [
      'Open the **Cabinet** menu and choose **New case…** (on an empty design, the start screen has the same button).',
      'Pick the **Kind**, then type the **Width**, **Height** and **Depth**. A base cabinet also asks for the **Toe kick height**.',
      'Choose the **Case wood**, the **Back**, how many **Shelves**, whether **Shelves are** adjustable or fixed, and the **Construction**.',
      'Watch the front view and **Case cut list** change as you type. The notes say how it goes together and the clearances it leaves; a yellow box warns about sag or other problems.',
      'Press **Add to design**. The case goes in as one group beside what is already there, with its shelf pin holes and screws in the **Hardware** list.'
    ],
    tip: 'Nothing is added until you press Add to design, so try a few sizes. Then use **Door…** and **Drawer…** to fill the openings.',
    labels: ['Cabinet', 'New case…', 'Kind', 'Width', 'Height', 'Depth', 'Toe kick height', 'Case wood', 'Back', 'Shelves', 'Shelves are', 'Construction', 'Case cut list', 'Add to design', 'Hardware', 'Door…', 'Drawer…']
  },
  {
    id: 'cabinets', group: 'Designing', title: 'How do I add doors, drawers and shelf pins?',
    summary: 'The Cabinet menu makes doors, drawers, face frames and shelf pin holes that fit an opening.',
    keywords: ['door', 'drawer', 'face frame', 'shelf pins', 'hinge', 'slides', 'cabinet', 'hardware', 'opening', 'shaker', 'slab'],
    steps: [
      'Pick the parts that make the opening, such as the two sides, a top and a bottom.',
      'Open the **Cabinet** menu and choose **Door…**, **Drawer…**, **Face frame…** or **Shelf pins…**.',
      'Press **Use the space between the selected parts** to fill in the opening, or type its sizes yourself.',
      'Choose the style, wood and hardware, then press **Make it**. The new parts join the design.',
      'The hardware they need shows in a **Hardware** list at the bottom of the **Cut List**.'
    ],
    tip: 'Shelf pins needs one or two parts picked. Use **Open doors & drawers** and the clearance check to see that they open without hitting anything.',
    labels: ['Cabinet', 'Door…', 'Drawer…', 'Face frame…', 'Shelf pins…', 'Use the space between the selected parts', 'Make it', 'Hardware', 'Cut List', 'Open doors & drawers']
  },
  {
    id: 'checks', group: 'Designing', title: 'How do I check my design for problems?',
    summary: 'The Studio warns about problems as you work, and the Checks menu looks closer.',
    keywords: ['warning', 'interference', 'collision', 'weight', 'balance', 'clearance', 'notes', 'dimension', 'problem', 'error', 'sag', 'cross grain'],
    steps: [
      'Warnings appear in the **Project checks** list under the parts list. Click one to highlight the parts it is about.',
      'Open the **Checks** menu in the toolbar for more: **Interference**, **Weight & balance**, **Door & drawer clearance**, **Dimensions & notes**.',
      'In **Interference**, press **Check for interference** to find parts that run into each other.',
      'In **Dimensions & notes**, use **Measure** then **Keep** to keep a dimension, or add a note and click the model where it goes.'
    ],
    tip: 'These checks help you spot mistakes. They do not say a piece is structurally safe.',
    labels: ['Project checks', 'Checks', 'Interference', 'Weight & balance', 'Door & drawer clearance', 'Dimensions & notes', 'Check for interference', 'Measure', 'Keep']
  },
  {
    id: 'woods', group: 'Designing', title: 'How do I add my own wood or change prices?',
    summary: 'The wood library holds the boards you have in your shop, with their sizes and prices.',
    keywords: ['wood library', 'lumber', 'species', 'price', 'board foot', 'stock', 'sheet', 'plywood', 'hardwood', 'my stock'],
    steps: [
      'Press **Woods** in the toolbar.',
      'Under **My stock**, fill in the name, species, kind, size and price of a board you own.',
      'Press **Add to my stock**. It shows in the **Wood** list of this project and of every new project. Use **Edit** or **Delete** to change it later.',
      'The prices feed the cut list totals and the shopping list.'
    ],
    labels: ['Woods', 'My stock', 'Add to my stock', 'Wood', 'Edit', 'Delete']
  },
  {
    id: 'pictures', group: 'Designing', title: 'How do I design over a photo or scan?',
    summary: 'Put a picture into the 3D view, scale it with one measurement, and build parts over it.',
    keywords: ['picture', 'photo', 'trace', 'reference image', 'scan', 'scale', 'overlay'],
    steps: [
      'Press **🖼 Pictures** in the toolbar. The **References** tab opens.',
      'Choose which flat plane the picture goes on, then press **Add picture…** and pick a PNG, JPG or WebP file.',
      'Press **Scale from two points**, click two spots on the picture, type the real distance between them, then press **Scale**.',
      'Use the opacity slider, the eye and the lock beside the picture, then add boards over it.'
    ],
    tip: 'To trace a curve from the picture, put it on the same plane you sketch on in Custom and click an Outline over it.',
    labels: ['🖼 Pictures', 'References', 'Add picture…', 'Scale from two points', 'Scale']
  },

  // ---------------------------------------------------------------- Output
  {
    id: 'cut-list', group: 'Cut list and building', title: 'How do I get a cut list and a shopping list?',
    summary: 'The cut list lists every part. Its tabs plan the cuts, work out what to buy and make labels.',
    keywords: ['cut list', 'shopping', 'buy', 'board feet', 'layout', 'labels', 'csv', 'print', 'stock', 'hardware', 'cost', 'sales tax', 'waste', 'kerf', 'offcuts', 'spreadsheet'],
    steps: [
      'Press **Cut List** in the toolbar.',
      'The **Cut list** tab shows each part with its finished size, wood, grain and notes, plus board feet and the estimated cost.',
      'The **Layout** tab plans which boards to cut each part from. Set the **Saw kerf** and trims, and add your own stock under **Add to my stock**.',
      'The **Buy** tab is the shopping list. Set **Sales tax** and **Hardwood waste** to match your lumberyard.',
      'The **Labels** tab prints sticker labels with a QR code for each part.',
      'Press **Print** to print the tab you are on, or **Save as CSV** to open the cut list in a spreadsheet.'
    ],
    tip: 'Lengths are from long point to long point, so mitered parts are listed at their longest.',
    labels: ['Cut List', 'Cut list', 'Layout', 'Saw kerf', 'Add to my stock', 'Buy', 'Sales tax', 'Hardwood waste', 'Labels', 'Print', 'Save as CSV']
  },
  {
    id: 'build-plan', group: 'Cut list and building', title: 'How do I create a build plan and save it as a PDF?',
    summary: 'The build plan turns your design into drawings, a cut list, a shopping list and assembly steps.',
    keywords: ['build plan', 'plan', 'pdf', 'print', 'drawings', 'create', 'update', 'assembly', 'steps', 'export', 'stale', 'packet'],
    steps: [
      'Finish your design. If a size box shows a formula error, fix it first: a plan cannot be made until it is fixed.',
      'Press **Create Build Plan** in the bar at the top of the Design screen. The plan opens as a preview you can scroll through.',
      'Read it over: the drawing sheets, the cut list, the shopping list, the hardware list, the assembly guidance and, for curved or turned parts, full-size templates.',
      'Press **Save as PDF** to keep it, or **Print** to open it in your PDF viewer. Print at Actual size so measurements stay true.',
      'Press **Back to Design** to keep working.',
      'If you change the design afterwards, the button reads **Update Build Plan**. In the preview, press **Update Plan** before saving or printing again.'
    ],
    tip: 'The plan is made from the very same design, so it cannot disagree with it. The preview is for reading; to change something, go back to the design.',
    labels: ['Create Build Plan', 'Save as PDF', 'Print', 'Back to Design', 'Update Build Plan', 'Update Plan']
  },
  {
    id: 'shaped', group: 'Cut list and building', title: 'How do I draw a curved or shaped part?',
    summary: 'In Custom modeling, draw an outline with straight and curved edges, then pull it into a shaped part, keep it as a sketch, or spin it into a turned part.',
    keywords: ['draw', 'shape', 'curve', 'arc', 'radius', 'sketch', 'outline', 'line', 'revolve', 'turning', 'spindle', 'leg', 'pattern', 'template', 'cnc', 'laser', 'dxf', 'svg', 'project', 'front'],
    steps: [
      'In **Design**, press **Draw in 3D**, choose a plane under **Sketch on**, and pick **Outline**.',
      'Click the corners. To curve the next edge press **Arc**, click a point it passes through, then where it ends. Or type a corner with a radius, like 6,0 R3. Press **Close** to finish.',
      'Pull the shape into a solid to make the part. Or press **Keep as sketch** to leave it flat on the plane, or **Revolve** to spin it around its straight left edge into a turned part.',
      'Pick **Line** to draw lines that stay on the plane. On the **Front** plane, rectangles and lines kept there can become a whole piece: press **Turn sketch into a project…**.',
      'Select a part. Under **Pattern** in **Properties**, press **Print full size**, **DXF** or **SVG** for a template, a CNC or a laser. **Make it a rectangle again** undoes a shape.'
    ],
    tip: 'A turned part prints its turning sheet from Print full size.',
    labels: ['Design', 'Draw in 3D', 'Sketch on', 'Outline', 'Arc', 'Close', 'Keep as sketch', 'Revolve', 'Line', 'Front', 'Turn sketch into a project…', 'Pattern', 'Properties', 'Print full size', 'DXF', 'SVG', 'Make it a rectangle again']
  },
  {
    id: 'full-size', group: 'Cut list and building', title: 'How do I print a shaped part at full size?',
    summary: 'Print a template at exactly 1:1, taped together from several pages if the part is big.',
    keywords: ['full size', 'template', 'actual size', '100%', 'tile', 'pattern', 'print', 'tape', '1:1', 'scale', 'paper'],
    steps: [
      'To print one part: select it and, under **Pattern** in **Properties**, press **Print full size**. It shows how many pages it needs, across and down.',
      'To print templates for several parts: press **Drawings** in the toolbar and open the **Templates** tab. Shaped parts are picked for you.',
      'Press **Print** (the Drawings window opens your PDF viewer) or **Save as PDF**.',
      'In the print box choose **Actual size** or 100%, never "Fit". Measure the check square on a page: it must be exactly 1 inch.',
      'Lay the pages out like the map, overlap each one up to its dashed line, line up the + marks, and tape.'
    ],
    labels: ['Print full size', 'Pattern', 'Properties', 'Drawings', 'Templates', 'Print', 'Save as PDF', 'Actual size']
  },
  {
    id: 'shop-mode', group: 'Cut list and building', title: 'How do I follow the build in Shop Mode?',
    summary: 'Shop Mode shows one big step at a time, with a timer, and can be run by clapping.',
    keywords: ['shop mode', 'bench', 'steps', 'timer', 'hands-free', 'clap', 'big text', 'read aloud', 'done', 'tick', 'progress', 'microphone'],
    steps: [
      'Open a design with at least one part and press **Shop Mode** in the toolbar. (From **My Plans**, open a plan that has steps and press it there.)',
      'Read the step. The parts it uses and the tools it needs are listed under it, and a picture shows beside it when there is one.',
      'Press **Next ▶** and **◀ Back** to move. Tick **Done** when a step is finished.',
      'Press **Start timer** when you begin a step and **Stop timer** when you stop; the minutes are kept with the project.',
      '**Bigger text** and **Smaller text** change the size. **🔊 Read** reads the step out loud when your computer has a voice.',
      'Press **Hands-free**, then clap twice (or knock twice on the bench) to go to the next step. It only listens to loudness; nothing is recorded or sent.',
      'Press **Exit (Esc)** to leave. Ticks and times are kept with the project.'
    ],
    labels: ['Shop Mode', 'My Plans', 'Next ▶', '◀ Back', 'Done', 'Start timer', 'Stop timer', 'Bigger text', 'Smaller text', '🔊 Read', 'Hands-free', 'Exit (Esc)'],
    shortcuts: ['shop-next', 'shop-back', 'shop-done', 'shop-exit']
  },
  {
    id: 'export', group: 'Cut list and building', title: 'How do I export or import 3D files?',
    summary: 'Send the design to other programs (printing, CNC, other CAD), or bring in a model to design around.',
    keywords: ['export', 'import', 'stl', 'obj', '3mf', 'glb', 'step', 'dxf', 'csv', 'reference model', '3d print', 'cad', 'millimetres', 'mm', 'png'],
    steps: [
      'To send the design out: open the **3D files** menu and choose **Export…**.',
      'Pick a **Format**: STL, OBJ, 3MF, glTF, STEP, DXF flat patterns, or G-code for a CNC router. Choose all parts or just the selected ones, and the **Units**.',
      'Press **Export…** and choose where to save.',
      'To bring a model in: open **3D files** and choose **Import reference model…**, pick the file, check **Model units**, then press **Add to the design**.',
      'A reference model shows in grey and counts in the interference and clearance checks. It is not a part, so it is not in the cut list.'
    ],
    tip: 'Other ways out: **Save as CSV** in the cut list, **DXF** and **SVG** under **Pattern** for one part, and **📷 Picture…** for a PNG.',
    labels: ['3D files', 'Export…', 'Format', 'Units', 'Import reference model…', 'Model units', 'Add to the design', 'Save as CSV', 'DXF', 'SVG', 'Pattern', '📷 Picture…']
  },
  {
    id: 'cnc', group: 'Cut list and building', title: 'How do I cut my parts on a CNC router?',
    summary: 'Turn the design into G-code: each sheet of parts with its holes, pockets, grooves and outlines, ready for the router.',
    keywords: ['cnc', 'g-code', 'gcode', 'nc', 'toolpath', 'router', 'shapeoko', 'x-carve', 'grbl', 'tabs', 'end mill', 'bit', 'feed'],
    steps: [
      'Open the **3D files** menu, choose **Export…**, and pick G-code toolpaths as the **Format**.',
      'Type your **Bit (flat end mill)** size, **Depth per pass**, **Feed (in/min)** and **Plunge (in/min)** speeds, and your sheet size. Untick **Tabs** to cut parts loose. The app remembers them.',
      'Check the picture of each sheet with ◀ and ▶. Holes are red, pockets and grooves blue, cut-outs purple, outlines green.',
      'Press the save button under the picture for each sheet in turn.',
      'On the router: set zero at the front-left corner of the sheet, on top of the sheet, then run the file. Cut the tabs and sand them flush.'
    ],
    tip: 'Cuts the machine can\'t reach from above (joints in an edge, bevels, holes smaller than the bit) are listed under the picture for doing by hand.',
    labels: ['3D files', 'Export…', 'Format', 'Bit (flat end mill)', 'Depth per pass', 'Feed (in/min)', 'Plunge (in/min)', 'Tabs']
  },

  // ---------------------------------------------------------------- More of the Studio
  {
    id: 'finishing', group: 'More of the Studio', title: 'How do I plan a finish?',
    summary: 'Finishing School teaches finishes, helps you choose one and builds a coat-by-coat schedule.',
    keywords: ['finish', 'finishing school', 'stain', 'varnish', 'shellac', 'oil', 'polyurethane', 'schedule', 'coats', 'dry time', 'mohawk', 'compatible', 'topcoat'],
    steps: [
      'Open **Finishing School** from Home, **Finishing** in the top bar, or **Finish** in the toolbar (which opens your schedule).',
      'Read the **Lessons**. Try **Choose a finish**: say what matters for this piece and how you can apply it, and compare up to three. **Mohawk products** lists the Mohawk finishing products.',
      'Wondering if one finish can go over another? Open **Can I put…?** and pick the two.',
      'In **My finishing schedule**, start from a template, then edit each step: the finish, method, sheen, coats and drying time. **Add a step** adds more.',
      'The schedule shows up in Shop Mode and can be printed from **Drawings** → **Extras**. **Start over** clears it.'
    ],
    labels: ['Drawings', 'Extras', 'Finishing School', 'Finishing', 'Finish', 'Lessons', 'Choose a finish', 'Mohawk products', 'Can I put…?', 'My finishing schedule', 'Add a step', 'Start over']
  },
  {
    id: 'plan-library', group: 'More of the Studio', title: 'How do I find a ready-made plan?',
    summary: 'Search the plan library for something to build, look it over, and open it as your own design.',
    keywords: ['plan library', 'find a plan', 'search', 'ideas', 'project ideas', 'catalog', 'ready-made', 'beginner', 'weekend'],
    steps: [
      'Open **My Plans** and press **Plan library**, or press **📖 Find a plan in the library** on the empty design screen.',
      'Type what you want to make, or pick a kind of project, a **Skill** level and a **Time**. Tick **Good to build with kids** for family projects.',
      'Press a plan to see its size, parts, wood and tools.',
      'Press **Open as a design** to make it your own: change its sizes, check the cut list, and press **Create Build Plan** for drawings and steps.'
    ],
    tip: 'Every plan is built by the app itself, so its cut list and joints always match its sizes.',
    labels: ['My Plans', 'Plan library', '📖 Find a plan in the library', 'Skill', 'Time', 'Good to build with kids', 'Open as a design', 'Create Build Plan']
  },
  {
    id: 'sync', group: 'More of the Studio', title: 'How do I keep projects the same on my computer, iPad and phone?',
    summary: 'The computer shares its projects over your home Wi-Fi; the iPad and phone join once with a code and then stay in step.',
    keywords: ['sync', 'synchronize', 'ipad', 'phone', 'tablet', 'android', 'wi-fi', 'wifi', 'devices', 'share projects', 'same projects'],
    steps: [
      'On the computer, on the Home screen, press **🔄 Sync devices** and tick **Share projects on home Wi-Fi**. It shows the computer address and a six-digit code.',
      'If Windows asks whether to allow the app on networks, choose **Private networks**.',
      'On the iPad or phone (on the same Wi-Fi), open the app, press **🔄 Sync devices**, type the address and the code, and press **Join**.',
      'Projects saved in the A&A Woodworking folder in Documents show up on the device. Press **Open** beside one to work on it there.',
      'Saving on the device sends the change to the computer by itself; **Sync now** does it straight away.',
      'If one project was changed in both places, nothing is lost: the device keeps its version as a copy named after the device.'
    ],
    tip: 'A device can be shut out any time with **Remove** on the computer. Nothing goes over the internet.',
    labels: ['🔄 Sync devices', 'Share projects on home Wi-Fi', 'Private networks', 'Join', 'Open', 'Sync now', 'Remove']
  },
  {
    id: 'plans', group: 'More of the Studio', title: 'How do I bring in a plan I already have?',
    summary: 'My Plans keeps plans from PDFs, photos or web pages, checks them with you, and can run them in Shop Mode.',
    keywords: ['plans', 'import', 'pdf', 'photo', 'scan', 'web', 'website', 'build guide', 'kid-friendly', 'ocr', 'check', 'accept', 'draft'],
    steps: [
      'Press **My Plans** in the top bar. **New plan** starts an empty one.',
      'To bring one in, press **Bring in a plan ▾** and choose **PDF…**, **Photos or scans…**, or type a **Web address** and press **Bring in page**.',
      'The plan arrives as a draft. On the **Check the brought-in plan** screen, press **Show** to see where something came from, **Accept** if it is right and **Delete** if it is not. **Accept all** accepts everything.',
      'Press **Done — open the plan**. Fix anything in the **Overview**, **Steps** and **Cut list** tabs.',
      'Press **Attach the open Master Shop design** to link a design to the plan, or **Print build guide** to print it.',
      'Tick **Kid-friendly** to show a plan in the Kids\' Workshop. This is only allowed after every drafted item is checked.'
    ],
    labels: ['My Plans', 'New plan', 'Bring in a plan ▾', 'PDF…', 'Photos or scans…', 'Web address', 'Bring in page', 'Check the brought-in plan', 'Show', 'Accept', 'Delete', 'Accept all', 'Done — open the plan', 'Overview', 'Steps', 'Cut list', 'Attach the open Master Shop design', 'Print build guide', 'Kid-friendly']
  },
  {
    id: 'library-tools', group: 'More of the Studio', title: 'What are the Library, Joint designer and Shop Tools?',
    summary: 'Reference pages, a joint inventor, calculators, a shop journal and an inventory.',
    keywords: ['library', 'species', 'wood movement', 'shelf sag', 'glue', 'safety', 'glossary', 'drill speeds', 'calculator', 'journal', 'inventory', 'low stock', 'board feet', 'joint designer', 'custom joint'],
    steps: [
      'Open **Library** from the top bar for wood and technique facts: **Species**, **Wood movement**, **Shelf sag**, **Glues**, **Techniques & safety**, **Grades & sizes**, **Drill speeds** and a **Glossary**.',
      'Open **Joinery** (the Joint designer) to design your own joint on a grid, then use it from **Cut joints** on any pair of parts.',
      'Open **Shop Tools** for **Calculators** (board feet, miters, shellac mixing and more), the **Shop journal** (notes, time and costs) and the **Inventory**.',
      'Things that are running low in the inventory show up on Home with a link to the inventory.'
    ],
    labels: ['Library', 'Species', 'Wood movement', 'Shelf sag', 'Glues', 'Techniques & safety', 'Grades & sizes', 'Drill speeds', 'Glossary', 'Joinery', 'Cut joints', 'Shop Tools', 'Calculators', 'Shop journal', 'Inventory']
  },

  // ---------------------------------------------------------------- Saving and sharing
  {
    id: 'files', group: 'Saving and sharing', title: 'Where are my files saved?',
    summary: 'Where projects, plans, exports and the Studio\'s own information live on the computer.',
    keywords: ['save', 'save as', 'open', 'folder', 'documents', 'aaw', 'location', 'where', 'bak', 'file', 'onedrive', 'plans folder', 'appdata'],
    steps: [
      'Press **Save** (or Ctrl+S). The first time, **Save As** asks for a name. Projects are .aaw files, in Documents\\A&A Woodworking unless you choose another folder.',
      'Each time you save, the version before is kept beside it with .bak on the end.',
      'Use **Open** to open a project file again.',
      'Plans in **My Plans** are kept in Documents\\A&A Woodworking\\Plans, one folder for each plan.',
      'Exports (3D files, CSV) start in Documents\\A&A Woodworking too.',
      'The Studio\'s own information (shop journal, inventory, your woods, and the Kids\' Workshop progress and photos) is kept in the Studio\'s data folder for your Windows user, not in Documents.'
    ],
    tip: 'Copy the Documents\\A&A Woodworking folder to a USB stick now and then, or use **Back up everything…** on Home, which also takes the Studio\'s own information.',
    labels: ['Save', 'Save As', 'Open', 'My Plans', 'Back up everything…'], shortcuts: ['save']
  },
  {
    id: 'autosave', group: 'Saving and sharing', title: 'How do autosave and recovery work?',
    summary: 'The Studio keeps a spare copy every 30 seconds, so a crash or power cut loses very little.',
    keywords: ['autosave', 'recover', 'recovery', 'crash', 'lost', 'power', 'backup', 'unsaved', 'restore', 'untitled'],
    steps: [
      'Every 30 seconds, if you have unsaved changes, the Studio quietly writes a spare copy. For a saved project it sits beside the file with .autosave on the end. For a project that was never saved it is Untitled.aaw.autosave in Documents\\A&A Woodworking.',
      'The spare copy never replaces your real file. Saving clears it away.',
      'After a crash, open the project again. If the spare copy is newer, a bar asks: "There are unsaved changes from last time (autosave). Recover them?"',
      'Press **Recover** to get the newer work back (it stays unsaved until you press **Save**), or **Open saved version** to go back to the last save.',
      'For work that was never saved, the bar appears when you open the **Master Shop** from Home. **Dismiss** there throws that spare copy away for good.',
      'If a project file will not open, the message gives the path of its .bak copy from the save before.'
    ],
    tip: 'Closing the Studio with unsaved changes asks whether to save first. Autosave is a safety net, not a replacement for **Save**.',
    labels: ['Recover', 'Save', 'Open saved version', 'Master Shop', 'Dismiss'], shortcuts: ['save']
  },
  {
    id: 'backup', group: 'Saving and sharing', title: 'How do I back up everything, or restore a backup?',
    summary: 'One file holds your projects, plans, journal, inventory and the kids\' progress.',
    keywords: ['backup', 'restore', 'back up', 'usb', 'new computer', 'copy', 'aabackup', 'cloud', 'move'],
    steps: [
      'On Home, press **Back up everything…** at the bottom and choose where to save the .aabackup file.',
      'Keep a copy somewhere else too, like a USB stick or a cloud folder.',
      'To restore, first save (or close) any project open in the Master Shop. Then press **Restore from a backup…**.',
      'If a parent PIN is set, type it. Press **Choose the backup file…** and pick the file.',
      'Everything it replaces is kept aside first, and the Studio shows where. Files made after the backup stay as they are. The Studio then reloads.'
    ],
    labels: ['Back up everything…', 'Restore from a backup…', 'Choose the backup file…']
  },
  {
    id: 'sharing', group: 'Saving and sharing', title: 'How do I share a project with family?',
    summary: 'A package is one file with the design and its shop journal. Whoever opens it gets their own copy.',
    keywords: ['share', 'package', 'send', 'email', 'family', 'copy', 'journal', 'open shared'],
    steps: [
      'Open the project and choose **Share this project…** from the **Share** menu.',
      'Type your name in **From** and a **Note** for them. Untick **Include the shop journal and photos** if you do not want those to go too.',
      'Press **Save the package…** and send that one file however you like.',
      'To open a package you were sent, choose **Open a shared project…** from **Share**. It opens as a new, unsaved copy and its journal entries are added to yours.'
    ],
    labels: ['Share this project…', 'Share', 'From', 'Note', 'Include the shop journal and photos', 'Save the package…', 'Open a shared project…']
  },
  {
    id: 'smart', group: 'Saving and sharing', title: 'How do I set up the Smart Helpers?',
    summary: 'Helpers that describe a project, turn a photo into a plan or guess a wood. Some work offline; some need a key.',
    keywords: ['smart helpers', 'ai', 'api key', 'claude', 'anthropic', 'describe', 'photo to plan', 'what wood', 'offline', 'settings', 'online', 'sketch', 'drawing', 'blueprints'],
    steps: [
      'On Home press **Smart Helpers settings**, or open **✨ Helpers** in the toolbar and choose **Settings…**.',
      '**Describe a project…** works offline: type "A bookshelf 30 inches wide and 4 feet tall" and it shows the closest template, with a button to start from it.',
      'The online helpers (**Photo → plan…** and **What wood is this?…**, and drafting designs no template covers) need your own key from console.anthropic.com. You pay Anthropic directly, a few cents a request.',
      'Type the key in **API key** and press **Save**. It is kept on this computer, encrypted with Windows\' own protection.',
      'A picture or text is only sent when you press a helper\'s button. **Remove the key** turns the online helpers off.',
      'To turn your own drawing into blueprints, draw it on paper with the sizes written on, photograph it, and in **Photo → plan…** choose **My drawing, with sizes written on it**. The blueprints open when the design is ready.'
    ],
    tip: 'The Kids\' Workshop has no online helpers. Hands-free clapping in Shop Mode and tracing a photo work without a key.',
    labels: ['Smart Helpers settings', '✨ Helpers', 'Settings…', 'Describe a project…', 'Photo → plan…', 'What wood is this?…', 'API key', 'Save', 'Remove the key', 'My drawing, with sizes written on it']
  },
  {
    id: 'design-chat', group: 'Saving and sharing', title: 'How do I design by chatting?',
    summary: 'Type what to make or change, and the 3D design changes as you go. Works offline for everyday changes.',
    keywords: ['chat', 'design chat', 'talk', 'words', 'change', 'bigger', 'taller', 'wider', 'shelf', 'walnut', 'ai', 'helper'],
    steps: [
      'Press **💬 Chat to design it** on the start screen, or open **✨ Helpers** and choose **💬 Design chat**.',
      'Say what to make: "A bookshelf 30 wide and 4 feet tall with 3 shelves". Then change it: "make it 36 wide", "6 inches taller", "add a shelf", "no back", "make it walnut".',
      'Change one part by its name: "make the top 1 inch thick", "move the shelf up 2 inches", "remove the back", "rename the top to Cap".',
      'Each message is one step: press **Undo this** (or Undo in the toolbar) to take it back. Ask "what is it?" for the size and parts.',
      'With an API key, anything the chat doesn\'t understand goes to the online helper, which can add parts and answer questions about the design.'
    ],
    tip: 'Changing a single part turns a template into plain parts, so its size settings go away. "Make it 40 wide" still stretches the whole piece.',
    labels: ['💬 Chat to design it', '✨ Helpers', '💬 Design chat', 'Undo this']
  },
  {
    id: 'drawing-to-project', group: 'Saving and sharing', title: 'How do I turn a drawing into a project with blueprints?',
    summary: 'Sketch the front of a piece on the Front plane in Custom; the app makes each board a part, builds it in 3D and opens the blueprints.',
    keywords: ['draw', 'drawing', 'sketch', 'lines', 'shapes', 'blueprints', 'front view', 'fusion', 'make a project', 'convert'],
    steps: [
      'In **Design**, press **Draw in 3D** and choose **Front** under **Sketch on**.',
      'Draw the front of the piece with **Line** (clicks chain; type 30@90 for 30" straight up; Esc ends the chain), or with **Rectangle** and press **Keep as sketch** to leave each one on the plane.',
      'Draw it either way: plain lines (every line becomes a board, laid inside the outline) or boards at their real thickness as thin rectangles.',
      'Press **Turn sketch into a project…**. Check the parts, type the depth front to back, and choose what each bigger rectangle is: an opening, a door or a back.',
      'Press **Make the project**. The parts appear in 3D with the blueprints open. The sketch stays on the Front plane: change it and make it again.'
    ],
    tip: 'Only level and upright straight lines count. For a curved part, draw an Outline with an Arc and pull it into a solid.',
    labels: ['Design', 'Draw in 3D', 'Front', 'Sketch on', 'Line', 'Rectangle', 'Keep as sketch', 'Turn sketch into a project…', 'Make the project']
  },
  {
    id: 'tree-id', group: 'Saving and sharing', title: 'How do I find out what tree or wood I have?',
    summary: 'Answer a few questions about the leaves and bark, or the end grain of a board. Add photos for the online helper.',
    keywords: ['tree', 'identify', 'species', 'leaf', 'leaves', 'bark', 'end grain', 'pores', 'camera', 'photo', 'what wood', 'log'],
    steps: [
      'Press **Tree & Wood ID** on the start screen, or open the Library and choose **Tree & wood ID**.',
      'Choose **🌳 A standing tree** or **🪵 A board or log**, then answer the question shown. The next question is always the one that narrows it down most; press **I can\'t tell, skip it** when you aren\'t sure.',
      'The list on the right keeps only the woods that fit. Press **How to be sure** on one for the tell-tale sign and its Library page.',
      'With an API key, add up to three photos (📷 Take opens a phone\'s camera) and press **Ask the online helper**.'
    ],
    tip: 'Leaves and fruit tell trees apart best; bark alone is often a guess. For a board, pare the end grain clean with a sharp knife and look with a 10× magnifier.',
    labels: ['Tree & Wood ID', 'Tree & wood ID', '🌳 A standing tree', '🪵 A board or log', "I can't tell, skip it", 'How to be sure', 'Ask the online helper']
  }
]
