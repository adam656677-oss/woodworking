import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'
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

/** A grey PNG (a dark ring on white) written here, so the test needs no picture file. */
function ringPng(path: string) {
  const w = 120, h = 80
  const raw = Buffer.alloc((w + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (w + 1)] = 0
    for (let x = 0; x < w; x++) { const r = Math.hypot(x - 60, y - 40); raw[y * (w + 1) + 1 + x] = r < 34 && r > 16 ? 20 : 240 }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const chunk = (type: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]) }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 0
  writeFileSync(path, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]))
}

test('Scroll Saw pattern maker: a name sign joined on a bar, and a photo traced into a pattern', async () => {
  const dirs = newDirs()
  const { app, win } = await launch(dirs)
  try {
    await win.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Scroll Saw', exact: true }).click()
    await win.getByRole('tab', { name: 'Pattern maker' }).click()
    const facts = win.getByRole('status', { name: 'Pattern facts' })
    await win.getByLabel('Name or word').fill('BOB')
    await win.getByLabel('Width').fill('10')
    // One piece on the bar; the two B's have two counters each.
    await expect(facts).toContainText('10" ×')
    await expect(facts).toContainText('5 inside cuts')
    await expect(win.getByRole('img', { name: 'Name sign: BOB pattern' })).toBeVisible()
    await win.waitForTimeout(300)
    await shot(win, 'pattern-maker-name')
    await win.getByRole('button', { name: 'Print full size' }).click()
    await expect(win.getByTestId('pattern-pages').getByTestId('check-square').first()).toBeVisible()
    await win.getByRole('button', { name: '← Back to the pattern' }).click()

    await win.getByRole('radio', { name: 'A photo or drawing' }).click()
    const png = join(dirs.docs, 'ring.png')
    ringPng(png)
    await win.getByLabel('Photo to trace').setInputFiles(png)
    await win.getByLabel('Width').fill('6')
    await expect(facts).toContainText('6" × 6"')
    await expect(facts).toContainText('1 inside cut')
    await shot(win, 'pattern-maker-photo')
  } finally { kill(app) }
})
