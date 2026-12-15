import { createServer, type Server } from 'node:http'
import { expect, test } from '@playwright/test'
import { enterMasterShop, kill, launch, newDirs } from './helpers'

// A stand-in for the online service: the design chat's helper adds a kick board.
let server: Server
let sent: { system: string; messages: { role: string }[] }[] = []
test.beforeAll(async () => {
  server = createServer((req, res) => {
    let body = ''
    req.on('data', c => (body += c))
    req.on('end', () => {
      sent.push(JSON.parse(body))
      const answer = { reply: 'I put a kick board along the bottom front.', actions: [{ kind: 'add', part: { name: 'Kick board', width: 3, length: 28, thickness: 0.75, x: 1, y: -0.75, z: 0, lies: 'wall-x' } }] }
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(answer) }] }))
    })
  })
  await new Promise<void>(r => server.listen(0, '127.0.0.1', () => r()))
  process.env.AA_TEST_PLAIN_KEY = '1'
  process.env.AA_AI_URL = `http://127.0.0.1:${(server.address() as { port: number }).port}`
})
test.afterAll(() => { server.close(); delete process.env.AA_AI_URL; delete process.env.AA_TEST_PLAIN_KEY })

test('design chat: build a bookshelf in words, change it, undo, and ask the online helper', async () => {
  const { app, win } = await launch(newDirs())
  try {
    await enterMasterShop(win)
    await win.getByRole('button', { name: '💬 Chat to design it' }).click()
    const chat = win.getByRole('complementary', { name: 'Design chat' })
    const box = chat.getByLabel('Message to the design helper')
    const messages = chat.getByRole('list', { name: 'Design chat messages' })

    await box.fill('A bookshelf 30 wide and 4 feet tall with 3 shelves')
    await box.press('Enter')
    await expect(messages).toContainText("Here's a bookshelf")
    await expect(win.getByText('PARTS (8)')).toBeVisible()

    await box.fill('add a shelf')
    await chat.getByRole('button', { name: 'Send' }).click()
    await expect(win.getByText('PARTS (9)')).toBeVisible()
    await box.fill('make it 36 wide and 6 inches taller')
    await box.press('Enter')
    await expect(messages).toContainText('Width (outside): 36"')
    await expect(messages).toContainText('Height: 54"')

    // Undo the last change from the chat.
    await chat.getByRole('button', { name: 'Undo this' }).click()
    await expect(messages.getByText('Undone.')).toBeVisible()
    await box.fill('what is it?')
    await box.press('Enter')
    await expect(messages).toContainText('30" wide')

    await box.fill('make it walnut')
    await box.press('Enter')
    await expect(messages).toContainText('black walnut')

    await win.getByLabel('Look').selectOption('real')
    await win.waitForTimeout(900)
    if (process.env.AA_SHOTS) await win.screenshot({ path: `${process.env.AA_SHOTS}/design-chat.png` })

    // Without a key, words it doesn't know get examples back; with one, they go to the helper.
    await box.fill('put a kick board across the bottom front')
    await box.press('Enter')
    await expect(messages).toContainText('API key')
    expect(sent).toHaveLength(0)

    await win.getByRole('button', { name: '✨ Helpers ▾' }).click()
    await win.getByRole('menuitem', { name: 'Settings…' }).click()
    const st = win.getByRole('dialog', { name: 'Smart Helpers settings' })
    await st.getByLabel('API key').fill('sk-ant-test-0123456789abcdef')
    await st.getByRole('button', { name: 'Save' }).click()
    await expect(st.getByRole('status', { name: 'Helper status' })).toContainText('A key is set')
    await st.getByRole('button', { name: 'Close' }).click()

    await box.fill('put a kick board across the bottom front')
    await box.press('Enter')
    await expect(messages).toContainText('I put a kick board along the bottom front.')
    await expect(win.getByText('PARTS (10)')).toBeVisible()
    expect(sent).toHaveLength(1)
    expect(sent[0].system).toContain('design helper')
    expect(sent[0].messages[0].role).toBe('user')

    // The design chat is in the Helpers menu too, and closes.
    await chat.getByRole('button', { name: 'Close design chat' }).click()
    await expect(chat).toHaveCount(0)
    await win.getByRole('button', { name: '✨ Helpers ▾' }).click()
    await win.getByRole('menuitem', { name: '💬 Design chat' }).click()
    await expect(win.getByRole('complementary', { name: 'Design chat' })).toBeVisible()
  } finally { await kill(app) }
})
