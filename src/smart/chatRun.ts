// One message in the design chat, start to finish: read it offline first (instant and free); when the words
// aren't understood and an API key is set, ask the online helper. The changes are one undo step.
import { SPECIES } from '../library/species'
import { findTemplate } from '../templates'
import { studio } from '../ui/store'
import { applyActions, checkChatAnswer, designForHelper, dropsTemplate, interpretOffline, type ChatAction } from './chat'
import { templateMenu } from './describe'
import { cleanError, smart, type ChatLine } from './smartStore'

export type Ask = (task: { task: 'chat'; text: string; design: string; templates: string; species: string; history: { from: 'user' | 'helper'; text: string }[] }) => Promise<unknown>

const say = (line: ChatLine) => smart.getState().set({ chat: [...smart.getState().chat, line].slice(-200) })

/** Makes the changes on the open design (one undo step); the error, if they can't be made. */
function make(actions: ChatAction[]): string | null {
  const st = studio.getState()
  const before = st.project
  const r = applyActions(before, actions)
  if ('error' in r) return r.error
  st.apply(() => r.project)
  // A new piece starts with nothing picked, so the old selection doesn't point at parts that are gone.
  if (actions.some(a => a.kind === 'template' || a.kind === 'remove')) st.select([])
  return null
}

function afterNote(before: ReturnType<typeof studio.getState>['project'], actions: ChatAction[]): string {
  if (!dropsTemplate(before, actions)) return ''
  const name = before.template && findTemplate(before.template.templateId)?.name.toLowerCase()
  return ` (That turned the ${name ?? 'template'} into plain parts, so its size settings are gone; "make it 40 wide" still stretches it.)`
}

export async function sendChat(text: string, ask: Ask | null): Promise<void> {
  const t = text.trim()
  if (!t) return
  const history = smart.getState().chat.map(l => ({ from: l.from, text: l.text }))
  say({ from: 'user', text: t })
  const st = studio.getState()
  const before = st.project
  const off = interpretOffline(t, before)
  if (off.undo) {
    st.undo()
    say({ from: 'helper', text: off.reply })
    return
  }
  if (off.actions.length || !ask) {
    if (off.actions.length) {
      const err = make(off.actions)
      if (err) return say({ from: 'helper', text: `I couldn't do that: ${err}` })
      return say({ from: 'helper', text: off.reply + afterNote(before, off.actions), changed: true })
    }
    const missed = /^I didn't catch/.test(off.reply)
    return say({ from: 'helper', text: off.reply + (missed ? ' (With an API key in Smart Helpers settings, the online helper can take on anything else you ask.)' : '') })
  }
  try {
    const raw = await ask({
      task: 'chat', text: t, design: designForHelper(before), templates: templateMenu(before.woods),
      species: SPECIES.map(s => `${s.id} (${s.name})`).join(', '), history: history.slice(-10)
    })
    // The design may have changed while the helper thought (an undo, a click): its changes are read against now.
    const now = studio.getState().project
    const r = checkChatAnswer(raw, now)
    if ('error' in r) return say({ from: 'helper', text: r.error, online: true })
    if (!r.actions.length) return say({ from: 'helper', text: r.reply, online: true })
    const err = make(r.actions)
    if (err) return say({ from: 'helper', text: `${r.reply} But I couldn't make the change: ${err}`, online: true })
    say({ from: 'helper', text: r.reply + afterNote(now, r.actions), changed: true, online: true })
  } catch (e) {
    say({ from: 'helper', text: cleanError(e), online: true })
  }
}

/** Undo the last change the chat made (the design's own undo, so Redo brings it back). */
export function undoChat(): void {
  studio.getState().undo()
  const chat = smart.getState().chat
  const i = chat.map(l => !!l.changed).lastIndexOf(true)
  smart.getState().set({ chat: [...chat.map((l, k) => (k === i ? { ...l, changed: false } : l)), { from: 'helper', text: 'Undone.' }] })
}
