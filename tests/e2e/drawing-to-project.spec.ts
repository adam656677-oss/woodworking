import { expect, test, type Page } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs } from './helpers'
import { clickSheet, pointAt, sheetBox, typeSize } from './drawHelpers'

const SHOTS = process.env.AA_SHOTS
const shot = async (win: Page, name: string) => { if (SHOTS) await win.screenshot({ path: `${SHOTS}/${name}.png` }) }

test('a drawing of lines becomes a project in 3D with its blueprints', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    const tools = win.getByRole('region', { name: 'Design tools' })
    await tools.getByRole('button', { name: 'Sketch', exact: true }).click()
    await expect(win.getByTestId('drawing-sheet')).toBeVisible()
    await win.getByRole('textbox', { name: 'Drawing name' }).fill('Hall shelf')
    const b0 = await sheetBox(win)
    await win.mouse.move(b0.x + 300, b0.y + 300)
    await win.mouse.wheel(0, 400)

    // The outline: 24" wide, 30" tall.
    await win.getByRole('button', { name: 'Line', exact: true }).click()
    await clickSheet(win, 120, Math.min(560, b0.height - 60)) // near the bottom of the sheet, whatever the window size
    for (const t of ['30@90', '24@0', '30@-90', '24@180']) {
      const b = await sheetBox(win)
      await win.mouse.move(b.x + 500, b.y + 300)
      await typeSize(win, t)
    }
    await win.keyboard.press('Escape')
    await expect(win.locator('path[data-kind="line"]')).toHaveCount(4)

    // A shelf line across the middle, from the left side to the right.
    const ids = await win.locator('circle[data-point]').evaluateAll(cs => cs.map(c => c.getAttribute('data-point')!))
    const pts = await Promise.all(ids.map(id => pointAt(win, id)))
    const left = Math.min(...pts.map(p => p.x)), right = Math.max(...pts.map(p => p.x))
    const top = Math.min(...pts.map(p => p.y)), bottom = Math.max(...pts.map(p => p.y))
    const mid = (top + bottom) / 2
    await win.getByRole('button', { name: 'Line', exact: true }).click()
    await clickSheet(win, left, mid)
    await clickSheet(win, right, mid)
    await win.keyboard.press('Escape')
    await expect(win.locator('path[data-kind="line"]')).toHaveCount(5)

    await shot(win, 'drawing-to-project-button')
    await win.getByRole('button', { name: '📐 Turn my drawing into a project…' }).click()
    const d = win.getByRole('dialog', { name: 'Turn your drawing into a project' })
    const table = d.getByRole('table', { name: 'Parts from your drawing' })
    for (const n of ['Top', 'Side', 'Side 2', 'Shelf', 'Bottom']) await expect(table.getByRole('cell', { name: n, exact: true })).toBeVisible()
    await expect(table).toContainText('22-1/2" wide') // top and shelf fit between the sides
    await d.getByLabel('Depth').fill('11-1/4')
    await shot(win, 'drawing-to-project-dialog')
    await d.getByRole('button', { name: 'Make the project' }).click()

    const drawings = win.getByRole('dialog', { name: 'Drawings' })
    await expect(drawings).toBeVisible()
    await shot(win, 'drawing-to-project-blueprints')
    await drawings.getByRole('button', { name: 'Close' }).click()
    const parts = win.getByRole('list', { name: 'Parts', exact: true })
    await expect(parts.getByRole('listitem')).toHaveCount(5)
    await expect(parts).toContainText('Shelf')
    await shot(win, 'drawing-to-project-3d')

    // The drawing came along, so it can be changed and made again.
    await tools.getByRole('button', { name: 'Sketch', exact: true }).click()
    await expect(win.getByRole('textbox', { name: 'Drawing name' })).toHaveValue('Hall shelf')
    await expect(win.locator('path[data-kind="line"]')).toHaveCount(5)
  } finally { kill(app) }
})
