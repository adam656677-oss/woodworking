import { expect, test, type Page } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs } from './helpers'

const bar = (win: Page) => win.getByRole('toolbar', { name: 'Custom modeling' })
async function clickScene(win: Page, fx: number, fy: number) {
  const box = (await win.getByTestId('scene').boundingBox())!
  await win.mouse.click(box.x + box.width * fx, box.y + box.height * fy)
}
async function typeSize(win: Page, text: string) {
  const input = bar(win).getByRole('textbox')
  await input.fill(text)
  await input.press('Enter')
}

test('Custom: Tape measures, Rotate turns, Move shifts and Eraser removes a part (Undo brings it back)', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    await win.getByRole('region', { name: 'Design tools' }).getByRole('button', { name: 'Draw in 3D', exact: true }).click()
    const parts = win.getByRole('list', { name: 'Parts', exact: true })
    const hint = bar(win).getByRole('status', { name: 'Modeling hint' })
    await bar(win).getByRole('button', { name: 'Rectangle', exact: true }).click()
    await clickScene(win, 0.5, 0.5)
    await typeSize(win, '30 x 30')
    await typeSize(win, '3/4')
    await expect(parts).toContainText('Part 1')
    await win.waitForTimeout(800)

    // Tape: two clicks on the part give a distance; the size box goes away (nothing to type).
    await bar(win).getByRole('button', { name: 'Tape', exact: true }).click()
    await expect(bar(win).getByRole('textbox')).toHaveCount(0)
    await clickScene(win, 0.45, 0.5)
    await expect(hint).toContainText('second point')
    await clickScene(win, 0.55, 0.6)
    await expect(hint).toContainText('apart (left to right')

    // Rotate: pick the part, then Turn 90°.
    await bar(win).getByRole('button', { name: 'Rotate', exact: true }).click()
    await clickScene(win, 0.5, 0.55)
    await expect(hint).toContainText('Part 1: type the angle')
    await bar(win).getByRole('button', { name: 'Turn 90°', exact: true }).click()
    await expect(hint).toContainText('Turned Part 1 90°')

    // Move: pick the part, type how far along the floor.
    await bar(win).getByRole('button', { name: 'Move', exact: true }).click()
    await clickScene(win, 0.5, 0.55)
    await expect(hint).toContainText('Part 1: click where it goes')
    await typeSize(win, '2,0')
    await expect(hint).toContainText('Moved Part 1 2"')
    // Or click where it goes: the outline follows the pointer, and the click puts it there.
    await clickScene(win, 0.5, 0.55)
    await expect(hint).toContainText('Part 1: click where it goes')
    await clickScene(win, 0.52, 0.57)
    await expect(hint).toContainText('Moved Part 1')
    await win.waitForTimeout(300)

    // Eraser: a click removes it; Undo brings it back.
    await bar(win).getByRole('button', { name: 'Eraser', exact: true }).click()
    await clickScene(win, 0.5, 0.55)
    await expect(hint).toContainText('Part 1 erased')
    await expect(parts).not.toContainText('Part 1')
    await win.getByRole('navigation', { name: 'Toolbar' }).getByRole('button', { name: 'Undo', exact: true }).click()
    await expect(parts).toContainText('Part 1')
    await win.screenshot({ path: 'test-results/custom-modify.png' })
  } finally { kill(app) }
})
