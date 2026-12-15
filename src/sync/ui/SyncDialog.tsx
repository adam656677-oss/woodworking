// "Sync devices": on the computer, share its projects over home Wi-Fi and see who joined; on the iPad, phone or
// a browser, join the computer with the six-digit code it shows, sync, and open the synced projects.
import { useEffect, useRef, useState } from 'react'
import type { DeviceSync, ShareStatus } from '../../ui/aa-api'
import { studio } from '../../ui/store'
import type { SyncResult } from '../core'

const btn = 'rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm hover:bg-stone-50 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600'
const main = 'rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600'
const when = (t: number | null) => (t ? new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'not yet')
const clean = (e: unknown) => ((e as Error)?.message ?? 'Something went wrong.').replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

/** True where this copy of the app can share (the computer) or join (iPad, phone, browser). */
export const canSync = () => !!(window.aa?.shareStatus || window.aa?.syncStatus)

export function syncSummary(r: SyncResult): string {
  const parts: string[] = []
  if (r.pulled.length) parts.push(`${r.pulled.length} came from the computer`)
  if (r.pushed.length) parts.push(`${r.pushed.length} went to the computer`)
  if (r.copies.length) parts.push(`changed in both places, so both were kept: ${r.copies.join(', ')}`)
  if (r.failed.length) parts.push(`not synced: ${r.failed.map(f => `${f.name} (${f.why})`).join('; ')}`)
  return parts.length ? `Synced. ${parts.join('. ')}.` : 'Synced. Everything was already up to date.'
}

export function SyncDialog({ onClose }: { onClose(): void }) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => { panel.current?.focus() }, [])
  const computer = !!window.aa?.shareStatus
  return (
    <div role="dialog" aria-modal="true" aria-label="Sync devices" className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-3" onKeyDown={e => e.key === 'Escape' && onClose()}>
      <div ref={panel} tabIndex={-1} className="flex max-h-[90vh] w-[34rem] max-w-full flex-col gap-3 overflow-y-auto rounded-lg bg-white p-5 shadow-xl outline-none">
        <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold">🔄 Sync devices</h2><button onClick={onClose} className="rounded border px-2 text-sm">Close</button></div>
        {computer ? <ShareSide /> : <JoinSide onOpened={onClose} />}
      </div>
    </div>
  )
}

