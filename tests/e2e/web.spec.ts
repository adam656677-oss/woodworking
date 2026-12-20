import { existsSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { chromium, devices, expect, test, type Browser } from '@playwright/test'

// The web version (phones, tablets and browsers): `npm run build:web` first. Skipped when it hasn't been built.
const ROOT = join(process.cwd(), 'out/web')
const built = existsSync(join(ROOT, 'index.html'))
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.json': 'application/json' }

let server: Server, base = '', browser: Browser
test.beforeAll(async () => {
  if (!built) return
  server = createServer((req, res) => {
    const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '')
    const file = join(ROOT, path.endsWith('/') ? `${path}index.html` : path)
    if (!file.startsWith(ROOT) || !existsSync(file)) { res.writeHead(404); res.end(); return }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    res.end(readFileSync(file))
  })
  await new Promise<void>(r => server.listen(0, '127.0.0.1', () => r()))
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/`
  browser = await chromium.launch(process.env.AA_CHROME ? { executablePath: process.env.AA_CHROME, args: ['--no-sandbox'] } : {})
})
test.afterAll(async () => { await browser?.close(); server?.close() })

test('web version on a phone: design a bookshelf by chatting, and save it', async () => {
  test.skip(!built, 'run npm run build:web first')
  const ctx = await browser.newContext({ ...devices['iPhone 13'], acceptDownloads: true })
  // Phones have no save-file picker (a desktop browser's picker can't be answered by a test): saving downloads.
  await ctx.addInitScript(() => { delete (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker })
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto(base)
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Enter Master Shop', exact: true }).click()
  await page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('link', { name: 'Design', exact: true }).click()
  // On a phone the side panels start folded away, leaving the screen to the design.
  await expect(page.getByRole('button', { name: 'Expand Parts' })).toBeVisible()
  await page.getByRole('button', { name: '💬 Chat to design it' }).click()
  const chat = page.getByRole('complementary', { name: 'Design chat' })
  const box = chat.getByLabel('Message to the design helper')
  await box.fill('A bookshelf 30 wide and 4 feet tall with 3 shelves')
  await box.press('Enter')
  await expect(chat).toContainText("Here's a bookshelf")
  await chat.getByRole('button', { name: 'Collapse Design chat' }).click()
  await expect(page.locator('canvas').first()).toBeVisible()
  // The view tools start folded into a small button, so they don't cover the design; a tap opens and closes them.
  await expect(page.getByRole('toolbar', { name: 'View tools' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Show view tools' }).click()
  await expect(page.getByRole('toolbar', { name: 'View tools' }).getByLabel('Explode')).toBeVisible()
  await page.getByRole('button', { name: 'Hide view tools' }).click()
  await expect(page.getByRole('button', { name: 'Show view tools' })).toBeVisible()
  await page.waitForTimeout(800)
  if (process.env.AA_SHOTS) await page.screenshot({ path: `${process.env.AA_SHOTS}/web-phone-bookshelf.png` })

  // Save: the design is kept in this browser, and a copy is downloaded.
  const got = page.waitForEvent('download')
  await page.getByRole('navigation', { name: 'Toolbar' }).getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog')
  if (await dialog.getByRole('button', { name: 'Save' }).isVisible().catch(() => false)) await dialog.getByRole('button', { name: 'Save' }).click()
  const file = await got
  expect(file.suggestedFilename()).toMatch(/\.aaw$/)
  const text = readFileSync(await file.path(), 'utf8')
  expect(JSON.parse(text).boards.length).toBeGreaterThan(5)
  expect(await page.evaluate(async () => (await window.aa.smartStatus()).hasKey)).toBe(false)
  expect(errors).toEqual([])
  await ctx.close()
})
