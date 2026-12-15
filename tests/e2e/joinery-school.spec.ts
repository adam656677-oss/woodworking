import { expect, test, type Page } from '@playwright/test'
import { kill, launch, newDirs } from './helpers'

const SHOTS = process.env.AA_SHOTS
const shot = async (win: Page, name: string) => { if (SHOTS) await win.screenshot({ path: `${SHOTS}/${name}.png` }) }

test('Joinery school: find a joint, pull its model apart, take the quiz, and try it in the joint designer', async () => {
  const { app, win } = await launch(newDirs())
  try {
    const workspace = win.getByRole('navigation', { name: 'Workspace', exact: true })
    await workspace.getByRole('link', { name: 'Joinery', exact: true }).click()
    await expect(win.getByRole('heading', { name: 'Joinery school' })).toBeVisible()
    await win.getByLabel('Search joints').fill('dovetail')
    await win.getByRole('navigation', { name: 'Joints' }).getByRole('button', { name: 'Through dovetail', exact: true }).click()
    const card = win.getByRole('article', { name: 'Through dovetail' })
    await expect(card.getByRole('region', { name: 'Steps' })).toContainText('Gauge the baseline')
    await expect(card.getByTestId('joint-model').locator('canvas')).toBeVisible()
    await card.getByLabel('Pull apart').fill('0.6')
    await card.getByRole('button', { name: 'Through dovetail' }).waitFor({ state: 'detached' }).catch(() => {})
    await win.waitForTimeout(800)
    await shot(win, 'joinery-school')
    await card.getByRole('button', { name: 'The way the tails lock' }).click()
    await expect(card.getByRole('status')).toContainText('Right.')
    await card.getByRole('button', { name: 'Try it in the joint designer' }).click()
    await expect(win.getByRole('heading', { name: 'Joint designer' })).toBeVisible()
    await win.waitForTimeout(500)
    await shot(win, 'joint-designer')
    await expect(workspace.getByRole('link', { name: 'Joinery', exact: true })).toHaveAttribute('aria-current', 'page')
    await win.getByRole('button', { name: '← Back' }).click()
    await expect(win.getByRole('heading', { name: 'Joinery school' })).toBeVisible()
  } finally { kill(app) }
})
