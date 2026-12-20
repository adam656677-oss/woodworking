import { expect, test, type Page } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs } from './helpers'

const SHOTS = process.env.AA_SHOTS
const shot = async (win: Page, name: string) => { if (SHOTS) await win.screenshot({ path: `${SHOTS}/${name}.png` }) }
const bar = (win: Page) => win.getByRole('toolbar', { name: 'Custom modeling' })
async function typeSize(win: Page, text: string) {
  const input = bar(win).getByRole('textbox')
  await input.fill(text)
  await input.press('Enter')
}

test('lines sketched on the Front plane become a project in 3D with its blueprints', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    const tools = win.getByRole('region', { name: 'Design tools' })
    await tools.getByRole('button', { name: 'Draw in 3D', exact: true }).click()
    await bar(win).getByRole('button', { name: 'Front', exact: true }).click()

    // The outline, 24" wide and 30" tall, all typed: a first corner as x,y, then length@angle.
    await bar(win).getByRole('button', { name: 'Line', exact: true }).click()
    for (const t of ['0,0', '30@90', '24@0', '30@-90', '24@180']) await typeSize(win, t)
    await win.keyboard.press('Escape')
    // A shelf line across the middle.
    for (const t of ['0,15', '24@0']) await typeSize(win, t)
    await win.keyboard.press('Escape')

    await shot(win, 'drawing-to-project-button')
    await bar(win).getByRole('button', { name: 'Turn sketch into a project…' }).click()
    const d = win.getByRole('dialog', { name: 'Turn your sketch into a project' })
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

    // The sketch stays on the Front plane, so it can be changed and made again.
    await tools.getByRole('button', { name: 'Draw in 3D', exact: true }).click()
    await bar(win).getByRole('button', { name: 'Front', exact: true }).click()
    await expect(bar(win).getByRole('button', { name: 'Turn sketch into a project…' })).toBeVisible()
  } finally { kill(app) }
})
