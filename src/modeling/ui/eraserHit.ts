// What the eraser is over: a kept line within a few pixels of the pointer (unless a part hides it), else the part.
import * as THREE from 'three'
import { pointOf, tessellateEntity } from '../../sketch/geometry'
import { studio } from '../../ui/store'
import { planeToWorld, type WorkPlane } from '../core'
import { planeSketches, type LineRef } from '../planeSketch'

/** The first part along the ray that is really showing (not the half a section view cuts away). */
function firstPart(rc: THREE.Raycaster, scene: THREE.Object3D): { id: string; distance: number } | null {
  const meshes: THREE.Object3D[] = []
  scene.traverse(o => { if (o.userData.boardId) meshes.push(o) })
  const hit = rc.intersectObjects(meshes, false).find(h => {
    const m = (h.object as THREE.Mesh).material as THREE.Material
    return !m.clippingPlanes?.some(p => p.distanceToPoint(h.point) < 0)
  })
  return hit ? { id: hit.object.userData.boardId as string, distance: hit.distance } : null
}

export function eraserHit(clientX: number, clientY: number, el: HTMLElement, camera: THREE.Camera, scene: THREE.Object3D, reach: number): LineRef | string | null {
  const r = el.getBoundingClientRect()
  const cast = (x: number, y: number) => {
    const rc = new THREE.Raycaster()
    rc.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera)
    return rc
  }
  const rc = cast(clientX, clientY)
  let best: { ref: LineRef; d: number; x: number; y: number; at: THREE.Vector3 } | null = null
  const onRay = new THREE.Vector3(), onLine = new THREE.Vector3()
  for (const sk of studio.getState().kidsMode ? [] : planeSketches(studio.getState().project)) {
    for (const e of sk.entities) {
      if (e.kind === 'text') continue
      const pts = e.kind === 'line' ? [pointOf(sk, e.a), pointOf(sk, e.b)] : tessellateEntity(sk, e, 1 / 8)
      if (e.kind === 'circle' && pts.length) pts.push(pts[0])
      const world = pts.map(q => { const w = planeToWorld(sk.plane as WorkPlane, q, 0.02); return new THREE.Vector3(w.x, w.y, w.z) })
      for (let i = 1; i < world.length; i++) {
        rc.ray.distanceSqToSegment(world[i - 1], world[i], onRay, onLine)
        const n = onLine.clone().project(camera)
        const x = r.left + ((n.x + 1) / 2) * r.width, y = r.top + ((1 - n.y) / 2) * r.height
        const d = Math.hypot(x - clientX, y - clientY)
        if (n.z < 1 && d <= reach && (!best || d < best.d)) best = { ref: { sketchId: sk.id, entityId: e.id }, d, x, y, at: onLine.clone() }
      }
    }
  }
  if (best) {
    const through = cast(best.x, best.y)
    const front = firstPart(through, scene)
    if (!front || front.distance > through.ray.origin.distanceTo(best.at) - 0.1) return best.ref
  }
  return firstPart(rc, scene)?.id ?? null
}
