import { expect, test, type Page } from '@playwright/test'
import { kill, launch, newDirs } from './helpers'

const SHOTS = process.env.AA_SHOTS
const shot = async (win: Page, name: string) => { if (SHOTS) await win.screenshot({ path: `${SHOTS}/${name}.png` }) }

test('Scroll Saw: the level ladder, a project to its pattern, checks before cutting, full-size pages and the blade helper', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await win.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Scroll Saw', exact: true }).click()
    await expect(win.getByRole('region', { name: 'Level 6: All day and beyond' })).toBeVisible()
    await shot(win, 'scroll-ladder')
    await win.getByRole('button', { name: /^Snowflake ornaments/ }).click()
    await expect(win.getByRole('list', { name: 'Steps' })).toContainText('Drill every entry hole')
    await win.getByRole('button', { name: 'Open the pattern' }).click()
    const facts = win.getByRole('status', { name: 'Pattern facts' })
    await expect(facts).toContainText('13 inside cuts')
    await expect(facts.getByRole('list', { name: 'Check before cutting' })).not.toContainText('⚠')
    // Shrink it until the wood between cuts is too thin to survive.
    await win.getByLabel('Size (tip to tip)').fill('3')
    await win.getByLabel('Cut-outs on each arm').fill('3')
    await expect(facts).toContainText('⚠')
    await shot(win, 'scroll-pattern')
    await win.getByLabel('Size (tip to tip)').fill('4')
    await win.getByLabel('Cut-outs on each arm').fill('2')
    await win.getByRole('button', { name: 'Print full size' }).click()
    await expect(win.getByTestId('pattern-pages').getByTestId('check-square')).toHaveCount(1)
    await win.getByRole('button', { name: '← Back to the pattern' }).click()

    await win.getByRole('tab', { name: 'Blade helper' }).click()
    await win.getByLabel('Wood thickness').fill('1/8')
    await win.getByLabel('Pieces in the stack').fill('8')
    await expect(win.getByRole('status', { name: 'Blade to use' })).toContainText(/#(5|7)/)
    await win.getByRole('tab', { name: 'Patterns' }).click()
    await expect(win.getByRole('region', { name: 'Bowls and baskets' })).toBeVisible()
    await shot(win, 'scroll-patterns')
  } finally { kill(app) }
})
