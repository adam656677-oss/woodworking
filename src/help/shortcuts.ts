// The one list of keyboard (and mouse) shortcuts the Help window shows.
//
// The handlers themselves stay where they are in the app. Every entry here says which file handles it and a piece
// of text that must be in that file (`handlers`); tests/help/shortcuts.test.ts checks those pieces are still there,
// and that no file with a keyboard handler is missing from this list. If you change a key in the app, change it
// here too; if you add a key handler, add it here.

export const AREAS = ['Everywhere', 'Design screen', '3D view and parts list', 'Block Builder', 'Shop Mode', 'Menus, panels and boxes'] as const
export type Area = typeof AREAS[number]

export type Shortcut = {
  id: string
  /** The keys as shown. More than one means any of them works. */
  keys: string[]
  /** What it does, in plain words. */
  does: string
  area: Area
  /** True when it also works in the kids' Simple Designer. */
  kids?: boolean
  /** The files that handle it, and text each must contain. */
  handlers: { file: string; has: string[] }[]
}

const D = 'src/ui/designer/Designer.tsx'


export const SHORTCUTS: Shortcut[] = [
  { id: 'calc-search', keys: ['Enter'], does: 'In the calculator search box, open the best match.', area: 'Menus, panels and boxes',
    handlers: [{ file: 'src/tools/ui/CalcHub.tsx', has: ["e.key === 'Enter'"] }] },
  { id: 'help', keys: ['F1'], does: 'Open Help for the screen you are on.', area: 'Everywhere', kids: true,
    handlers: [{ file: 'src/help/ui/HelpHost.tsx', has: ["'F1'"] }] },
  { id: 'close-window', keys: ['Esc'], does: 'Close the window that is open (Help, Drawings, Build plan, Share, Smart Helpers, Sync devices, Save a picture).', area: 'Everywhere', kids: true,
    handlers: [
      { file: 'src/help/ui/HelpHost.tsx', has: ["'Escape'"] },
      { file: 'src/drawings/ui/DrawingsDialog.tsx', has: ["e.key === 'Escape'"] },
      { file: 'src/drawings/ui/BuildPlanAction.tsx', has: ["event.key === 'Escape'"] },
      { file: 'src/family/ui/ShareDialog.tsx', has: ["e.key === 'Escape'"] },
      { file: 'src/family/ui/BackupBar.tsx', has: ["e.key === 'Escape'"] },
      { file: 'src/smart/ui/SmartDialogs.tsx', has: ["e.key === 'Escape'"] },
      { file: 'src/sync/ui/SyncDialog.tsx', has: ["e.key === 'Escape'"] },
      { file: 'src/render/ui/RenderControls.tsx', has: ["e.key === 'Escape'"] }
    ] },

  { id: 'save', keys: ['Ctrl+S'], does: 'Save the project (Save As the first time).', area: 'Design screen', kids: true,
    handlers: [{ file: D, has: ["e.key.toLowerCase() === 's'", 's.save()'] }] },
  { id: 'blocks-turn', keys: ['R'], does: 'Turn the block you are putting down a quarter turn.', area: 'Block Builder', kids: true,
    handlers: [{ file: 'src/kids/blocks/ui/BlockBuilder.tsx', has: ["k === 'r'", 'builder.getState().turn()'] }] },
  { id: 'blocks-undo', keys: ['Ctrl+Z', 'Ctrl+Y'], does: 'Undo and redo blocks you put down, painted or erased.', area: 'Block Builder', kids: true,
    handlers: [{ file: 'src/kids/blocks/ui/BlockBuilder.tsx', has: ["k === 'z'", "k === 'y'", 'studio.getState().undo()', 'studio.getState().redo()'] }] },
  { id: 'undo', keys: ['Ctrl+Z'], does: 'Undo the last change.', area: 'Design screen', kids: true,
    handlers: [{ file: D, has: ["e.key.toLowerCase() === 'z'", 's.undo()'] }] },
  { id: 'redo', keys: ['Ctrl+Y', 'Ctrl+Shift+Z'], does: 'Redo what you just undid.', area: 'Design screen', kids: true,
    handlers: [{ file: D, has: ["e.key.toLowerCase() === 'y'", 's.redo()', 'e.shiftKey'] }] },
  { id: 'duplicate', keys: ['Ctrl+D'], does: 'Copy the selected parts.', area: 'Design screen', kids: true,
    handlers: [{ file: D, has: ["e.key.toLowerCase() === 'd'", 'duplicateSelection'] }] },
  { id: 'delete', keys: ['Delete'], does: 'Delete the selected parts.', area: 'Design screen', kids: true,
    handlers: [{ file: D, has: ["e.key === 'Delete'", 'deleteBoards'] }] },
  { id: 'cancel-tool', keys: ['Esc'], does: 'Stop measuring, or stop placing a note or picking points on a picture.', area: 'Design screen', kids: true,
    handlers: [{ file: D, has: ["e.key === 'Escape'", 'measuring: false'] }] },
  { id: 'model-cancel', keys: ['Esc'], does: 'In Custom modeling, drop the shape you are drawing (or the face you picked); press it again to put the tool down.', area: '3D view and parts list',
    handlers: [{ file: 'src/modeling/ui/ModelingBar.tsx', has: ["e.key === 'Escape'", 'cancelStep()'] }] },
  { id: 'model-tools', keys: ['L', 'R', 'C', 'A', 'P', 'F', 'M', 'Q', 'B', 'E', 'T'], does: 'In Custom modeling, pick a tool: Line, Rectangle, Circle, Arc, Push/Pull, Offset, Move, Rotate, Paint, Eraser or Tape (the same letters as SketchUp).', area: '3D view and parts list',
    handlers: [{ file: 'src/modeling/ui/ModelingBar.tsx', has: ["l: 'line', r: 'rect', c: 'circle', a: 'arc', p: 'pushpull', f: 'offset', m: 'move', q: 'rotate', b: 'paint', e: 'erase', t: 'tape'"] }] },
  { id: 'model-axis', keys: ['Right arrow', 'Left arrow', 'Up arrow', 'Down arrow', 'Shift (hold)'], does: 'In Custom modeling, lock drawing to an axis like SketchUp: Right for red (X), Left for green (Y), Up for blue (Z); the same arrow again, or Down, unlocks. Hold Shift to keep the axis the line is following.', area: '3D view and parts list',
    handlers: [{ file: 'src/modeling/ui/ModelingBar.tsx', has: ["ArrowRight: 'x', ArrowLeft: 'y', ArrowUp: 'z'", "e.key === 'ArrowDown'", "e.key === 'Shift'"] }] },
  { id: 'model-type', keys: ['0–9', '-', 'x', '@', ','], does: 'In Custom modeling, start typing a size (24 x 12, a radius, 11-3/4@90, 3,4 or a pull distance); it goes into the size box. Enter uses it.', area: '3D view and parts list',
    handlers: [{ file: 'src/modeling/ui/ModelingBar.tsx', has: ['input.current?.focus()'] }] },
  { id: 'palette', keys: ['Ctrl+K'], does: 'Open the command finder: type a few letters, then press Enter to run a command.', area: 'Design screen',
    handlers: [{ file: 'src/ui/designer/CommandPalette.tsx', has: ["event.key.toLowerCase() === 'k'", "event.key === 'Enter'"] }] },

  { id: 'click-part', keys: ['Click'], does: 'Pick a part. Click empty space to pick nothing.', area: '3D view and parts list',
    handlers: [{ file: 'src/ui/three/Scene.tsx', has: ['select(multi', 'onPointerMissed'] }] },
  { id: 'multi-select', keys: ['Ctrl+click', 'Shift+click'], does: 'Add a part to the selection, or take it out again (in the 3D view).', area: '3D view and parts list', kids: true,
    handlers: [{ file: 'src/ui/three/Scene.tsx', has: ['e.nativeEvent.ctrlKey', 'e.nativeEvent.shiftKey'] }] },
  { id: 'list-range', keys: ['Shift+click'], does: 'In the parts list, pick every part from the last one you clicked to this one.', area: '3D view and parts list',
    handlers: [{ file: 'src/ui/designer/PartsList.tsx', has: ['e.shiftKey && anchor'] }] },
  { id: 'list-add', keys: ['Ctrl+click'], does: 'In the parts list, add a part to the selection or take it out.', area: '3D view and parts list',
    handlers: [{ file: 'src/ui/designer/PartsList.tsx', has: ['e.ctrlKey || e.metaKey'] }] },
  { id: 'rename-part', keys: ['Double-click'], does: 'In the parts list, rename a part. Enter keeps the name; Esc leaves it as it was.', area: '3D view and parts list',
    handlers: [{ file: 'src/ui/designer/PartsList.tsx', has: ['onDoubleClick={() => setEditing(b.id)}', "e.key === 'Enter'", "e.key === 'Escape'"] }] },
  { id: 'move-snap-off', keys: ['Alt (hold)'], does: 'While dragging a part by its arrows, turn snapping off for as long as you hold it.', area: '3D view and parts list', kids: true,
    handlers: [{ file: 'src/ui/three/MoveGizmo.tsx', has: ["e.key === 'Alt'", "window.addEventListener('keydown', down)"] }] },
  { id: 'orbit', keys: ['Drag', 'Right-drag', 'Wheel'], does: 'Drag to turn the 3D view, right-drag to slide it, wheel to zoom. Front, Side and Top views zoom and slide but do not turn.', area: '3D view and parts list',
    handlers: [{ file: 'src/ui/three/ViewControls.tsx', has: ['<OrbitControls', "enableRotate={view === '3d'}"] }] },


  { id: 'shop-next', keys: ['Right arrow', 'Page Down', 'Space'], does: 'Go to the next step.', area: 'Shop Mode',
    handlers: [{ file: 'src/shop/ui/ShopMode.tsx', has: ["['ArrowRight', 'PageDown', ' ']"] }] },
  { id: 'shop-back', keys: ['Left arrow', 'Page Up'], does: 'Go back a step.', area: 'Shop Mode',
    handlers: [{ file: 'src/shop/ui/ShopMode.tsx', has: ["['ArrowLeft', 'PageUp']"] }] },
  { id: 'shop-done', keys: ['D'], does: 'Tick the step as done, or take the tick off.', area: 'Shop Mode',
    handlers: [{ file: 'src/shop/ui/ShopMode.tsx', has: ["e.key.toLowerCase() === 'd'", 'toggleDone'] }] },
  { id: 'shop-exit', keys: ['Esc'], does: 'Leave Shop Mode (the ticks and times are kept with the project).', area: 'Shop Mode',
    handlers: [{ file: 'src/shop/ui/ShopMode.tsx', has: ["e.key === 'Escape') exit()"] }] },
  { id: 'shop-save', keys: ['Ctrl+S'], does: 'Save the project. Every other key stays in Shop Mode.', area: 'Shop Mode',
    handlers: [{ file: 'src/shop/ui/ShopMode.tsx', has: ["e.key.toLowerCase() === 's'"] }] },

  { id: 'menu-keys', keys: ['Up arrow', 'Down arrow', 'Home', 'End', 'Esc'], does: 'In an open toolbar menu: move between items, jump to the first or last, or close it.', area: 'Menus, panels and boxes',
    handlers: [{ file: 'src/ui/common/ToolbarMenu.tsx', has: ["'ArrowDown'", "'Home'", "event.key === 'Escape'"] }] },
  { id: 'palette-keys', keys: ['Up arrow', 'Down arrow', 'Enter', 'Esc'], does: 'In the command finder: move through the list, run the highlighted command, or close it.', area: 'Menus, panels and boxes',
    handlers: [{ file: 'src/ui/designer/CommandPalette.tsx', has: ["event.key === 'ArrowDown' || event.key === 'ArrowUp'", "event.key === 'Enter'"] }] },
  { id: 'inspector-tabs', keys: ['Left arrow', 'Right arrow', 'Home', 'End'], does: 'With a tab selected (Properties, Template, References, Checks): move to the next or earlier tab.', area: 'Menus, panels and boxes',
    handlers: [{ file: 'src/ui/designer/InspectorTabs.tsx', has: ["e.key === 'ArrowRight'", "e.key === 'ArrowLeft'", "e.key === 'Home'"] }] },
  { id: 'resize-panel', keys: ['Left arrow', 'Right arrow', 'Shift+arrow', 'Home', 'End'], does: 'With a panel edge selected: make the panel narrower or wider (Shift for bigger steps), or smallest and largest.', area: 'Menus, panels and boxes',
    handlers: [{ file: 'src/ui/designer/WorkspacePanel.tsx', has: ["e.key === 'Home' || e.key === 'End'", 'e.shiftKey ? 40 : 10'] }] },
  { id: 'box-enter', keys: ['Enter'], does: 'In a size or name box: use what you typed.', area: 'Menus, panels and boxes',
    handlers: [
      { file: 'src/ui/designer/InchInput.tsx', has: ["e.key === 'Enter'"] },
      { file: 'src/ui/common/NumberInput.tsx', has: ["e.key !== 'Enter'"] },
      { file: 'src/formulas/ui/FormulaInput.tsx', has: ["e.key === 'Enter'"] },
      { file: 'src/formulas/ui/SizesTab.tsx', has: ["x.key === 'Enter'"] },
      { file: 'src/assemblies/ui/GroupPanel.tsx', has: ["e.key === 'Enter'"] },
      { file: 'src/cabinet/ui/HardwareList.tsx', has: ["e.key === 'Enter'"] },
      { file: 'src/checks/ui/ChecksPanel.tsx', has: ["e.key === 'Enter'"] },
      { file: 'src/optimize/ui/LayoutTab.tsx', has: ["e.key === 'Enter'"] },
      { file: 'src/shop/ui/PicturesPanel.tsx', has: ["e.key === 'Enter'"] }
    ] },
  { id: 'box-esc', keys: ['Esc'], does: 'In a size box: put back the size it had before you typed.', area: 'Menus, panels and boxes',
    handlers: [
      { file: 'src/ui/designer/InchInput.tsx', has: ["e.key === 'Escape'"] },
      { file: 'src/ui/common/NumberInput.tsx', has: ["e.key === 'Escape'"] },
      { file: 'src/formulas/ui/FormulaInput.tsx', has: ["e.key === 'Escape'"] }
    ] }
]

/**
 * Files that listen for keys but are deliberately not a separate row above, and why.
 * (A new file with a key handler has to be added to SHORTCUTS or here, or the shortcuts test fails.)
 */
export const KEY_FILES_NOT_LISTED: Record<string, string> = {}

export function shortcutsByArea(list: Shortcut[] = SHORTCUTS): { area: Area; items: Shortcut[] }[] {
  return AREAS.map(area => ({ area, items: list.filter(s => s.area === area) })).filter(g => g.items.length > 0)
}

/** Shortcuts matching every word typed (keys, what it does, or where). */
export function searchShortcuts(query: string, list: Shortcut[] = SHORTCUTS): Shortcut[] {
  const terms = query.toLowerCase().split(/[^\p{L}\p{N}+]+/u).filter(Boolean)
  if (!terms.length) return list
  return list.filter(s => {
    const words = `${s.keys.join(' ')} ${s.does} ${s.area}`.toLowerCase().split(/[^\p{L}\p{N}+]+/u).filter(Boolean)
    return terms.every(t => words.some(w => w.startsWith(t)))
  })
}
