import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs } from './helpers'

const bar = (win: Page) => win.getByRole('toolbar', { name: 'Custom modeling' })
const timeline = (win: Page) => win.getByRole('region', { name: 'Timeline' })
async function clickScene(win: Page, fx: number, fy: number) {
  const box = (await win.getByTestId('scene').boundingBox())!
  await win.mouse.click(box.x + box.width * fx, box.y + box.height * fy)
}
async function typeSize(win: Page, text: string) {
  const input = bar(win).getByRole('textbox')
  await input.fill(text)
  await input.press('Enter')
}
async function startCustom(win: Page, narrow = false) {
  await enterMasterShop(win)
  await win.getByRole('region', { name: 'Design tools' }).getByRole('button', { name: 'Draw in 3D', exact: true }).click()
  await expect(bar(win)).toBeVisible()
  // On a phone or tablet the side panels fold to thin strips (the web version starts them that way).
  // Phone-sized windows already start with them folded, so only fold what's still open.
  if (narrow) for (const panel of ['Parts', 'Inspector']) {
    await expect(win.getByRole('button', { name: new RegExp(`^(Collapse|Expand) ${panel}$`) })).toBeVisible()
    const collapse = win.getByRole('button', { name: `Collapse ${panel}` })
    if (await collapse.isVisible()) await collapse.click()
  }
}
async function resize(app: ElectronApplication, width: number, height: number) {
  await app.evaluate(({ BrowserWindow }, [w, h]) => { const win = BrowserWindow.getAllWindows()[0]; win.unmaximize(); win.setContentSize(w, h) }, [width, height])
}

test('Custom: pocket into a part, change an earlier step on the timeline, roll back, subtract one part from another', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await startCustom(win)
    const hint = bar(win).getByRole('status', { name: 'Modeling hint' })
    const parts = win.getByRole('list', { name: 'Parts', exact: true })
    await expect(timeline(win)).toContainText('Each step you model shows here')

    // A 30 x 30 panel, 3/4 thick.
    await bar(win).getByRole('button', { name: 'Rectangle', exact: true }).click()
    await clickScene(win, 0.5, 0.5)
    await typeSize(win, '30 x 30')
    await typeSize(win, '3/4')
    await expect(parts).toContainText('Part 1')
    await win.waitForTimeout(800)

    // Sketch on its top face and push a 6 x 4 rectangle 1/4" in: a pocket, not a hole.
    await bar(win).getByRole('button', { name: 'Part face', exact: true }).click()
    await clickScene(win, 0.5, 0.55)
    await expect(hint).toContainText("Part 1's face")
    await clickScene(win, 0.5, 0.55)
    await typeSize(win, '6 x 4')
    await typeSize(win, '-1/4')
    await expect(hint).toContainText('Cut 1/4" deep')
    await expect(timeline(win).getByRole('button', { name: '2. Cut' })).toHaveAttribute('title', 'Cut into Part 1: 1/4" deep')
    await expect(timeline(win).getByRole('button', { name: '1. Pull' })).toBeVisible()
    await expect(timeline(win).getByRole('button', { name: '2. Cut' })).toBeVisible()
    await win.waitForTimeout(500)
    await win.screenshot({ path: 'test-results/solids-1-pocket.png' })

    // Back to step 1: make the panel 1-1/2 thick. The pocket is redone in the new top face.
    await timeline(win).getByRole('button', { name: '1. Pull' }).click()
    const step1 = timeline(win).getByRole('dialog', { name: 'Step 1' })
    await step1.getByLabel('Distance').fill('1-1/2')
    await step1.getByRole('button', { name: 'Change it' }).click()
    await expect(timeline(win).getByRole('button', { name: '2. Cut' })).not.toContainText('⚠')
    await win.waitForTimeout(500)
    await win.screenshot({ path: 'test-results/solids-2-changed-step.png' })

    // Roll back to step 1: the pocket waits (faded); roll forward brings it back.
    await step1.getByRole('button', { name: 'Roll back to here' }).click()
    await expect(timeline(win).getByRole('button', { name: 'Roll forward' })).toBeVisible()
    await win.waitForTimeout(400)
    await win.screenshot({ path: 'test-results/solids-3-rolled-back.png' })
    await timeline(win).getByRole('button', { name: 'Roll forward' }).click()
    await expect(timeline(win).getByRole('button', { name: 'Roll forward' })).toHaveCount(0)
    await step1.getByRole('button', { name: 'Close' }).click()

    // A 4 x 40 bar standing 3" up across the panel, then Subtract it (picked in the Parts list): a cut across the panel.
    await bar(win).getByRole('button', { name: 'Floor', exact: true }).click()
    await bar(win).getByRole('button', { name: 'Rectangle', exact: true }).click()
    await clickScene(win, 0.5, 0.5)
    await typeSize(win, '4 x 40')
    await typeSize(win, '3')
    await expect(parts).toContainText('Part 2')
    await bar(win).getByRole('button', { name: 'Subtract', exact: true }).click()
    await expect(bar(win).getByLabel('Keep the cutting part')).toBeChecked()
    await bar(win).getByLabel('Keep the cutting part').uncheck()
    await parts.getByText('Part 1').click()
    await expect(hint).toContainText('now click the part whose shape to cut out of it')
    await parts.getByText('Part 2').click()
    await expect(hint).toContainText("Part 2's shape is cut out of Part 1 and Part 2 is gone")
    await expect(parts).not.toContainText('Part 2')
    await expect(timeline(win).getByRole('button', { name: '4. Subtract' })).toBeVisible()
    await win.waitForTimeout(500)
    await win.screenshot({ path: 'test-results/solids-4-subtract.png' })

    // Undo takes the subtract back, like any change.
    await win.keyboard.press('Control+z')
    await expect(parts).toContainText('Part 2')
    await expect(timeline(win).getByRole('button', { name: '4. Subtract' })).toHaveCount(0)

    // Join needs parts that glue into one piece; a bar standing across a panel can't.
    await bar(win).getByRole('button', { name: 'Join', exact: true }).click()
    await parts.getByText('Part 1').click()
    await parts.getByText('Part 2').click()
    await expect(hint).toContainText('Fasten Part 1 and Part 2 with a joint instead')
  } finally { kill(app) }
})

