import { expect, test, type Page } from '@playwright/test'
import { kill, launch, newDirs } from './helpers'

async function openBuilder(win: Page) {
  await win.getByRole('button', { name: /Kids' Workshop/ }).click()
  await expect(win.getByRole('button', { name: 'My Path' })).toBeVisible()
  await win.getByRole('button', { name: 'Block Builder' }).click()
  await expect(win.getByRole('heading', { name: 'Block Builder' })).toBeVisible()
}
const say = (win: Page) => win.getByRole('status', { name: 'Builder message' })
async function clickPlate(win: Page, fx: number, fy: number) {
  const box = (await win.getByTestId('block-scene').boundingBox())!
  await win.mouse.move(box.x + box.width * fx, box.y + box.height * fy)
  await win.mouse.click(box.x + box.width * fx, box.y + box.height * fy)
}

test('blocks 1. stack blocks by clicking, undo, paint and erase', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await openBuilder(win)
    await expect(say(win)).toHaveText('0 blocks')
    await win.waitForTimeout(800)
    await clickPlate(win, 0.5, 0.55)
    await expect(say(win)).toHaveText('1 block')
    await clickPlate(win, 0.5, 0.55) // on top of the first
    await expect(say(win)).toHaveText('2 blocks')
    await win.screenshot({ path: 'test-results/blocks-1-stacked.png' })
    await win.getByRole('button', { name: '↶ Undo' }).click()
    await expect(say(win)).toHaveText('1 block')
    await win.keyboard.press('Control+y')
    await expect(say(win)).toHaveText('2 blocks')

    await win.getByRole('button', { name: '🧽 Erase' }).click()
    await clickPlate(win, 0.5, 0.5)
    await expect(say(win)).toHaveText('1 block')
  } finally { kill(app) }
})

test('blocks 2. a starter build becomes wood parts, with steps, and goes back to blocks', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await openBuilder(win)
    await win.getByRole('button', { name: '⭐ Start from…' }).click()
    await win.getByRole('menuitem', { name: 'Car', exact: true }).click()
    await expect(say(win)).toContainText('Change it however you like')
    await win.waitForTimeout(800)
    await win.screenshot({ path: 'test-results/blocks-2-car.png' })

    await win.getByRole('button', { name: '📖 How to build it' }).click()
    const steps = win.getByRole('region', { name: 'How to build it' })
    await expect(steps.getByRole('listitem', { name: 'Step 1' })).toBeVisible()
    await expect(steps.getByRole('table', { name: 'Pieces to cut' })).toContainText('2x4')
    await expect(steps.getByRole('list', { name: 'Painting guide' })).toContainText('Black')
    await win.screenshot({ path: 'test-results/blocks-3-steps.png', fullPage: true })
    await win.getByRole('button', { name: '📖 How to build it' }).click()

    await win.getByRole('button', { name: '🪵 Make it from wood' }).click()
    const parts = win.getByRole('list', { name: 'Parts' })
    await expect(parts).toContainText('Black 1')
    await expect(parts).toContainText('Red 1')
    await win.waitForTimeout(800)
    await win.screenshot({ path: 'test-results/blocks-4-wood.png' })
    await win.getByRole('button', { name: '🧱 Back to my blocks' }).click()
    await expect(win.getByRole('heading', { name: 'Block Builder' })).toBeVisible()
    await expect(say(win)).toHaveText(/\d+ blocks/)
  } finally { kill(app) }
})

test('blocks 3. slopes and round blocks: the Cottage and Tower starters, cutting notes, and build cards', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await openBuilder(win)
    await win.getByRole('button', { name: '⭐ Start from…' }).click()
    await win.getByRole('menuitem', { name: 'Cottage', exact: true }).click()
    await win.waitForTimeout(800)
    await win.screenshot({ path: 'test-results/blocks-5-cottage.png' })
    await win.getByRole('button', { name: '📖 How to build it' }).click()
    const cut = win.getByRole('table', { name: 'Pieces to cut' })
    await expect(cut).toContainText('Red slope 1')
    await expect(cut).toContainText('corner to corner')
    await win.getByRole('button', { name: '📖 How to build it' }).click()

    await win.getByRole('button', { name: '⭐ Start from…' }).click()
    await win.getByRole('menuitem', { name: 'Tower', exact: true }).click()
    await win.waitForTimeout(800)
    await win.screenshot({ path: 'test-results/blocks-6-tower.png' })

    await win.getByRole('button', { name: '⭐ Start from…' }).click()
    await win.getByRole('menuitem', { name: '🖨 Build cards…' }).click()
    await expect(win.getByRole('region', { name: 'Build card: Car' })).toBeVisible()
    await expect(win.getByRole('region', { name: 'Build card: Tower' })).toContainText('hole saw')
    await win.getByRole('button', { name: '← Back to my blocks' }).click()
    await expect(win.getByTestId('block-scene')).toBeVisible()

    // A slope turns four ways.
    await win.getByRole('button', { name: /2×2 slope/ }).click()
    for (const way of ['right', 'front', 'left', 'back']) {
      await win.keyboard.press('r')
      await expect(win.getByRole('button', { name: /Turn \(R\)/ })).toContainText(`rises ${way}`)
    }
  } finally { kill(app) }
})
