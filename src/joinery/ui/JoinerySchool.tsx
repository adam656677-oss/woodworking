// The joinery school: a lesson card for every joint — a 3D model that pulls apart, when to use it, strength and glue
// surface, tools, steps, mistakes and fixes, a quiz, and a way into the joint designer.
import { SideList } from '../../ui/common/SideList'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useMemo, useState } from 'react'
import * as THREE from 'three'
import { studio, type Screen } from '../../ui/store'
import { FAMILIES, JOINTS, jointById, type JointCard } from '../school/joints'
import { MODELS, type Solid, type V3 } from '../school/models'
import { openJointDesigner } from './JointDesigner'

let backTo: Screen = 'home'
export function openJoinerySchool(from: Screen) { backTo = from === 'joints' ? backTo : from; studio.getState().goto('school') }

const A_WOOD = '#d9a066', B_WOOD = '#8a5a35'

function geometryOf(s: Solid): { geo: THREE.BufferGeometry; pos: V3 } {
  if ('box' in s) return { geo: new THREE.BoxGeometry(...s.size), pos: [s.box[0] + s.size[0] / 2, s.box[1] + s.size[1] / 2, s.box[2] + s.size[2] / 2] }
  if ('dowel' in s) {
    const g = new THREE.CylinderGeometry(s.r, s.r, Math.abs(s.len), 16)
    if (s.axis === 'x') g.rotateZ(Math.PI / 2)
    if (s.axis === 'z') g.rotateX(Math.PI / 2)
    const mid: V3 = [...s.dowel] as V3
    mid[{ x: 0, y: 1, z: 2 }[s.axis]] += s.len / 2
    return { geo: g, pos: mid }
  }
  const shape = new THREE.Shape(s.prism.map(([u, v]) => new THREE.Vector2(u, v)))
  const g = new THREE.ExtrudeGeometry(shape, { depth: s.to - s.from, bevelEnabled: false })
  const m = new THREE.Matrix4()
  // Map the outline's two coordinates and the extrusion onto the right axes (see models.ts).
  if (s.axis === 'z') { m.makeTranslation(0, 0, s.from) }
  if (s.axis === 'x') { m.makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)); m.setPosition(s.from, 0, 0) }
  if (s.axis === 'y') { m.makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)); m.setPosition(0, s.to, 0) }
  g.applyMatrix4(m)
  return { geo: g, pos: [0, 0, 0] }
}

function Part({ solids, color, offset }: { solids: Solid[]; color: string; offset: V3 }) {
  const parts = useMemo(() => solids.map(geometryOf), [solids])
  return <group position={offset}>{parts.map((p, i) => <mesh key={i} geometry={p.geo} position={p.pos}><meshStandardMaterial color={color} /></mesh>)}</group>
}

export function JointModelView({ model, apart }: { model: string; apart: number }) {
  const m = MODELS[model]
  const box = useMemo(() => {
    const b = new THREE.Box3()
    for (const s of [...m.a, ...m.b]) { const { geo, pos } = geometryOf(s); geo.computeBoundingBox(); const bb = geo.boundingBox!.clone().translate(new THREE.Vector3(...pos)); b.union(bb) }
    return b
  }, [m])
  const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length()
  const off: V3 = [m.apart[0] * apart * size * 0.35, m.apart[1] * apart * size * 0.35, m.apart[2] * apart * size * 0.35]
  return (
    <Canvas key={model} camera={{ position: [c.x + size * 0.9, c.y - size * 1.1, c.z + size * 0.8], up: [0, 0, 1], fov: 40 }} style={{ background: '#f5f5f4' }}>
      <ambientLight intensity={0.65} />
      <directionalLight position={[c.x + size, c.y - size * 2, c.z + size * 2]} intensity={0.9} />
      <Part solids={m.a} color={A_WOOD} offset={[0, 0, 0]} />
      <Part solids={m.b} color={B_WOOD} offset={off} />
      <OrbitControls makeDefault target={c} autoRotate={apart === 0} autoRotateSpeed={1.2} />
    </Canvas>
  )
}

