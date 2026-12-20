import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { chromium, devices, expect, test } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs, startTemplate, stubSaveDialog } from './helpers'

// Home Wi-Fi sync, both ends: the desktop app shares its projects, and the web version (as on an iPad) joins it
// with the code the computer shows. Needs `npm run build` and `npm run build:web`.
const ROOT = join(process.cwd(), 'out/web')
const built = existsSync(join(ROOT, 'index.html'))
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.json': 'application/json' }

function serveWeb(): Promise<{ server: Server; base: string }> {
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '')
    const file = join(ROOT, path.endsWith('/') ? `${path}index.html` : path)
    if (!file.startsWith(ROOT) || !existsSync(file)) { res.writeHead(404); res.end(); return }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    res.end(readFileSync(file))
  })
  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ server, base: `http://127.0.0.1:${(server.address() as { port: number }).port}/` })))
}

test('the iPad joins the computer with its code; projects go both ways', async () => {
  test.skip(!built, 'run npm run build:web first')
  test.setTimeout(180_000)
  // The usual port: the web version's security rules only let it reach a computer on that one.
  const port = 47811
  process.env.AA_SHARE_PORT = String(port)
  const dirs = newDirs()
  const { app, win } = await launch(dirs)
  const { server, base } = await serveWeb()
  const browser = await chromium.launch(process.env.AA_CHROME ? { executablePath: process.env.AA_CHROME, args: ['--no-sandbox'] } : {})
  try {
    // The computer: a saved Box in the A&A Woodworking folder, then sharing turned on.
    const folder = join(dirs.docs, 'A&A Woodworking')
    await enterMasterShop(win)
    await startTemplate(win, 'Box')
    await stubSaveDialog(app, join(folder, 'Box.aaw'))
    await win.getByRole('navigation', { name: 'Toolbar' }).getByRole('button', { name: 'Save', exact: true }).click()
    await expect.poll(() => existsSync(join(folder, 'Box.aaw'))).toBe(true)
    const parts = (JSON.parse(readFileSync(join(folder, 'Box.aaw'), 'utf8')) as { boards: unknown[] }).boards.length
    await win.getByRole('navigation', { name: 'Workspace' }).getByText('Home', { exact: true }).click()
    await expect(win.getByText(`${parts} parts in the current design`)).toBeVisible()
    await win.getByRole('button', { name: '🔄 Sync devices' }).click()
    const share = win.getByRole('dialog', { name: 'Sync devices' })
    await share.getByLabel('Share projects on home Wi-Fi').click()
    await expect(share.getByLabel('Share projects on home Wi-Fi')).toBeChecked()
    const code = (await share.getByTestId('share-code').innerText()).trim()
    expect(code).toMatch(/^\d{6}$/)

    // The iPad: join with the address and code; the Box comes across.
    const ctx = await browser.newContext({ ...devices['iPad (gen 7)'] })
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('pageerror', e => errors.push(String(e)))
    await page.goto(base)
    await page.getByRole('button', { name: 'Enter Master Shop', exact: true }).click()
    await page.getByRole('button', { name: '🔄 Sync devices' }).click()
    const pad = page.getByRole('dialog', { name: 'Sync devices' })
    await pad.getByLabel('Computer address').fill(`127.0.0.1:${port}`)
    await pad.getByLabel('Code').fill(code)
    await pad.getByRole('button', { name: 'Join' }).click()
    await expect(pad.getByRole('status')).toContainText('1 came from the computer')
    await expect(pad).toContainText('Joined to')
    if (process.env.AA_SHOTS) await page.screenshot({ path: `${process.env.AA_SHOTS}/sync-ipad.png` })
    // The computer lists the iPad, and its one-time code has changed.
    await expect(share).toContainText('iPad')
    await expect(share.getByTestId('share-code')).not.toHaveText(code)
    if (process.env.AA_SHOTS) await win.screenshot({ path: `${process.env.AA_SHOTS}/sync-computer.png` })

    await pad.getByRole('button', { name: 'Open Box' }).click()
    await expect(page.getByRole('navigation', { name: 'Toolbar' })).toBeVisible()

    // A change saved on the iPad reaches the computer, which shows it (nothing unsaved there).
    await page.evaluate(async () => {
      const p = JSON.parse((await window.aa.syncOpen!('Box'))!.text) as { boards: { name: string }[] }
      p.boards[0].name = 'Renamed on the iPad'
      await window.aa.saveProject('sync:Box', JSON.stringify(p))
      await window.aa.syncNow!()
    })
    await share.getByRole('button', { name: 'Close' }).click()
    await expect.poll(() => readFileSync(join(folder, 'Box.aaw'), 'utf8')).toContain('Renamed on the iPad')
    await win.getByRole('navigation', { name: 'Workspace' }).getByText('Design', { exact: true }).click()
    await expect(win.getByText('Renamed on the iPad').first()).toBeVisible()

    // A new project saved on the iPad goes into the computer's folder.
    await page.evaluate(async () => {
      await window.aa.saveAs((await window.aa.syncOpen!('Box'))!.text, 'Made on the iPad')
      await window.aa.syncNow!()
    })
    await expect.poll(() => readdirSync(folder).filter(f => f.endsWith('.aaw')).sort()).toEqual(['Box.aaw', 'Made on the iPad.aaw'])
    expect(errors).toEqual([])
    await ctx.close()
  } finally {
    await browser.close()
    server.close()
    kill(app)
    delete process.env.AA_SHARE_PORT
  }
})
