// Drawing a scroll saw pattern: a small preview, and the true-size printed pages (tiled across letter paper).
import { OVERLAP, PRINTABLE, tilePages, type Tile } from '../../sketch/tiling'
import { bounds, type Pt, type Shape } from '../geometry'

const d = (l: Pt[], closed: boolean) => l.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(4)} ${p.y.toFixed(4)}`).join(' ') + (closed ? ' Z' : '')

/** The cuts, in drawing inches with y up (wrap in a flip). Inside cuts are red so they stand out. */
function Cuts({ s, w }: { s: Shape; w: number }) {
  return (
    <>
      {s.guides?.map((l, i) => <path key={`g${i}`} d={d(l, false)} fill="none" stroke="#9ca3af" strokeWidth={w} strokeDasharray={`${w * 6} ${w * 4}`} />)}
      {s.outline.map((l, i) => <path key={`o${i}`} d={d(l, true)} fill="none" stroke="#111827" strokeWidth={w} />)}
      {s.holes.map((l, i) => <path key={`h${i}`} d={d(l, true)} fill="#fde2e2" stroke="#b91c1c" strokeWidth={w} />)}
      {s.lines.map((l, i) => <path key={`l${i}`} d={d(l, false)} fill="none" stroke="#111827" strokeWidth={w} />)}
      {s.drills.map((h, i) => <g key={`d${i}`}><circle cx={h.at.x} cy={h.at.y} r={h.d / 2} fill="#dbeafe" stroke="#1d4ed8" strokeWidth={w} /><path d={`M${h.at.x - h.d} ${h.at.y}h${h.d * 2}M${h.at.x} ${h.at.y - h.d}v${h.d * 2}`} stroke="#1d4ed8" strokeWidth={w / 2} /></g>)}
      {s.labels?.map((t, i) => <text key={`t${i}`} transform={`translate(${t.at.x} ${t.at.y}) scale(1,-1)`} fontSize={t.size} fontFamily="Arial" fill="#374151">{t.text}</text>)}
    </>
  )
}

export function ShapePreview({ s, size = 360, label }: { s: Shape; size?: number; label: string }) {
  const b = bounds(s), pad = 0.3
  const W = b.maxX - b.minX + 2 * pad, H = b.maxY - b.minY + 2 * pad
  const w = (Math.max(W, H) / size) * 2
  return (
    <svg role="img" aria-label={label} width={size} height={size} viewBox={`${b.minX - pad} ${-(b.maxY + pad)} ${W} ${H}`} className="rounded border border-stone-200 bg-white">
      <g transform="scale(1,-1)"><Cuts s={s} w={w} /></g>
    </svg>
  )
}

function Page({ s, t }: { s: Shape; t: Tile }) {
  const top = t.y + t.h
  return (
    <svg width={`${t.w}in`} height={`${t.h}in`} viewBox={`${t.x} ${-top} ${t.w} ${t.h}`} className="absolute left-0 top-0">
      <g transform="scale(1,-1)">
        <Cuts s={s} w={0.012} />
        {t.col > 0 && <line x1={t.x + OVERLAP} y1={t.y} x2={t.x + OVERLAP} y2={top} stroke="#9ca3af" strokeWidth={0.01} strokeDasharray="0.1 0.08" />}
        {t.row > 0 && <line x1={t.x} y1={top - OVERLAP} x2={t.x + t.w} y2={top - OVERLAP} stroke="#9ca3af" strokeWidth={0.01} strokeDasharray="0.1 0.08" />}
        {[[t.x + OVERLAP / 2, top - OVERLAP / 2], [t.x + t.w - OVERLAP / 2, top - OVERLAP / 2], [t.x + OVERLAP / 2, t.y + OVERLAP / 2], [t.x + t.w - OVERLAP / 2, t.y + OVERLAP / 2]].map(([x, y], i) => (
          <g key={i} stroke="#6b7280" strokeWidth={0.01}><line x1={x - 0.15} y1={y} x2={x + 0.15} y2={y} /><line x1={x} y1={y - 0.15} x2={x} y2={y + 0.15} /></g>
        ))}
      </g>
    </svg>
  )
}

/** Every page of a pattern at true size, each with its label and a 1" check square. */
export function PatternPages({ s, name, notes }: { s: Shape; name: string; notes: string[] }) {
  const b = bounds(s), pad = 0.25
  const tiles = tilePages({ minX: b.minX - pad, minY: b.minY - pad, maxX: b.maxX + pad, maxY: b.maxY + pad })
  return (
    <>
      {tiles.map((t, i) => (
        <section key={t.id} aria-label={`Page ${t.id}`} className="relative shrink-0 overflow-hidden bg-white shadow print:shadow-none"
          style={{ width: `${PRINTABLE.w}in`, height: `${PRINTABLE.h}in`, breakAfter: i < tiles.length - 1 ? 'page' : 'auto' }}>
          <Page s={s} t={t} />
          <div className="absolute right-[0.3in] top-[0.3in] text-right text-[9pt] leading-tight text-gray-700">
            <div className="text-[14pt] font-bold text-gray-900">{tiles.length > 1 ? t.id : ''}</div>
            <div>{name}</div>
            <div>Page {i + 1} of {tiles.length} · full size</div>
          </div>
          <div className="absolute bottom-[0.3in] left-[0.3in] flex items-end gap-1 text-[8pt] text-gray-700">
            <div data-testid="check-square" className="border border-gray-900" style={{ width: '1in', height: '1in' }} />
            <span>1&quot; check square</span>
          </div>
          {i === 0 && <div className="absolute bottom-[0.3in] right-[0.3in] max-w-[3.6in] text-[8pt] leading-snug text-gray-800">
            {notes.map(n => <p key={n}>{n}</p>)}
            <p>Black: cut from the edge. Red: inside cuts (drill an entry hole first). Blue: drill.</p>
          </div>}
        </section>
      ))}
    </>
  )
}