export function JoinerySchool() {
  const [id, setId] = useState(JOINTS[0].id)
  const [q, setQ] = useState('')
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = JOINTS.filter(j => words.every(w => `${j.name} ${j.family} ${j.use}`.toLowerCase().includes(w)))
  const card = jointById(id) ?? JOINTS[0]
  return (
    <main className="flex h-full flex-col bg-stone-50">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-stone-300 bg-white px-4 py-2">
        <button className="shrink-0 rounded border px-3 py-1 text-sm hover:bg-stone-100" onClick={() => studio.getState().goto(backTo)}>← Back</button>
        <h1 className="text-xl font-bold">Joinery school</h1>
        <span className="text-sm text-stone-600">{JOINTS.length} joints in {FAMILIES.length} families</span>
        <span className="flex-1 max-md:hidden" />
        <button className="rounded border px-3 py-1 text-sm hover:bg-stone-100" onClick={() => openJointDesigner('school')}>Open the joint designer</button>
      </header>
      <div className="flex min-h-0 flex-1 max-md:flex-col">
        <div className="flex min-h-0 max-md:max-h-[60%] max-md:shrink-0 max-md:p-3 max-md:pb-0">
        <SideList what="Joint" current={card.name} currentKey={card.id}>
        <nav aria-label="Joints" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto border-stone-300 bg-white p-3 md:w-64 md:border-r">
          <input type="search" aria-label="Search joints" placeholder="Search joints" value={q} onChange={e => setQ(e.target.value)} className="rounded border border-stone-300 px-2 py-1 text-sm" />
          {FAMILIES.map(f => {
            const list = shown.filter(j => j.family === f)
            if (!list.length) return null
            return (
              <section key={f} aria-label={f}>
                <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-stone-500">{f}</h2>
                <ul>{list.map(j => <li key={j.id}><button aria-current={j.id === card.id ? 'true' : undefined} onClick={() => setId(j.id)} className={`w-full rounded px-2 py-0.5 text-left text-sm ${j.id === card.id ? 'bg-amber-100 font-semibold' : 'hover:bg-stone-100'}`}>{j.name}</button></li>)}</ul>
              </section>
            )
          })}
        </nav>
        </SideList>
        </div>
        <Card key={card.id} j={card} />
      </div>
    </main>
  )
}

function Card({ j }: { j: JointCard }) {
  const [apart, setApart] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const m = MODELS[j.model]
  return (
    <article aria-label={j.name} className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 md:p-6">
      <div>
        <h2 className="text-2xl font-bold">{j.name}</h2>
        <p className="text-sm text-stone-600">{j.family} · Strength {'●'.repeat(j.strength)}{'○'.repeat(5 - j.strength)} · {j.glue}</p>
      </div>
      <div className="flex flex-wrap gap-6">
        <div className="flex w-full max-w-96 flex-col gap-2">
          <div className="h-72 w-full overflow-hidden rounded border border-stone-300" data-testid="joint-model"><JointModelView model={j.model} apart={apart} /></div>
          <label className="flex items-center gap-2 text-sm">Pull apart <input type="range" aria-label="Pull apart" min={0} max={1} step={0.05} value={apart} onChange={e => setApart(Number(e.target.value))} className="flex-1" /></label>
          <p className="max-w-96 text-xs text-stone-500">Drag to turn it. {m.note ?? 'A simplified model: the real joint is cut to the sizes in the steps.'}</p>
        </div>
        <dl className="flex min-w-[16rem] flex-1 flex-col gap-2 text-sm">
          <div><dt className="font-semibold">Use it for</dt><dd>{j.use}</dd></div>
          <div><dt className="font-semibold">Not for</dt><dd>{j.avoid}</dd></div>
          <div><dt className="font-semibold">Tools</dt><dd>{j.tools.join(' · ')}</dd></div>
          {j.inDesign && <div><dt className="font-semibold">In your design</dt><dd>{j.inDesign}</dd></div>}
          {j.designer && <div><button onClick={() => openJointDesigner('school', j.designer)} className="rounded bg-amber-700 px-3 py-1.5 text-sm font-semibold text-white">Try it in the joint designer</button></div>}
        </dl>
      </div>
      <section aria-label="Steps"><h3 className="mb-1 font-bold">How to cut it</h3><ol className="list-decimal space-y-1 pl-6 text-sm">{j.steps.map(s => <li key={s}>{s}</li>)}</ol></section>
      <section aria-label="Mistakes and fixes"><h3 className="mb-1 font-bold">Common mistakes and fixes</h3><ul className="space-y-1 text-sm">{j.mistakes.map(([a, b]) => <li key={a}><span className="text-red-800">{a}</span> → {b}</li>)}</ul></section>
      <section aria-label="Quiz" className="rounded-lg bg-white p-4 shadow-sm">
        <h3 className="mb-1 font-bold">Check yourself</h3>
        <p className="mb-2 text-sm">{j.quiz.q}</p>
        <div className="flex flex-wrap gap-2">{j.quiz.choices.map((c, i) => <button key={c} onClick={() => setPick(i)} aria-pressed={pick === i} className={`rounded border px-3 py-1 text-sm ${pick === i ? (i === j.quiz.right ? 'border-green-600 bg-green-50' : 'border-red-500 bg-red-50') : 'hover:bg-stone-100'}`}>{c}</button>)}</div>
        {pick !== null && <p role="status" className={`mt-2 text-sm ${pick === j.quiz.right ? 'text-green-800' : 'text-red-800'}`}>{pick === j.quiz.right ? 'Right. ' : 'Not quite. '}{j.quiz.why}</p>}
      </section>
    </article>
  )
}
