// The design chat beside the 3D view: type what to make or what to change, and the design changes as you watch.
import { useEffect, useRef, useState } from 'react'
import { sendChat, undoChat } from '../chatRun'
import { smart, useSmart } from '../smartStore'

const STARTERS = [
  'A bookshelf 30 wide and 4 feet tall with 3 shelves',
  'Make it 36 wide',
  'Add a shelf',
  'Make it walnut',
  'Move the top up 2 inches',
  'What is it?'
]

export const openChat = () => smart.getState().set({ chatOpen: true })

export function DesignChat() {
  const chat = useSmart(s => s.chat)
  const hasKey = useSmart(s => s.hasKey)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const list = useRef<HTMLOListElement>(null)
  const box = useRef<HTMLInputElement>(null)
  useEffect(() => { void smart.getState().refresh(); box.current?.focus() }, [])
  useEffect(() => { list.current?.lastElementChild?.scrollIntoView?.({ block: 'end' }) }, [chat.length])
  const lastChange = chat.map(l => !!l.changed).lastIndexOf(true)
  const send = async (words: string) => {
    if (!words.trim() || busy) return
    setText(''); setBusy(true)
    try { await sendChat(words, hasKey ? t => window.aa.smartAsk(t) : null) } finally { setBusy(false); box.current?.focus() }
  }
  return (
    <div className="flex h-full flex-col gap-2 p-2 text-sm">
      <div className="flex items-center justify-between">
        <p className="text-stone-600">Say what to make or change. The 3D view updates as you go.</p>
        <button aria-label="Close design chat" title="Close the design chat" onClick={() => smart.getState().set({ chatOpen: false })} className="rounded px-2 text-stone-500 hover:bg-stone-100">✕</button>
      </div>
      <ol ref={list} aria-label="Design chat messages" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        {chat.length === 0 && <li className="rounded bg-stone-50 p-2 text-stone-600">
          Try one of these:
          <div className="mt-1 flex flex-wrap gap-1">{STARTERS.map(s => <button key={s} onClick={() => void send(s)} className="rounded-full border bg-white px-2 py-0.5 text-xs hover:bg-amber-50">{s}</button>)}</div>
        </li>}
        {chat.map((l, i) => (
          <li key={i} className={`max-w-[90%] rounded-lg px-2 py-1 ${l.from === 'user' ? 'self-end bg-amber-700 text-white' : 'self-start bg-stone-100'}`}>
            <span className="sr-only">{l.from === 'user' ? 'You: ' : 'Helper: '}</span>{l.text}
            {i === lastChange && l.changed && <button onClick={() => undoChat()} className="ml-2 rounded border border-stone-400 bg-white px-1 text-xs text-stone-700">Undo this</button>}
          </li>
        ))}
        {busy && <li role="status" className="self-start rounded-lg bg-stone-100 px-2 py-1 text-stone-500">Thinking… (the online helper can take up to a minute)</li>}
      </ol>
      <form className="flex gap-1" onSubmit={e => { e.preventDefault(); void send(text) }}>
        <input ref={box} aria-label="Message to the design helper" value={text} onChange={e => setText(e.target.value)} placeholder="Make it 6 inches taller…" className="min-w-0 flex-1 rounded border px-2 py-1" />
        <button type="submit" disabled={!text.trim() || busy} className="rounded bg-amber-700 px-3 py-1 font-semibold text-white disabled:opacity-40">Send</button>
      </form>
      <p className="text-xs text-stone-500">{hasKey
        ? 'Sizes, shelves, woods and parts by name are worked out on this computer. Anything else goes to the online helper (your API key, a few cents a message).'
        : 'Works offline for sizes, shelves, woods and parts by name. Add an API key in ✨ Helpers ▸ Settings to ask anything else.'}</p>
    </div>
  )
}
