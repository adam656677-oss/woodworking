import { expect, test, type Page } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs } from './helpers'

const bar = (win: Page) => win.getByRole('toolbar', { name: 'Custom modeling' })
async function typeSize(win: Page, text: string) {
  const input = bar(win).getByRole('textbox')
  await input.fill(text)
  await input.press('Enter')
}
/** A box from the floor: an outline typed corner by corner, then pulled up. */
async function box(win: Page, x: string, w: string, d: string, h: string) {
  await bar(win).getByRole('button', { name: 'Outline', exact: true }).click()
  for (const t of [`${x},0`, `${w},0`, `0,${d}`, `-${w},0`, `0,-${d}`]) await typeSize(win, t)
  await typeSize(win, h)
}

test('Custom: Suggest joints finds the parts that touch and adds the joints', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    await win.getByRole('region', { name: 'Design tools' }).getByRole('button', { name: 'Draw in 3D', exact: true }).click()
    await bar(win).getByRole('button', { name: 'Floor', exact: true }).click()
    await box(win, '0', '3/4', '12', '30')        // left side
    await box(win, '23-1/4', '3/4', '12', '30')   // right side
    await box(win, '3/4', '22-1/2', '12', '3/4')  // bottom, between the sides
    const parts = win.getByRole('list', { name: 'Parts', exact: true })
    await expect(parts.getByRole('listitem')).toHaveCount(3)

    await bar(win).getByRole('button', { name: 'Suggest joints…' }).click()
    const d = win.getByRole('dialog', { name: 'Suggested joints' })
    const rows = d.getByRole('table', { name: 'Joints to add' }).locator('tbody tr')
    await expect(rows).toHaveCount(2)
    await expect(d.getByRole('combobox').first()).toHaveValue('rabbet')
    await win.screenshot({ path: 'test-results/joints-suggested.png' })
    await d.getByRole('combobox').nth(1).selectOption('butt')
    await d.getByRole('button', { name: 'Add 2 joints' }).click()
    await expect(d.getByRole('status')).toContainText('2 joints added')
    await d.getByRole('button', { name: 'Close' }).click()

    // Nothing left to suggest.
    await win.getByRole('button', { name: 'Suggest joints…' }).first().click()
    await expect(d).toContainText('already has a joint')
  } finally { kill(app) }
})
