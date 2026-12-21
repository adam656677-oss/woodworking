import { expect, test, type Page } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs } from './helpers'

const bar = (win: Page) => win.getByRole('toolbar', { name: 'Custom modeling' })
async function typeSize(win: Page, text: string) {
  const input = bar(win).getByRole('textbox', { name: /Distance|corner|Length|Size|Radius|Start/ })
  await input.fill(text)
  await input.press('Enter')
}
async function box(win: Page, x: string, w: string, d: string, h: string) {
  await bar(win).getByRole('button', { name: 'Outline', exact: true }).click()
  for (const t of [`${x},0`, `${w},0`, `0,${d}`, `-${w},0`, `0,-${d}`]) await typeSize(win, t)
  await typeSize(win, h)
}

test('Custom: Mirror copy a side, Pattern a row of slats, Fillet their edges', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    await win.getByRole('region', { name: 'Design tools' }).getByRole('button', { name: 'Draw in 3D', exact: true }).click()
    await bar(win).getByRole('button', { name: 'Floor', exact: true }).click()
    await box(win, '0', '3/4', '12', '18')      // a side
    await box(win, '3/4', '22-1/2', '12', '3/4') // a seat between the sides' places
    const parts = win.getByRole('list', { name: 'Parts', exact: true })
    await expect(parts.getByRole('listitem')).toHaveCount(2)

    await parts.getByText('Part 1').click()
    await bar(win).getByRole('button', { name: 'Mirror copy…' }).click()
    await bar(win).getByRole('button', { name: 'Make the mirror copy' }).click()
    await expect(bar(win).getByRole('status', { name: 'Arrange result' })).toContainText('Mirrored 1 part')
    await expect(parts).toContainText('Part 1 (mirror)')
    await expect(win.getByText(/Part 2 and Part 1 \(mirror\) overlap/)).toHaveCount(0)

    await parts.getByRole('listitem').nth(1).click()
    await bar(win).getByRole('button', { name: 'Pattern…' }).click()
    await bar(win).getByLabel('Direction').selectOption('z')
    await bar(win).getByLabel('How many in all').fill('3')
    await bar(win).getByLabel('Distance', { exact: true }).fill('6')
    await bar(win).getByRole('button', { name: 'Make the copies' }).click()
    await expect(bar(win).getByRole('status', { name: 'Arrange result' })).toContainText('3 in a row')
    await expect(parts.getByRole('listitem')).toHaveCount(5)

    await bar(win).getByRole('button', { name: 'Fillet…' }).click()
    await bar(win).getByRole('button', { name: 'Shape the edges' }).click()
    await expect(bar(win).getByRole('status', { name: 'Arrange result' })).toContainText('Rounded 2 parts')
    await win.waitForTimeout(500)
    await win.screenshot({ path: 'test-results/arrange.png' })
  } finally { kill(app) }
})
