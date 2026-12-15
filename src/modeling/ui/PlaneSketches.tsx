// Sketches kept flat in 3D, drawn on their planes (thin blue lines, like Fusion's sketches), always visible.
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { pointOf, tessellateEntity } from '../../sketch/geometry'
import { useStudio } from '../../ui/store'
import { planeToWorld, type WorkPlane } from '../core'
import { planeSketches } from '../planeSketch'

export function PlaneSketches() {
  // Select the stable array and filter here: a selector that builds a new array would re-render forever.
  const all = useStudio(s => s.project.sketches)
  const sketches = planeSketches({ sketches: all } as never)
  return (
    <group name="kept-sketches">
      {sketches.map(sk => {
        const pl = sk.plane as WorkPlane
        return sk.entities.map(e => {
          if (e.kind === 'text') return null
          const pts = e.kind === 'line' ? [pointOf(sk, e.a), pointOf(sk, e.b)] : tessellateEntity(sk, e, 1 / 8)
          if (e.kind === 'circle' && pts.length) pts.push(pts[0])
          if (pts.length < 2) return null
          return <Line key={`${sk.id}-${e.id}`} points={pts.map(q => { const w = planeToWorld(pl, q, 0.02); return new THREE.Vector3(w.x, w.y, w.z) })} color="#1d4ed8" lineWidth={1.5} />
        })
      })}
    </group>
  )
}