function ShareSide() {
  const [st, setSt] = useState<ShareStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (f: () => Promise<ShareStatus>) => {
    setBusy(true); setError(null)
    try { setSt(await f()) } catch (e) { setError(clean(e)) } finally { setBusy(false) }
  }
  useEffect(() => {
    void run(() => window.aa.shareStatus!())
    // The code changes once a device joins, and new devices appear: keep the view fresh while open.
    const t = setInterval(() => { void window.aa.shareStatus!().then(setSt).catch(() => {}) }, 3000)
    return () => clearInterval(t)
  }, [])
  if (!st) return <p className="text-sm text-stone-600">Checking…</p>
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="text-stone-700">Share this computer's projects with your iPad and phone over your home Wi-Fi. The projects shared are the ones saved in the <b>A&amp;A Woodworking</b> folder in Documents. Nothing goes on the internet.</p>
      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" checked={st.on} disabled={busy} onChange={e => void run(() => (e.target.checked ? window.aa.shareStart!() : window.aa.shareStop!()))} />
        Share projects on home Wi-Fi
      </label>
      {st.error && <p role="alert" className="rounded bg-red-50 p-2 text-red-800">{st.error}</p>}
      {error && <p role="alert" className="rounded bg-red-50 p-2 text-red-800">{error}</p>}
      {st.on && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
          <p>On the iPad or phone, open the app, tap <b>Sync devices</b> and type:</p>
          <p className="mt-2">Computer address: <b data-testid="share-address" className="font-mono text-base">{st.addresses[0] ? `${st.addresses[0]}${st.port === 47811 ? '' : `:${st.port}`}` : 'no Wi-Fi connection found'}</b></p>
          {st.addresses.length > 1 && <p className="text-xs text-stone-600">If that one doesn't work, try {st.addresses.slice(1).map(a => `${a}${st.port === 47811 ? '' : `:${st.port}`}`).join(' or ')}.</p>}
          <p className="mt-1">Code: <b data-testid="share-code" className="font-mono text-2xl tracking-widest">{st.code}</b></p>
          <p className="mt-2 text-xs text-stone-600">The code works once and changes after a device joins. If Windows asks whether to allow the app on networks, choose <b>Private networks</b>.</p>
        </div>
      )}
      <div>
        <h3 className="font-semibold">Joined devices</h3>
        {st.devices.length === 0 ? <p className="text-stone-600">None yet.</p> : (
          <ul className="mt-1 divide-y rounded border">
            {st.devices.map(d => (
              <li key={d.id} className="flex items-center justify-between gap-2 p-2">
                <span><b>{d.name}</b> <span className="text-xs text-stone-600">joined {when(d.added)}, last synced {when(d.lastSeen)}</span></span>
                <button className={btn} disabled={busy} onClick={() => void run(() => window.aa.shareForget!(d.id))} aria-label={`Remove ${d.name}`}>Remove</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function JoinSide({ onOpened }: { onOpened(): void }) {
  const [st, setSt] = useState<DeviceSync | null>(null)
  const [projects, setProjects] = useState<{ name: string; saved: number }[]>([])
  const [address, setAddress] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const refresh = async () => { setSt(await window.aa.syncStatus!()); setProjects(await window.aa.syncProjects!()) }
  useEffect(() => { void refresh() }, [])
  const act = async (f: () => Promise<string | null>) => {
    setBusy(true); setMsg(null)
    try { const t = await f(); if (t) setMsg({ ok: true, text: t }) } catch (e) { setMsg({ ok: false, text: clean(e) }) } finally { setBusy(false); void refresh() }
  }
  const syncNow = () => act(async () => syncSummary(await window.aa.syncNow!()))
  if (!st) return <p className="text-sm text-stone-600">Checking…</p>
  const note = msg && <p role={msg.ok ? 'status' : 'alert'} className={`rounded p-2 ${msg.ok ? 'bg-green-50 text-green-900' : 'bg-red-50 text-red-800'}`}>{msg.text}</p>

  if (!st.joined) return (
    <form className="flex flex-col gap-3 text-sm" onSubmit={e => { e.preventDefault(); void act(async () => { await window.aa.syncJoin!(address, code); return syncSummary(await window.aa.syncNow!()) }) }}>
      <p className="text-stone-700">Keep your projects the same here and on your computer. On the computer, open the app, click <b>Sync devices</b> and turn on <b>Share projects on home Wi-Fi</b>. It shows an address and a code: type them below. Both need to be on the same Wi-Fi.</p>
      <label className="flex flex-col gap-1">Computer address
        <input className="rounded border px-2 py-2 font-mono" inputMode="url" autoCapitalize="off" autoCorrect="off" placeholder="192.168.1.20" value={address} onChange={e => setAddress(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1">Code
        <input className="rounded border px-2 py-2 font-mono tracking-widest" inputMode="numeric" maxLength={6} placeholder="123456" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
      </label>
      {note}
      <button type="submit" className={main} disabled={busy || !address.trim() || code.length !== 6}>{busy ? 'Joining…' : 'Join'}</button>
    </form>
  )

  return (
    <div className="flex flex-col gap-3 text-sm">
      <p>Joined to <b>{st.computer}</b> ({st.address.replace(/^http:\/\//, '')}) as <b>{st.device}</b>. Last synced: {when(st.lastSync)}.</p>
      <p className="text-xs text-stone-600">Projects sync by themselves when you save and when the app opens, whenever the computer is on with sharing turned on. If a project was changed in both places, both versions are kept.</p>
      {note}
      <div className="flex flex-wrap gap-2">
        <button className={main} disabled={busy} onClick={() => void syncNow()}>{busy ? 'Syncing…' : 'Sync now'}</button>
        <button className={btn} disabled={busy} onClick={() => void act(async () => { await window.aa.syncLeave!(); return 'This device left the computer. Projects already here stay here.' })}>Leave this computer</button>
      </div>
      <div>
        <h3 className="font-semibold">Synced projects</h3>
        {projects.length === 0 ? <p className="text-stone-600">None yet. Projects saved on the computer, and ones you save here, show up after a sync.</p> : (
          <ul className="mt-1 divide-y rounded border">
            {projects.map(p => (
              <li key={p.name} className="flex items-center justify-between gap-2 p-2">
                <span><b>{p.name}</b> <span className="text-xs text-stone-600">{when(p.saved)}</span></span>
                <button className={btn} aria-label={`Open ${p.name}`} onClick={() => { onOpened(); void studio.getState().openSynced(p.name) }}>Open</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
