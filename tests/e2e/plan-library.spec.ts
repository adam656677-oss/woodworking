import { expect, test, type Page } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs } from './helpers'

const SHOTS = process.env.AA_SHOTS
const shot = async (win: Page, name: string) => { if (SHOTS) await win.screenshot({ path: `${SHOTS}/${name}.png` }) }

test('plan library: search, filter, look one over, open it as a design', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    await win.getByRole('button', { name: '📖 Find a plan in the library' }).click()
    await expect(win.getByRole('tab', { name: 'Plan library' })).toHaveAttribute('aria-selected', 'true')
    const find = win.getByRole('region', { name: 'Find a plan' })
    const plans = win.getByRole('list', { name: 'Plans' })
    const all = Number((await find.getByRole('status').textContent())!.match(/of (\d+)/)![1])
    expect(all).toBeGreaterThanOrEqual(60)
    await find.getByRole('textbox', { name: 'Search the plan library' }).fill('bird')
    await expect(plans.getByRole('button', { name: 'Bluebird house' })).toBeVisible()
    await expect(plans.getByRole('button', { name: 'Kitchen base cabinet' })).toHaveCount(0)
    await find.getByRole('checkbox', { name: 'Good to build with kids' }).check()
    await expect(plans.getByRole('button', { name: 'Bluebird house' })).toHaveCount(0)
    await find.getByRole('checkbox', { name: 'Good to build with kids' }).uncheck()
    await find.getByRole('textbox', { name: 'Search the plan library' }).fill('')
    await find.getByRole('button', { name: /Shop$/ }).click()
    await shot(win, 'plan-library')
    await plans.getByRole('button', { name: 'Compact workbench' }).click()
    const details = win.getByRole('region', { name: 'Compact workbench' })
    await expect(details).toContainText('48" wide')
    await shot(win, 'plan-library-details')
    await details.getByRole('button', { name: 'Open as a design' }).click()
    await expect(win.getByRole('heading', { name: 'My Plans' })).toHaveCount(0)
    await expect(win.getByRole('complementary', { name: 'Parts' })).toContainText(/Leg/)
  } finally { kill(app) }
})
