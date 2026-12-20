import { expect, test, type Page } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs } from './helpers'

const bar = (win: Page) => win.getByRole('toolbar', { name: 'Custom modeling' })
async function typeSize(win: Page, text: string) {
  const input = bar(win).getByRole('textbox')
  await input.fill(text)
  await input.press('Enter')
}
async function openCustom(win: Page) {
  await win.getByRole('region', { name: 'Design tools' }).getByRole('button', { name: 'Draw in 3D', exact: true }).click()
  await bar(win).getByRole('button', { name: 'Front', exact: true }).click()
}

test('Custom: an arched outline pulls into a shaped part with a full-size pattern', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    await openCustom(win)
    const hint = bar(win).getByRole('status', { name: 'Modeling hint' })
    await bar(win).getByRole('button', { name: 'Outline', exact: true }).click()
    // A 24" apron, 4" tall at the ends, its bottom edge arched (R30), closed by typing back to the start.
    for (const t of ['0,0', '24,0 R30', '0,4', '-24,0']) await typeSize(win, t)
    await typeSize(win, '0,-4')
    await expect(hint).toContainText('pull it into a solid')
    await typeSize(win, '3/4')
    const parts = win.getByRole('list', { name: 'Parts', exact: true })
    await expect(parts).toContainText('Part 1')
    await bar(win).getByRole('button', { name: 'Done' }).click()

    await parts.getByText('Part 1').click()
    const pattern = win.getByRole('group', { name: 'Pattern' })
    await expect(pattern.getByRole('button', { name: 'DXF' })).toBeVisible()
    await pattern.getByRole('button', { name: 'Print full size' }).click()
    await expect(win.getByLabel('Page layout')).toBeVisible()
    await win.getByRole('button', { name: '← Back' }).click()
    await expect(win.getByLabel('Page layout')).toHaveCount(0)
  } finally { kill(app) }
})

test('Custom: Keep as sketch leaves a shape on the plane, and Revolve turns half a profile into a turned part', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    await openCustom(win)
    const hint = bar(win).getByRole('status', { name: 'Modeling hint' })

    await bar(win).getByRole('button', { name: 'Rectangle', exact: true }).click()
    await typeSize(win, '24 x 30')
    await bar(win).getByRole('button', { name: 'Keep as sketch' }).click()
    await expect(hint).toContainText('Kept flat in the front sketch')
    await expect(bar(win).getByRole('button', { name: 'Turn sketch into a project…' })).toBeVisible()

    // Half a 12" spindle: the straight left edge is the centreline.
    await bar(win).getByRole('button', { name: 'Outline', exact: true }).click()
    for (const t of ['40,0', '1,0', '-1/4,6', '1/4,6', '-1,0']) await typeSize(win, t)
    await bar(win).getByRole('button', { name: 'Close' }).click()
    await bar(win).getByRole('button', { name: 'Revolve' }).click()
    await expect(hint).toContainText('Turning 1 added')
    await expect(win.getByRole('list', { name: 'Parts', exact: true })).toContainText('Turning 1')
  } finally { kill(app) }
})
