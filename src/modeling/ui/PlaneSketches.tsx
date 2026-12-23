// Sketches kept flat in 3D, drawn on their planes (thin dark lines, so the axis colours stay their own), always
// visible. A line under the eraser turns red.
import { Line } from '@react-three/drei'
import * as THREE from 'three'
import { pointOf, tessellateEntity } from '../../sketch/geometry'
import { useStudio } from '../../ui/store'
import { planeToWorld, type WorkPlane } from '../core'
import { OFF_AXIS_COLOR } from '../axes'
import { useModeling } from '../modelStore'
import { planeSketches } from '../planeSketch'

export function PlaneSketches() {
  // Select the stable array and filter here: a selector that builds a new array would re-render forever.
  const all = useStudio(s => s.project.sketches)
  const rubbed = useModeling(m => m.rub.lines)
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
          const going = rubbed.some(r => r.sketchId === sk.id && r.entityId === e.id)
          return <Line key={`${sk.id}-${e.id}`} points={pts.map(q => { const w = planeToWorld(pl, q, 0.02); return new THREE.Vector3(w.x, w.y, w.z) })} color={going ? '#dc2626' : OFF_AXIS_COLOR} lineWidth={going ? 4 : 1.5} />
        })
      })}
    </group>
  )
}
