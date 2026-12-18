import { expect, test } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs } from './helpers'

test('toolbar is grouped File, Create, Modify, Joinery, Inspect, Output with tooltips and shortcut hints', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    const toolbar = win.getByRole('navigation', { name: 'Toolbar', exact: true })
    const groups = toolbar.getByRole('group')
    await expect(groups).toHaveCount(6)
    for (const [i, name] of ['File', 'Create', 'Modify', 'Joinery', 'Inspect', 'Output'].entries()) {
      await expect(groups.nth(i)).toHaveAttribute('aria-label', name)
    }
    const place = async (name: string, group: string) =>
      expect(toolbar.getByRole('group', { name: group, exact: true }).getByRole('button', { name, exact: true })).toHaveCount(1)
    await place('Save', 'File')
    await place('Add board', 'Create')
    await place('Duplicate', 'Modify')
    await place('Suggest joints…', 'Joinery')
    await place('Measure', 'Inspect')
    await place('Cut List', 'Output')
    await expect(toolbar.getByRole('button', { name: 'Save', exact: true })).toHaveAttribute('title', 'Save the project (Ctrl+S)')
    await expect(toolbar.getByRole('button', { name: 'Undo', exact: true })).toHaveAttribute('title', 'Undo the last change (Ctrl+Z)')
    await expect(toolbar.getByRole('button', { name: 'Cabinet ▾', exact: true })).toHaveAttribute('title', /cases/)
    // The workspace bar already goes Home and to My Plans, so the toolbar does not repeat them.
    await expect(toolbar.getByRole('button', { name: /Home/ })).toHaveCount(0)
    await expect(toolbar.getByRole('button', { name: /My Plans/ })).toHaveCount(0)
  } finally { kill(app) }
})

test('the toolbar stays on one row: less-used tools fold into each group\'s ⋯ menu, and come back when there is room', async () => {
  const { app, win } = await launch(newDirs())
  const size = (w: number) => app.evaluate(({ BrowserWindow }, w) => { BrowserWindow.getAllWindows()[0].setContentSize(w, 800) }, w)
  try {
    await enterMasterShop(win)
    const toolbar = win.getByRole('navigation', { name: 'Toolbar', exact: true })
    const rowHeight = async () => (await toolbar.boundingBox())!.height
    const shown: number[] = []
    for (const w of [1024, 1280, 1400]) {
      await size(w)
      await expect.poll(async () => (await toolbar.boundingBox())!.width).toBe(w)
      // One row of buttons with the group names under it (about 50 px); a wrapped toolbar is twice that or more.
      await expect.poll(rowHeight).toBeLessThan(70)
      shown.push(await toolbar.getByRole('button').count())
    }
    // A wider window shows more of the tools on the row.
    expect(shown[0]).toBeLessThanOrEqual(shown[1])
    expect(shown[1]).toBeLessThanOrEqual(shown[2])
    expect(shown[0]).toBeLessThan(shown[2])
    await size(1280)
    await expect.poll(rowHeight).toBeLessThan(70)
    // Folded tools are a click away, under the group's ⋯, and work from there.
    await expect(toolbar.getByRole('button', { name: 'Finish', exact: true })).toHaveCount(0)
    const more = toolbar.getByRole('button', { name: 'More Modify', exact: true })
    await expect(more).toHaveAttribute('title', 'More Modify commands')
    await more.click()
    await win.getByRole('menuitem', { name: 'Finish', exact: true }).click()
    await expect(win.getByRole('menu')).toHaveCount(0)
  } finally { kill(app) }
})

test('the command palette offers toolbar commands under the same names and runs them', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    await win.getByRole('button', { name: 'New ▾' }).click()
    await win.getByRole('menuitem', { name: 'Blank project' }).click()
    const key = process.platform === 'darwin' ? 'Meta+k' : 'Control+k'
    const palette = win.getByRole('dialog', { name: 'Find a command', exact: true })
    const search = palette.getByRole('combobox', { name: 'Search commands' })
    await win.keyboard.press(key)
    await search.fill('mirror')
    await expect(palette.getByRole('option', { name: 'Mirror across X' })).toBeVisible()
    await search.fill('joint')
    await expect(palette.getByRole('option', { name: 'Open joint designer' })).toBeVisible()
    await search.fill('add board')
    await search.press('Enter')
    await expect(palette).toBeHidden()
    await expect(win.getByRole('list', { name: 'Parts' }).getByRole('listitem')).toHaveCount(1)
    // "Go to" screens are in the palette too.
    await win.keyboard.press(key)
    await search.fill('go to dashboard')
    await search.press('Enter')
    await expect(win.getByRole('heading', { name: 'Workshop resources', exact: true })).toBeVisible()
  } finally { kill(app) }
})
