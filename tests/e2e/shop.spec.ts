import { expect, test, type Page } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { enterMasterShop, kill, launch, newDirs, startTemplate } from './helpers'

const SHOTS = process.env.AA_SHOTS
const shot = async (win: Page, name: string) => { if (SHOTS) await win.screenshot({ path: `${SHOTS}/${name}.png` }) }
// A 1×1 PNG (any picture will do; it is drawn square).
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
function picture(dir: string) {
  const f = join(dir, 'chair.png')
  writeFileSync(f, PNG)
  return f
}

test('1. Shop Mode on a bookshelf: step through with the keyboard, tick a step, exit; the tick is kept', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    await win.getByRole('button', { name: 'Bookshelf', exact: true }).click()
    await win.getByRole('button', { name: '🪚 Shop Mode' }).click()
    const shop = win.getByRole('dialog', { name: 'Shop Mode' })
    await expect(shop.getByTestId('step-title')).toHaveText('Cut the parts')
    await expect(shop.getByTestId('step-count')).toHaveText(/^Step 1 of \d+$/)
    await shot(win, 'shop-cut')
    await win.keyboard.press('ArrowRight')
    await expect(shop.getByTestId('step-title')).toHaveText(/^Cut the dado in Side$/)
    await expect(shop.getByTestId('step-text')).toContainText('1/4" deep')
    await shop.getByRole('checkbox').check()
    await shot(win, 'shop-dado')
    await win.keyboard.press('PageDown')
    await expect(shop.getByTestId('step-count')).toHaveText(/^Step 3 of/)
    await win.keyboard.press('Escape')
    await expect(shop).toHaveCount(0)
    await win.getByRole('button', { name: '🪚 Shop Mode' }).click()
    await win.keyboard.press('ArrowRight')
    await expect(shop.getByRole('checkbox')).toBeChecked()
    await win.keyboard.press('Escape')
  } finally {
    kill(app)
  }
})

test('2. a reference picture in 3D: add it, scale it from two points', async () => {
  const dirs = newDirs()
  const { app, win } = await launch(dirs)
  try {
    await enterMasterShop(win)
    await startTemplate(win, 'Box')
    await win.getByRole('button', { name: 'New ▾' }).click()
    await win.getByRole('menuitem', { name: 'Blank project' }).click()
    await win.getByRole('button', { name: '🖼 Pictures' }).click()
    const panel = win.getByRole('region', { name: 'Pictures' })
    await panel.getByLabel('Add picture').setInputFiles(picture(dirs.docs))
    const row = panel.getByRole('listitem', { name: 'Picture chair' })
    await expect(row).toContainText('24" × 24"')
    await win.getByRole('button', { name: 'Front', exact: true }).click()
    await row.getByRole('button', { name: 'Scale from two points' }).click()
    // Front view of an empty design looks at the middle of a 24" cube: the picture's middle row is the canvas's middle.
    const c = (await win.getByTestId('scene').boundingBox())!
    const zoom = Math.min(c.width, c.height) / (24 * 1.4)
    // The view may still be settling on a slow machine: click again until the point is taken.
    await expect(async () => {
      await win.mouse.click(c.x + c.width / 2 - 6 * zoom, c.y + c.height / 2)
      await expect(row.getByRole('status')).toContainText('the second point', { timeout: 500 })
    }).toPass({ timeout: 10_000 })
    await win.mouse.click(c.x + c.width / 2 + 6 * zoom, c.y + c.height / 2)
    await row.getByLabel('Real distance').fill('36')
    await row.getByRole('button', { name: 'Scale', exact: true }).click()
    // Clicked by pixel, so within a fraction of an inch of 72".
    await expect(row).toContainText(/(71\.[5-9]\d*|72(\.[0-4]\d*)?)" × /)
    await shot(win, 'reference-3d')
  } finally {
    kill(app)
  }
})
