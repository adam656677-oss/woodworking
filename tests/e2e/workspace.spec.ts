import { expect, test as base, type ElectronApplication, type Page } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs, openKidsWood, startTemplate, tool } from './helpers'

const test = base.extend<{ workspace: { app: ElectronApplication; win: Page } }>({
  workspace: async ({}, use) => {
    const session = await launch(newDirs())
    try { await use(session) } finally { kill(session.app) }
  }
})

test('the start screen splits kids and grown-ups, and each side opens its own space', async () => {
  const dirs = newDirs()
  const { app, win } = await launch(dirs, { atStart: true })
  try {
    await expect(win.getByRole('heading', { name: "Kids' Workshop", exact: true })).toBeVisible()
    await expect(win.getByRole('heading', { name: 'Master Shop', exact: true })).toBeVisible()
    await expect(win.getByRole('navigation', { name: 'Workspace', exact: true })).toHaveCount(0)
    await win.getByRole('button', { name: "Enter the Kids' Workshop", exact: true }).click()
    await expect(win.getByRole('button', { name: 'My Path' })).toBeVisible()
    await win.getByRole('button', { name: '← Home' }).click()
    await win.getByRole('button', { name: 'Enter Master Shop', exact: true }).click()
    await expect(win.getByRole('heading', { name: 'Courses', exact: true })).toBeVisible()
    // The logo in the workspace bar goes back to the split screen.
    await win.getByRole('button', { name: 'Back to the first screen' }).click()
    await expect(win.getByRole('button', { name: 'Enter Master Shop', exact: true })).toBeVisible()
  } finally { kill(app) }
})

test('Design asks only how to start: from scratch, custom, or a plan', async ({ workspace: { win } }) => {
  await enterMasterShop(win)
  for (const name of ['Start from scratch', 'Custom', 'Start with a plan']) await expect(win.getByRole('heading', { name, exact: true })).toBeVisible()
  await win.getByRole('group', { name: 'Shapes' }).getByRole('button', { name: 'Bookshelf', exact: true }).click()
  await expect(win.getByRole('heading', { name: 'How do you want to start?' })).toHaveCount(0)
})

test('dashboard preserves workshop entry points and backup area', async ({ workspace: { win } }) => {
  await expect(win.getByRole('heading', { name: 'Courses', exact: true })).toBeVisible()
  await expect(win.getByRole('heading', { name: 'Workshop resources' })).toBeVisible()
  for (const name of ['Master Shop', "Kids' Workshop", 'Finishing School', 'Shop Tools', 'Smart Helpers settings']) {
    await expect(win.getByRole('button', { name, exact: true })).toBeVisible()
  }
  await expect(win.locator('footer')).toBeVisible()
})

test('adult panels collapse, restore, and resize using the keyboard', async ({ workspace: { win } }) => {
  await enterMasterShop(win)
  // An empty design shows only the ways to start, so the panels come up with the first shape.
  await expect(win.getByRole('complementary', { name: 'Parts', exact: true })).toHaveCount(0)
  await startTemplate(win, 'Bookshelf')
  const parts = win.getByRole('complementary', { name: 'Parts', exact: true })
  const resize = win.getByRole('separator', { name: 'Resize Parts' })
  await expect(resize).toHaveAttribute('aria-valuenow', '240')
  await resize.focus()
  await resize.press('ArrowRight')
  await expect(resize).toHaveAttribute('aria-valuenow', '250')
  await resize.press('Home')
  await expect(resize).toHaveAttribute('aria-valuenow', '200')
  await parts.getByRole('button', { name: 'Collapse Parts' }).click()
  await expect(resize).toBeHidden()
  await parts.getByRole('button', { name: 'Expand Parts' }).click()
  await expect(resize).toBeVisible()
  await expect(resize).toHaveAttribute('aria-valuenow', '200')
})

test('Inspector keyboard navigation and toolbar requests expose their controls', async ({ workspace: { win } }) => {
  await enterMasterShop(win)
  await win.getByRole('button', { name: 'Add board' }).click()
  const inspector = win.getByRole('complementary', { name: 'Inspector', exact: true })
  const properties = inspector.getByRole('tab', { name: 'Properties', exact: true })
  await properties.focus()
  await properties.press('ArrowRight')
  await expect(inspector.getByRole('tab', { name: 'Template', exact: true })).toBeFocused()
  await expect(inspector.getByRole('tabpanel')).toContainText('This project has no live template')
  await tool(win, 'Checks ▾')
  await win.getByRole('menuitem', { name: 'Interference', exact: true }).click()
  await expect(inspector.getByRole('tab', { name: 'Checks', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(inspector.getByRole('button', { name: 'Check for interference' })).toBeVisible()
  await inspector.getByRole('tab', { name: 'References', exact: true }).click()
  await expect(inspector.getByRole('region', { name: 'Pictures', exact: true })).toBeVisible()
})

test('command palette searches, executes, and closes with Escape', async ({ workspace: { win } }) => {
  await enterMasterShop(win)
  const shortcut = process.platform === 'darwin' ? 'Meta+k' : 'Control+k'
  await win.keyboard.press(shortcut)
  const palette = win.getByRole('dialog', { name: 'Find a command', exact: true })
  const search = palette.getByRole('combobox', { name: 'Search commands' })
  await expect(search).toBeFocused()
  await search.fill('camera')
  await expect(palette.getByRole('option')).toHaveCount(6) // five view commands and Tree & wood ID
  await search.fill('no-such-workspace-command')
  await expect(palette.getByRole('status')).toHaveText('No matching commands.')
  await search.fill('reference pictures')
  await search.press('Enter')
  await expect(palette).toBeHidden()
  await expect(win.getByRole('region', { name: 'Pictures', exact: true })).toBeVisible()
  await win.keyboard.press(shortcut)
  await expect(search).toBeFocused()
  await search.press('Escape')
  await expect(palette).toBeHidden()
})

test('command palette does not open above an existing modal', async ({ workspace: { win } }) => {
  await enterMasterShop(win)
  await win.getByRole('button', { name: 'Cut List', exact: true }).click()
  const cuts = win.getByRole('dialog', { name: 'Cut list', exact: true })
  await expect(cuts).toBeVisible()
  await win.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k')
  await expect(win.getByRole('dialog', { name: 'Find a command', exact: true })).toBeHidden()
  await expect(cuts).toBeVisible()
})

test('children do not receive the adult palette or Inspector tabs', async ({ workspace: { win } }) => {
  await openKidsWood(win)
  await expect(win.getByRole('button', { name: 'Add board', exact: true })).toBeVisible()
  await expect(win.getByRole('button', { name: /Commands ·/ })).toHaveCount(0)
  await expect(win.getByRole('tablist', { name: 'Inspector sections', exact: true })).toHaveCount(0)
})
