// The Block Builder's 3D view: the green baseplate, the blocks with their studs, and a see-through block where the next one goes.
// Coordinates are the design's own (inches, z up), so what is built here is exactly where the wood parts will be.
import { OrbitControls } from '@react-three/drei'
import { Canvas, type ThreeEvent } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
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

function BlockMesh({ b }: { b: Block }) {
  const sx = b.w * STUD, sy = b.d * STUD, sz = b.h * PLATE
  const top = b.z * PLATE + sz
  const at = useMemo(() => (i: number): [number, number, number] =>
    [(b.x + (i % b.w) + 0.5) * STUD, (b.y + Math.floor(i / b.w) + 0.5) * STUD, top + STUD_H / 2], [b.x, b.y, b.w, top])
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
          if (s.tool === 'build') { const c = cornerFor(studAt(e), s.turned ? s.kind.d : s.kind.w, s.turned ? s.kind.w : s.kind.d); s.put(c.x, c.y) }
          else s.touch(b.id)
        }}
      >
        <boxGeometry args={[sx - 0.04, sy - 0.04, sz - 0.02]} />
        <meshStandardMaterial color={hex} />
      </mesh>
      <Studs count={b.w * b.d} at={at} color={hex} />
    </group>
  )
}

function Ghost() {
  const hover = builder(s => s.hover), kind = builder(s => s.kind), turned = builder(s => s.turned), tool = builder(s => s.tool), color = builder(s => s.color)
  const build = useStudio(s => s.project.blocks) ?? EMPTY
  if (!hover || tool !== 'build') return null
  const w = turned ? kind.d : kind.w, d = turned ? kind.w : kind.d
  const c = cornerFor(hover, w, d)
  const z = dropZ(build, { ...c, w, d })
  const sz = kind.h * PLATE
  return (
    <mesh position={[(c.x + w / 2) * STUD, (c.y + d / 2) * STUD, z * PLATE + sz / 2]} raycast={() => null}>
      <boxGeometry args={[w * STUD, d * STUD, sz]} />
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
          const c = cornerFor(studAt(e), s.turned ? s.kind.d : s.kind.w, s.turned ? s.kind.w : s.kind.d)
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
      {build.blocks.map(b => <BlockMesh key={b.id} b={b} />)}
      <Ghost />
      <OrbitControls makeDefault target={[mid, mid, 3]} enableDamping={false} maxPolarAngle={Math.PI / 2 - 0.05} />
    </Canvas>
  )
}
