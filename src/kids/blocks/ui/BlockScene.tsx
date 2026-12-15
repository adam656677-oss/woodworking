// The Block Builder's 3D view: the green baseplate, the blocks with their studs, and a see-through block where the next one goes.
// Coordinates are the design's own (inches, z up), so what is built here is exactly where the wood parts will be.
import { OrbitControls } from '@react-three/drei'
import { Canvas, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useStudio } from '../../../ui/store'
import { COLORS, GRID, PLATE, STUD, dropZ, type Block } from '../blocks'
import { builder } from './builderStore'

const STUD_R = STUD * 0.3, STUD_H = 0.25
const EMPTY = { blocks: [] as Block[] }
/** A click is a click, not the end of turning the view. */
const isClick = (e: ThreeEvent<MouseEvent>) => e.delta < 6

/** The stud the pointer is over, nudged off a block's side so pointing at a side puts the block beside it. */
function studAt(e: ThreeEvent<PointerEvent | MouseEvent>): { x: number; y: number } {
  const n = e.face ? e.face.normal.clone().transformDirection(e.object.matrixWorld) : new THREE.Vector3(0, 0, 1)
  const p = e.point.clone().addScaledVector(n, 0.05)
  return { x: Math.floor(p.x / STUD), y: Math.floor(p.y / STUD) }
}

/** Where the picked block's corner goes when the pointer is over this stud: the block is centred on it, kept on the plate. */
export function cornerFor(stud: { x: number; y: number }, w: number, d: number) {
  const clamp = (v: number, size: number) => Math.max(0, Math.min(GRID - size, v))
  return { x: clamp(stud.x - Math.floor((w - 1) / 2), w), y: clamp(stud.y - Math.floor((d - 1) / 2), d) }
}

/** The picked block's footprint, turned as picked. */
const footprint = (s: { kind: { w: number; d: number }; turns: number }) => (s.turns % 2 ? { w: s.kind.d, d: s.kind.w } : { w: s.kind.w, d: s.kind.d })

/**
 * A wedge, centred on the origin: full height at the side it rises toward (facing 0 back +y, 1 right +x, 2 front −y,
 * 3 left −x), down to nothing at the other.
 */
function wedge(sx: number, sy: number, sz: number, facing: number): THREE.BufferGeometry {
  const X = sx / 2, Y = sy / 2, Z = sz / 2
  // Built rising toward +y, then turned about z.
  const [a, b, c, d] = facing % 2 ? [Y, X, Y, X] : [X, Y, X, Y]
  const v = [
    [-a, -b, -Z], [a, -b, -Z], [a, b, -Z], [-a, b, -Z], // bottom
    [-c, d, Z], [c, d, Z] // the high edge
  ]
  const tri = [[0, 2, 1], [0, 3, 2], [0, 1, 5], [0, 5, 4], [3, 4, 5], [3, 5, 2], [0, 4, 3], [1, 2, 5]]
  const pos = tri.flatMap(t => t.flatMap(i => v[i]))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.rotateZ((-facing * Math.PI) / 2)
  g.computeVertexNormals()
  return g
}

/** The block's solid: a box, a wedge or a disc. */
function Shape({ w, d, h, shape, facing }: { w: number; d: number; h: number; shape?: string; facing?: number }) {
  const sx = w * STUD - 0.04, sy = d * STUD - 0.04, sz = h * PLATE - 0.02
  const g = useMemo(() => {
    if (shape === 'slope') return wedge(sx, sy, sz, facing ?? 0)
    if (shape === 'round') return new THREE.CylinderGeometry(sx / 2, sx / 2, sz, 32).rotateX(Math.PI / 2)
    return new THREE.BoxGeometry(sx, sy, sz)
  }, [shape, sx, sy, sz, facing])
  useEffect(() => () => g.dispose(), [g])
  return <primitive object={g} attach="geometry" />
}

function Studs({ count, at, color }: { count: number; at: (i: number) => [number, number, number]; color: string }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), r = new THREE.Matrix4().makeRotationX(Math.PI / 2)
    for (let i = 0; i < count; i++) ref.current!.setMatrixAt(i, m.makeTranslation(...at(i)).multiply(r))
    ref.current!.instanceMatrix.needsUpdate = true
  }, [count, at])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} raycast={() => null}>
      <cylinderGeometry args={[STUD_R, STUD_R, STUD_H, 16]} />
      <meshStandardMaterial color={color} />
    </instancedMesh>
  )
}

/** The stud cells on top of a block that nothing sits on (studs under a block are hidden inside it). */
function openStuds(b: Block, all: Block[]): [number, number][] {
  const above = all.filter(c => c.z === b.z + b.h)
  const cells: [number, number][] = []
  for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) {
    const x = b.x + i, y = b.y + j
    if (!above.some(c => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.d)) cells.push([x, y])
  }
  return cells
}