for (const [label, w, h] of [['phone', 390, 844], ['tablet', 820, 1180], ['computer', 1400, 900]] as const) {
  test(`Custom modeling bar and timeline fit a ${label}-sized window`, async () => {
    const { app, win } = await launch(newDirs())
    try {
      await resize(app, w, h)
      await startCustom(win, label !== 'computer')
      // A phone folds the tools away behind one button; Rectangle is the tool to start with.
      const fold = bar(win).getByRole('button', { name: /Rectangle ▾|Fewer tools/ })
      await expect(fold).toHaveAttribute('aria-expanded', label === 'phone' ? 'false' : 'true')
      if (label === 'phone') {
        await fold.click()
        await bar(win).getByRole('button', { name: 'Rectangle', exact: true }).click()
        await expect(bar(win).getByRole('button', { name: 'Rectangle', exact: true })).toHaveCount(0)
      } else await bar(win).getByRole('button', { name: 'Rectangle', exact: true }).click()
      await clickScene(win, 0.5, 0.6)
      await typeSize(win, '24 x 12')
      await typeSize(win, '3/4')
      await expect(timeline(win).getByRole('button', { name: '1. Pull' })).toBeVisible()
      await win.waitForTimeout(500)
      await win.screenshot({ path: `test-results/solids-size-${label}.png` })
      const view = (await win.getByTestId('viewport').boundingBox())!
      // The bar floats over the 3D view as glass panels: the tool palette on the left, the strip and tip on top.
      const b = (await win.getByTestId('modeling-top').boundingBox())!, t = (await timeline(win).boundingBox())!
      const p = (await win.getByTestId('modeling-palette').boundingBox())!
      // All stay inside the 3D view and leave most of it to see between them.
      expect(p.x).toBeGreaterThanOrEqual(view.x - 1)
      expect(t.x + t.width).toBeLessThanOrEqual(view.x + view.width + 1)
      expect(p.y + p.height).toBeLessThanOrEqual(t.y + 1)
      // The tip card sits at the bottom right, inside the view and above the timeline.
      const tip = (await win.getByTestId('modeling-tip').boundingBox())!
      expect(tip.x + tip.width).toBeLessThanOrEqual(view.x + view.width + 1)
      expect(tip.y + tip.height).toBeLessThanOrEqual(t.y + 1)
      expect(t.y - (b.y + b.height)).toBeGreaterThan(view.height * 0.4)
      // A step's numbers open above the timeline, still clear of the bar, and can be changed there.
      await timeline(win).getByRole('button', { name: '1. Pull' }).click()
      const step = timeline(win).getByRole('dialog', { name: 'Step 1' })
      await step.getByLabel('Width').fill('30')
      await step.getByRole('button', { name: 'Change it' }).click()
      await expect(step).toContainText('Step 1')
      await expect(step.getByRole('alert')).toHaveCount(0)
      const t2 = (await timeline(win).boundingBox())!
      expect(t2.y).toBeGreaterThanOrEqual(b.y + b.height - 1)
      await win.screenshot({ path: `test-results/solids-size-${label}-step.png` })
    } finally { kill(app) }
  })
}

// A desktop window with the side panels open still shows every tool (only phone-sized screens fold them).
test('a 1024-wide desktop window keeps the modeling tools open', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await app.evaluate(({ BrowserWindow }) => { const x = BrowserWindow.getAllWindows()[0]; x.unmaximize(); x.setContentSize(1024, 700) })
    await enterMasterShop(win)
    await win.getByRole('region', { name: 'Design tools' }).getByRole('button', { name: 'Draw in 3D', exact: true }).click()
    await expect(win.getByRole('toolbar', { name: 'Custom modeling' }).getByRole('button', { name: 'Rectangle', exact: true })).toBeVisible()
  } finally { kill(app) }
})
