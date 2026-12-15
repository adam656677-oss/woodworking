import { createServer, type Server } from 'node:http'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { kill, launch, newDirs } from './helpers'

const SHOTS = process.env.AA_SHOTS
const shot = async (win: Page, name: string) => { if (SHOTS) await win.screenshot({ path: `${SHOTS}/${name}.png` }) }

// A stand-in for the online service.
let server: Server
const bodies: { system: string; messages: { content: { type: string; text?: string }[] }[] }[] = []
test.beforeAll(async () => {
  server = createServer((req, res) => {
    let body = ''
    req.on('data', c => (body += c))
    req.on('end', () => {
      bodies.push(JSON.parse(body))
      const answer = { guesses: [{ species: 'White oak', sure: 'likely', look: 'Rounded lobes and light grey scaly bark.' }, { species: 'Red oak', sure: 'maybe', look: 'Check for bristle tips on the lobes.' }] }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(answer) }] }))
    })
  })
  await new Promise<void>(r => server.listen(0, '127.0.0.1', () => r()))
  process.env.AA_TEST_PLAIN_KEY = '1'
  process.env.AA_AI_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}`
})
test.afterAll(() => { server.close(); delete process.env.AA_AI_URL; delete process.env.AA_TEST_PLAIN_KEY })

test('Tree & Wood ID: a tree from its leaves, a board from its end grain, and photos for the online helper', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await win.getByRole('button', { name: 'Tree & Wood ID' }).click()
    const id = win.getByRole('region', { name: 'Tree and wood ID' })
    await expect(id.getByRole('radio', { name: '🌳 A standing tree' })).toHaveAttribute('aria-checked', 'true')
    const q = id.getByRole('group', { name: 'Next question' })

    // The leaves come first; then the key asks what narrows it most.
    await expect(q).toContainText('What are the leaves like?')
    await q.getByRole('button', { name: /^Broad leaf, one blade/ }).click()
    for (const [ask, pick] of [['fruit or seeds', /^Acorns/], ['leaf edge', /^Deep lobes/], ['bark', /^Scaly plates/]] as const) {
      if (await q.textContent().then(t => t?.includes(ask))) await q.getByRole('button', { name: pick }).click()
    }
    // Answer whatever is still needed until it narrows to one.
    for (let i = 0; i < 4 && (await q.count()); i++) {
      const t = (await q.textContent()) ?? ''
      const pick = t.includes('fruit') ? /^Acorns/ : t.includes('edge') ? /^Deep lobes/ : t.includes('bark') ? /^Scaly plates/ : t.includes('twig') ? /^One at a time/ : /^East of the Rockies/
      await q.getByRole('button', { name: pick }).click()
    }
    await expect(id.getByRole('status')).toContainText('That narrows it to one.')
    const best = id.getByRole('list', { name: 'Best matches' })
    await expect(best.getByRole('listitem')).toHaveCount(1)
    await expect(best).toContainText('White oak')
    await best.getByRole('button', { name: 'How to be sure' }).click()
    await expect(best).toContainText("can't blow through it")
    await expect(best).toContainText('Holds up outdoors')
    await shot(win, 'tree-id-white-oak')

    // Change an answer: the bark is smooth instead. White oak moves to "close".
    await id.getByRole('button', { name: 'Change: What is the bark like?' }).click()
    await q.getByRole('button', { name: /^Smooth/ }).click()
    await expect(id.getByRole('list', { name: 'Close matches' })).toContainText('White oak')

    // A board: semi-ring pores and dark brown is walnut.
    await id.getByRole('radio', { name: '🪵 A board or log' }).click()
    await expect(q).toContainText('What do the pores look like on the end grain?')
    await q.getByRole('button', { name: /^Big pores fading out/ }).click()
    for (let i = 0; i < 4 && (await q.count()); i++) {
      const t = (await q.textContent()) ?? ''
      if (t.includes('colour')) await q.getByRole('button', { name: /^Dark brown/ }).click()
      else if (t.includes('heavy')) await q.getByRole('button', { name: /^Medium/ }).click()
      else if (t.includes('smell')) await q.getByRole('button', { name: /^Nothing strong/ }).click()
      else await q.getByRole('button', { name: "I can't tell, skip it" }).click()
    }
    await expect(id.getByRole('list', { name: 'Best matches' })).toContainText('Black walnut')

    // Photos need a key; without one the questions still work.
    await expect(id).toContainText('Reading photos needs the online helper')
    await id.getByRole('button', { name: 'Add a key in Smart Helpers settings' }).click()
    const st = win.getByRole('dialog', { name: 'Smart Helpers settings' })
    await st.getByLabel('API key').fill('sk-ant-test-0123456789abcdef')
    await st.getByRole('button', { name: 'Save' }).click()
    await expect(st.getByRole('status', { name: 'Helper status' })).toContainText('A key is set')
    await st.getByRole('button', { name: 'Close' }).click()

    await id.getByRole('radio', { name: '🌳 A standing tree' }).click()
    await q.getByRole('button', { name: /^Broad leaf, one blade/ }).click()
    const ask = id.getByRole('button', { name: 'Ask the online helper' })
    await expect(ask).toBeDisabled()
    const photo = join(process.cwd(), 'tests/plans/fixtures/photo-page.jpg')
    await id.getByLabel('Choose a photo: Leaf').setInputFiles(photo)
    await id.getByLabel('Choose a photo: Bark').setInputFiles(photo)
    await expect(id.getByAltText('Bark photo')).toBeVisible()
    await expect(id.getByLabel('Take a photo: Fruit or whole tree')).toHaveAttribute('capture', 'environment')
    await ask.click()
    const g = id.getByRole('list', { name: "Helper's guesses" })
    await expect(g).toContainText('White oak')
    await expect(g).toContainText('likely; fits your answers')
    await expect(id).toContainText('Rounded lobes and light grey scaly bark.')
    const sent = bodies.at(-1)!
    expect(sent.system).toContain('standing tree')
    expect(sent.messages[0].content.filter(c => c.type === 'image')).toHaveLength(2)
    expect(sent.messages[0].content.some(c => c.text?.includes('Broad leaf, one blade'))).toBe(true)
    await shot(win, 'tree-id-helper')

    // A guess opens its Library page.
    await g.getByRole('button', { name: 'How to be sure' }).first().click()
    await g.getByRole('button', { name: 'Library page' }).click()
    await expect(win.getByRole('tab', { name: 'Species' })).toHaveAttribute('aria-selected', 'true')
    await expect(win.getByRole('heading', { name: 'White oak' })).toBeVisible()
  } finally {
    kill(app)
  }
})
