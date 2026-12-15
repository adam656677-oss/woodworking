import { expect, test, type Page } from '@playwright/test'
import { kill, launch, newDirs } from './helpers'

const SHOTS = process.env.AA_SHOTS
const shot = async (win: Page, name: string) => { if (SHOTS) await win.screenshot({ path: `${SHOTS}/${name}.png` }) }

test('Shop safety: a machine checklist, the shop address for an emergency call, and wood health', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await win.getByRole('button', { name: 'Shop Tools' }).first().click()
    await win.getByRole('tab', { name: 'Safety' }).click()
    const card = win.getByRole('article', { name: 'Table saw' })
    const boxes = card.getByRole('list', { name: 'Pre-use checklist' }).getByRole('checkbox')
    const n = await boxes.count()
    for (let i = 0; i < n; i++) await boxes.nth(i).check()
    await expect(card.getByRole('status', { name: 'Checklist' })).toContainText('Ready to cut')
    await win.getByLabel('Shop address').fill('12 Mill Road, Springfield')
    await expect(win.getByTestId('tell-caller')).toContainText('12 Mill Road')
    await win.getByLabel('Wood', { exact: true }).selectOption('teak')
    await expect(win.getByRole('status', { name: 'Wood health' })).toContainText('N95')
    await shot(win, 'shop-safety')
  } finally { kill(app) }
})
