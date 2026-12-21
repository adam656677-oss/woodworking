import { expect, test, type Page } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs, startTemplate } from './helpers'

const bar = (win: Page) => win.getByRole('toolbar', { name: 'Custom modeling' })
async function clickScene(win: Page, fx: number, fy: number) {
  const box = (await win.getByTestId('scene').boundingBox())!
  await win.mouse.move(box.x + box.width * fx, box.y + box.height * fy)
  await win.mouse.click(box.x + box.width * fx, box.y + box.height * fy)
}
async function typeSize(win: Page, text: string) {
  const input = bar(win).getByRole('textbox')
  await input.fill(text)
  await input.press('Enter')
}

test('Draw in 3D: Offset cuts a tray, Paint changes the wood, Arc makes a curved part, and letters pick tools', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    // Nothing to list or inspect yet, so the start panel has the whole window.
    await expect(win.getByRole('complementary', { name: 'Inspector', exact: true })).toHaveCount(0)
    await win.getByRole('button', { name: 'Start drawing', exact: true }).click()
    const parts = win.getByRole('list', { name: 'Parts', exact: true })
    const hint = bar(win).getByRole('status', { name: 'Modeling hint' })
    await clickScene(win, 0.5, 0.5)
    await typeSize(win, '30 x 30')
    await typeSize(win, '2')
    await expect(parts).toContainText('Part 1')
    await win.waitForTimeout(800)

    await bar(win).getByRole('button', { name: 'Offset', exact: true }).click()
    await clickScene(win, 0.5, 0.55)
    await expect(hint).toContainText('Part 1: click how far in')
    await typeSize(win, '2')
    await expect(hint).toContainText('2" in from the edge')
    await typeSize(win, '-1')
    await expect(hint).toContainText('Cut 1" deep')

    await bar(win).getByRole('button', { name: 'Paint', exact: true }).click()
    const wood = bar(win).getByLabel('Wood', { exact: true })
    const other = await wood.locator('option').nth(1).textContent()
    await wood.selectOption({ index: 1 })
    await clickScene(win, 0.5, 0.55)
    await expect(hint).toContainText(`Part 1 is ${other} now`)

    // Typing sizes leaves the box focused; a letter picks a tool once it isn't.
    await bar(win).getByRole('button', { name: 'Paint', exact: true }).focus()
    await win.keyboard.press('a')
    await expect(bar(win).getByRole('button', { name: 'Arc', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await bar(win).getByRole('button', { name: 'Floor', exact: true }).click()
    await expect(bar(win).getByRole('button', { name: 'Arc', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await typeSize(win, '-30,0')
    await typeSize(win, '20@0')
    await typeSize(win, '6')
    await typeSize(win, '3/4')
    await expect(parts).toContainText('Part 2')
  } finally { kill(app) }
})

test('Draw in 3D on a ready-made shape offers to unlock it', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    await startTemplate(win, 'Bookshelf')
    const design = win.getByRole('region', { name: 'Design tools' })
    await design.getByRole('button', { name: 'Draw in 3D', exact: true }).click()
    await expect(design.getByRole('alert')).toContainText('ready-made shape')
    await design.getByRole('button', { name: 'Unlock and draw', exact: true }).click()
    await expect(bar(win)).toBeVisible()
    await expect(design.getByRole('alert')).toHaveCount(0)
  } finally { kill(app) }
})
