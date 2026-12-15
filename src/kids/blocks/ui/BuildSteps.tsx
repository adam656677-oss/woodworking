// "How to build it": a booklet page per layer, like a brick instruction book. Each layer shows the pieces already
// glued in grey and the new ones in their paint colour, numbered, with the lumber and length to cut each from.
import { formatInches } from '../../../model/units'
import { useStudio } from '../../../ui/store'
import { COLORS, STUD, pieceSize, type BlockBuild } from '../blocks'
import { STARTERS, starterBuild } from '../starters'
import { layers, namedPieces, type Layer, type NamedPiece } from '../toWood'

const CELL = 18

function LayerPicture({ layer, below, box }: { layer: Layer; below: NamedPiece[]; box: { x0: number; y0: number; x1: number; y1: number } }) {
  const W = (box.x1 - box.x0) * CELL, H = (box.y1 - box.y0) * CELL
  // Studs grow upward (+y) on the baseplate; the picture puts the far side at the top.
  const rect = (p: NamedPiece) => ({ x: (p.x - box.x0) * CELL, y: (box.y1 - p.y - p.d) * CELL, width: p.w * CELL, height: p.d * CELL })
  return (
    <svg role="img" aria-label={`Layer ${layer.z} from above`} viewBox={`-2 -2 ${W + 4} ${H + 4}`} className="h-44 w-auto max-w-full">
      {below.map(p => <rect key={p.blockIds[0]} {...rect(p)} fill="#e7e5e4" stroke="#a8a29e" />)}
      {layer.pieces.map(p => {
        const r = rect(p)
        return (
          <g key={p.blockIds[0]}>
            <rect {...r} fill={COLORS[p.color].hex} stroke="#292524" strokeWidth={1.5} rx={2} />
            <text x={r.x + r.width / 2} y={r.y + r.height / 2 + 4} textAnchor="middle" fontSize={11} fontWeight="bold" fill={p.color === 'black' || p.color === 'blue' ? 'white' : '#1c1917'}>{p.name.split(' ')[1]}</text>
          </g>
        )
      })}
    </svg>
  )
}

/** The steps for the build on the baseplate, or (on a build card) for a given build under its own title. */
export function BuildSteps({ build: given, title = 'How to build it', card }: { build?: BlockBuild; title?: string; card?: boolean } = {}) {
  const project = useStudio(s => s.project)
  const build = given ?? project.blocks ?? { blocks: [] }
  if (!build.blocks.length) return <p className="p-8 text-xl">Put some blocks on the baseplate, then come back for the steps.</p>
  const named = namedPieces(project.woods, build)
  if ('error' in named) return <p role="alert" className="p-8 text-xl text-red-700">{named.error}</p>
  const all = layers(named)
  const box = { x0: Math.min(...named.map(p => p.x)), y0: Math.min(...named.map(p => p.y)), x1: Math.max(...named.map(p => p.x + p.w)), y1: Math.max(...named.map(p => p.y + p.d)) }
  const byColor = new Map<string, NamedPiece[]>()
  for (const p of named) byColor.set(p.color, [...(byColor.get(p.color) ?? []), p])
  return (
    <section aria-label={title} className={`bg-white p-6 text-stone-900 print:overflow-visible ${card ? 'break-after-page' : 'h-full overflow-auto'}`}>
      <div className="flex items-baseline justify-between">
        <h2 className="text-3xl font-bold">{title}</h2>
        {!card && <button onClick={() => window.print()} className="rounded-xl bg-sky-600 px-4 py-2 text-lg font-semibold text-white print:hidden">🖨 Print</button>}
      </div>
      <p className="mt-1 text-lg">{named.length} pieces of wood, {all.length} layers. A grown-up does the cutting. Glue each layer to the one below.</p>

      <h3 className="mt-5 text-2xl font-bold">Cut these</h3>
      <table aria-label="Pieces to cut" className="mt-2 text-lg">
        <thead><tr className="text-left"><th className="pr-6">Piece</th><th className="pr-6">From</th><th className="pr-6">Width</th><th>Length</th></tr></thead>
        <tbody>
          {named.map(p => {
            const s = pieceSize(p)
            return (
              <tr key={p.blockIds[0]}>
                <td className="pr-6"><span className="mr-2 inline-block h-3 w-3 rounded-sm border border-stone-500 align-middle" style={{ background: COLORS[p.color].hex }} />{p.name}</td>
                <td className="pr-6">{p.woodName}{p.note && <span className="block text-sm text-stone-600">{p.note}</span>}</td>
                <td className="pr-6">{formatInches(s.width)}{s.width < 3.5 - 1e-6 && s.thickness > 1 ? ' (rip)' : ''}</td>
                <td>{formatInches(s.length)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <h3 className="mt-5 text-2xl font-bold">Paint</h3>
      <ul aria-label="Painting guide" className="mt-1 text-lg">
        {[...byColor.entries()].map(([c, ps]) => (
          <li key={c}><span className="mr-2 inline-block h-3 w-3 rounded-sm border border-stone-500 align-middle" style={{ background: COLORS[c as keyof typeof COLORS].hex }} />
            <b>{COLORS[c as keyof typeof COLORS].name}</b>{c === 'wood' ? ' (no paint)' : ''}: {ps.map(p => p.name).join(', ')}</li>
        ))}
      </ul>

      <h3 className="mt-5 text-2xl font-bold">Put it together</h3>
      <ol className="mt-2 grid gap-4 md:grid-cols-2">
        {all.map((l, i) => (
          <li key={l.z} aria-label={`Step ${i + 1}`} className="break-inside-avoid rounded-2xl border-2 border-stone-200 p-3">
            <p className="text-xl font-bold">Step {i + 1}</p>
            <LayerPicture layer={l} below={named.filter(p => p.z < l.z)} box={box} />
            <p className="text-lg">Glue down: {l.pieces.map(p => p.name).join(', ')}</p>
            <p className="text-sm text-stone-500">{formatInches(l.z * 0.75)} up from the bottom. Each square is {formatInches(STUD)}.</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** A build card for every starter build, one to a printed page, to build without the computer. */
export function BuildCards() {
  const cards = STARTERS.map(s => ({ id: s.id, name: s.name, build: starterBuild(s.id, (() => { let n = 0; return () => `${s.id}-${++n}` })()) }))
  return (
    <div aria-label="Build cards" className="h-full overflow-auto bg-stone-100 print:overflow-visible print:bg-white">
      <div className="flex items-center justify-between bg-white p-4 print:hidden">
        <p className="text-lg">One card for each starter build. Print them for the shop.</p>
        <button onClick={() => window.print()} className="rounded-xl bg-sky-600 px-4 py-2 text-lg font-semibold text-white">🖨 Print the cards</button>
      </div>
      {cards.map(c => <div key={c.id} className="m-4 rounded-2xl shadow print:m-0 print:shadow-none"><BuildSteps build={c.build} title={`Build card: ${c.name}`} card /></div>)}
    </div>
  )
}
