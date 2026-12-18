import { expect, test, type Page } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { enterMasterShop, kill, launch, newDirs, stubSaveDialog } from './helpers'

const SHOTS = process.env.AA_SHOTS
const shot = async (win: Page, name: string) => { if (SHOTS) await win.screenshot({ path: `${SHOTS}/${name}.png` }) }

test('a bookshelf becomes CNC G-code: sheets previewed, settings kept, a file in inches saved', async () => {
  const dirs = newDirs()
  const { app, win } = await launch(dirs)
  try {
    await enterMasterShop(win)
    await win.getByRole('button', { name: 'Bookshelf', exact: true }).click()
    await win.getByRole('button', { name: '3D files ▾' }).click()
    await win.getByRole('menuitem', { name: 'Export…' }).click()
    const dlg = win.getByRole('dialog', { name: 'Export' })
    await dlg.getByRole('combobox', { name: 'Format' }).selectOption('nc')
    const cnc = dlg.getByRole('region', { name: 'CNC toolpaths' })
    await expect(cnc.getByRole('status').first()).toContainText(/^Sheet 1 of \d+: .+, [\d/]+" thick, \d+ parts?$/)
    await expect(cnc.getByTestId('cnc-preview').locator('svg path').first()).toBeVisible()
    // A smaller bit: the setting sticks.
    const bit = cnc.getByRole('textbox', { name: 'Bit (flat end mill)' })
    await bit.fill('1/8')
    await bit.blur()
    await expect(bit).toHaveValue('1/8"')
    await shot(win, 'cnc-export')
    const nc = join(dirs.docs, 'shelf.nc')
    await stubSaveDialog(app, nc)
    await cnc.getByRole('button', { name: /^Save sheet 1 G-code/ }).click()
    await expect(cnc.getByRole('status').last()).toContainText('Saved sheet 1 to shelf.nc')
    expect(existsSync(nc)).toBe(true)
    const text = readFileSync(nc, 'utf8')
    expect(text).toContain('G20 G90 G17 G94')
    expect(text).toContain('Bit: 1/8" flat end mill')
    expect(text.trim().endsWith('M30')).toBe(true)
  } finally { kill(app) }
})
