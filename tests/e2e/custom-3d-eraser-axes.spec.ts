import { expect, test, type Page } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs } from './helpers'

const bar = (win: Page) => win.getByRole('toolbar', { name: 'Custom modeling' })
const hintOf = (win: Page) => bar(win).getByRole('status', { name: 'Modeling hint' })
async function at(win: Page, fx: number, fy: number) {
  const box = (await win.getByTestId('scene').boundingBox())!
  return { x: box.x + box.width * fx, y: box.y + box.height * fy }
}
// Clicks stay above the middle: in a small window the Tip card covers the lower part of the view.
async function clickScene(win: Page, fx: number, fy: number) {
  const p = await at(win, fx, fy)
  await win.mouse.move(p.x, p.y)
  await win.mouse.click(p.x, p.y)
}
async function typeSize(win: Page, text: string) {
  const input = bar(win).getByRole('textbox')
  await input.fill(text)
  await input.press('Enter')
}
const pick = (win: Page, name: string) => bar(win).getByRole('button', { name, exact: true }).click()

async function startDrawing(win: Page) {
  await win.getByRole('button', { name: 'Start drawing', exact: true }).click()
  await expect(bar(win)).toBeVisible()
  // The 3D view has just been put up; it takes clicks once it has its size and camera.
  await win.waitForTimeout(800)
}

test('Eraser: a click removes a drawn line, and a part right after it is drawn', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    await startDrawing(win)
    const hint = hintOf(win)
    await pick(win, 'Line')
    await clickScene(win, 0.4, 0.5)
    await clickScene(win, 0.6, 0.5)
    await expect(hint).toContainText('Line added')
    await pick(win, 'Eraser')
    await clickScene(win, 0.5, 0.5)
    await expect(hint).toContainText('Line erased')

    // A new part is selected as soon as it is made; its move arrows must not take the eraser's click.
    await pick(win, 'Rectangle')
    await clickScene(win, 0.5, 0.5)
    await typeSize(win, '30 x 30')
    await typeSize(win, '3/4')
    const parts = win.getByRole('list', { name: 'Parts', exact: true })
    await expect(parts).toContainText('Part 1')
    await win.waitForTimeout(800)
    // The size box still has the keyboard; E picks the Eraser all the same.
    await win.keyboard.press('e')
    await expect(bar(win).getByRole('button', { name: 'Eraser', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await win.screenshot({ path: 'test-results/eraser-part.png' })
    await clickScene(win, 0.5, 0.5)
    await expect(hint).toContainText('Part 1 erased')
  } finally { kill(app) }
})

test('Eraser: a drag rubs out every line it crosses in one step', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    await startDrawing(win)
    const hint = hintOf(win)
    await pick(win, 'Line')
    for (const y of [0.43, 0.5]) {
      await clickScene(win, 0.4, y)
      await clickScene(win, 0.6, y)
      await expect(hint).toContainText('Line added')
      await win.keyboard.press('Escape')
    }
    await pick(win, 'Eraser')
    const a = await at(win, 0.5, 0.4), b = await at(win, 0.5, 0.53)
    await win.mouse.move(a.x, a.y)
    await win.mouse.down()
    await win.mouse.move(b.x, b.y, { steps: 3 })
    await win.screenshot({ path: 'test-results/eraser-drag.png' })
    await win.mouse.up()
    await expect(hint).toContainText('2 lines erased')
    // The drag did not turn the view: after Undo a line is still where it was drawn.
    await win.getByRole('navigation', { name: 'Toolbar' }).getByRole('button', { name: 'Undo', exact: true }).click()
    await clickScene(win, 0.5, 0.5)
    await expect(hint).toContainText('Line erased')
  } finally { kill(app) }
})

test('Axes: lines show their axis colour, and arrow keys, Shift and the X Y Z buttons lock one', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    await startDrawing(win)
    const hint = hintOf(win), label = win.getByTestId('axis-label')
    const lock = (name: string) => bar(win).getByRole('group', { name: 'Lock axis' }).getByRole('button', { name, exact: true })
    await pick(win, 'Line')
    await clickScene(win, 0.45, 0.52)
    // Straight up on the screen follows the blue axis without a lock.
    const up = await at(win, 0.45, 0.4)
    await win.mouse.move(up.x + 2, up.y)
    await expect(label).toHaveText('Blue axis (Z)')
    await win.screenshot({ path: 'test-results/axis-blue.png' })
    // Shift keeps it while held.
    await win.keyboard.down('Shift')
    await expect(lock('Blue axis (Z)')).toHaveAttribute('aria-pressed', 'true')
    await win.keyboard.up('Shift')
    await expect(lock('Blue axis (Z)')).toHaveAttribute('aria-pressed', 'false')

    // Locked to red, the line stays on red wherever the pointer goes.
    await win.keyboard.press('ArrowRight')
    await expect(lock('Red axis (X)')).toHaveAttribute('aria-pressed', 'true')
    const off = await at(win, 0.65, 0.42)
    await win.mouse.move(off.x, off.y)
    await expect(label).toHaveText('Red axis (X) locked')
    await win.screenshot({ path: 'test-results/axis-red-locked.png' })
    await win.mouse.click(off.x, off.y)
    await expect(hint).toContainText('Line added')
    await expect(lock('Red axis (X)')).toHaveAttribute('aria-pressed', 'false')

    // The buttons do the same, for phones; a typed length follows the lock.
    await lock('Blue axis (Z)').click()
    await expect(hint).toContainText('up and down')
    await typeSize(win, '12')
    await expect(hint).toContainText('Line added')
    await lock('Green axis (Y)').click()
    await typeSize(win, '10')
    await expect(hint).toContainText('Line added')
    await win.keyboard.press('Escape')
    await win.screenshot({ path: 'test-results/axis-chain.png' })

    // Move locked to blue lifts a part straight up.
    await pick(win, 'Rectangle')
    await clickScene(win, 0.5, 0.5)
    await typeSize(win, '20 x 20')
    await typeSize(win, '3/4')
    await win.waitForTimeout(800)
    await pick(win, 'Move')
    await clickScene(win, 0.55, 0.5)
    await expect(hint).toContainText('Part 1: click where it goes')
    await win.keyboard.press('ArrowUp')
    const lift = await at(win, 0.6, 0.35)
    await win.mouse.move(lift.x, lift.y)
    await expect(label).toHaveText('Blue axis (Z) locked')
    await win.screenshot({ path: 'test-results/axis-move.png' })
    await win.mouse.click(lift.x, lift.y)
    await expect(hint).toContainText('Moved Part 1')
    const inspector = win.getByRole('complementary', { name: 'Inspector', exact: true })
    await expect(inspector.getByLabel('Z', { exact: true })).not.toHaveValue('0"')
  } finally { kill(app) }
})