function BlockMesh({ b, all }: { b: Block; all: Block[] }) {
  const sx = b.w * STUD, sy = b.d * STUD, sz = b.h * PLATE
  const top = b.z * PLATE + sz
  const cells = useMemo(() => (b.shape === 'slope' ? [] : openStuds(b, all)), [b, all])
  const at = useMemo(() => (i: number): [number, number, number] =>
    b.shape === 'round' ? [(b.x + b.w / 2) * STUD, (b.y + b.d / 2) * STUD, top + STUD_H / 2]
      : [(cells[i][0] + 0.5) * STUD, (cells[i][1] + 0.5) * STUD, top + STUD_H / 2], [b.x, b.y, b.w, b.d, b.shape, top, cells])
  const studs = b.shape === 'round' ? (cells.length === b.w * b.d ? 1 : 0) : cells.length
  const hex = COLORS[b.color].hex
  return (
    <group>
      <mesh
        position={[b.x * STUD + sx / 2, b.y * STUD + sy / 2, b.z * PLATE + sz / 2]}
        userData={{ blockId: b.id }}
        onPointerMove={e => { e.stopPropagation(); builder.getState().setHover(studAt(e)) }}
        onClick={e => {
          e.stopPropagation()
          if (!isClick(e)) return
          const s = builder.getState()
          if (s.tool === 'build') { const f = footprint(s); const c = cornerFor(studAt(e), f.w, f.d); s.put(c.x, c.y) }
          else s.touch(b.id)
        }}
      >
        <Shape w={b.w} d={b.d} h={b.h} shape={b.shape} facing={b.facing} />
        <meshStandardMaterial color={hex} />
      </mesh>
      {studs > 0 && <Studs count={studs} at={at} color={hex} />}
    </group>
  )
}

function Ghost() {
  const hover = builder(s => s.hover), kind = builder(s => s.kind), turns = builder(s => s.turns), tool = builder(s => s.tool), color = builder(s => s.color)
  const build = useStudio(s => s.project.blocks) ?? EMPTY
  if (!hover || tool !== 'build') return null
  const { w, d } = footprint({ kind, turns })
  const c = cornerFor(hover, w, d)
  const z = dropZ(build, { ...c, w, d })
  const sz = kind.h * PLATE
  return (
    <mesh position={[(c.x + w / 2) * STUD, (c.y + d / 2) * STUD, z * PLATE + sz / 2]} raycast={() => null}>
      <Shape w={w} d={d} h={kind.h} shape={kind.shape} facing={turns} />
      <meshStandardMaterial color={COLORS[color].hex} transparent opacity={0.45} />
    </mesh>
  )
}

function Baseplate() {
  const size = GRID * STUD
  const at = useMemo(() => (i: number): [number, number, number] => [((i % GRID) + 0.5) * STUD, (Math.floor(i / GRID) + 0.5) * STUD, STUD_H / 2], [])
  return (
    <group>
      <mesh
        position={[size / 2, size / 2, -0.25]}
        onPointerMove={e => { e.stopPropagation(); builder.getState().setHover(studAt(e)) }}
        onPointerLeave={() => builder.getState().setHover(null)}
        onClick={e => {
          e.stopPropagation()
          const s = builder.getState()
          if (!isClick(e) || s.tool !== 'build') return
          const f = footprint(s)
          const c = cornerFor(studAt(e), f.w, f.d)
          s.put(c.x, c.y)
        }}
      >
        <boxGeometry args={[size, size, 0.5]} />
        <meshStandardMaterial color="#5aa65f" />
      </mesh>
      <Studs count={GRID * GRID} at={at} color="#62b067" />
    </group>
  )
}

export function BlockScene() {
  const build = useStudio(s => s.project.blocks) ?? EMPTY
  const mid = (GRID * STUD) / 2
  return (
    <Canvas data-testid="block-scene" camera={{ position: [mid - 30, mid - 42, 38], up: [0, 0, 1], fov: 40, near: 0.1, far: 2000 }} gl={{ preserveDrawingBuffer: true }}>
      <color attach="background" args={['#e8f4fb']} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[-20, -30, 60]} intensity={1.6} />
      <Baseplate />
      {build.blocks.map(b => <BlockMesh key={b.id} b={b} all={build.blocks} />)}
      <Ghost />
      <OrbitControls makeDefault target={[mid, mid, 3]} enableDamping={false} maxPolarAngle={Math.PI / 2 - 0.05} />
    </Canvas>
  )
}
