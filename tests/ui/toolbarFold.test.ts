// Fitting the Master Shop toolbar on one row: least-used entries fold into their group's "⋯" menu first.
import { expect, test } from 'vitest'
import { entryKey, TOOLBAR_FOLD_ORDER, TOOLBAR_LAYOUT } from '../../src/ui/commands'
import { foldToFit } from '../../src/ui/designer/Toolbar'

const keys = TOOLBAR_LAYOUT.flatMap(s => s.entries.map(entryKey))
const width = () => 60

test('every entry in the fold order is on the toolbar', () => {
  for (const k of TOOLBAR_FOLD_ORDER) expect(keys).toContain(k)
})

test('nothing folds when everything fits', () => {
  expect(foldToFit(TOOLBAR_LAYOUT, width, 20, 10_000).size).toBe(0)
})

test('folds in order, only as much as needed, and the more room the fewer folds', () => {
  const at = (room: number) => foldToFit(TOOLBAR_LAYOUT, width, 20, room)
  const narrow = at(1000), wide = at(1800)
  expect(narrow.size).toBeGreaterThan(wide.size)
  expect(wide.size).toBeGreaterThan(0)
  // The folded set is always the start of the fold order.
  for (const set of [narrow, wide]) expect([...set]).toEqual(TOOLBAR_FOLD_ORDER.slice(0, set.size))
  // Save, Undo, Add board and the Output buttons never fold.
  for (const k of ['save', 'undo', 'add-board', 'cut-list', 'drawings', 'shop-mode']) expect(at(0).has(k)).toBe(false)
})
