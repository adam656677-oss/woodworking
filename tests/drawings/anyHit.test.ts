// The fast "is anything in the way?" test must answer exactly as three-mesh-bvh's own first-hit raycast does,
// including rays that graze faces and run along edges (the usual case in shop drawings).
import { expect, test } from 'vitest'
import * as THREE from 'three'
import { acceleratedRaycast, computeBoundsTree } from 'three-mesh-bvh'
import { anyHitAlong } from '../../src/drawings/anyHit'
import { VIEWS } from '../../src/drawings/lines'

;(THREE.BufferGeometry.prototype as any).computeBoundsTree = computeBoundsTree
;(THREE.Mesh.prototype as any).raycast = acceleratedRaycast

/** A pile of boards (boxes) touching and overlapping, merged into one non-indexed mesh like the drawings use. */
function boards(seed: number): THREE.BufferGeometry {
  let s = seed
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const parts: number[] = []
  for (let i = 0; i < 60; i++) {
    // Sizes and places on a 1/4" grid, so faces line up exactly as cabinet parts do.
    const q = (n: number) => Math.round(rnd() * n * 4) / 4
    const g = new THREE.BoxGeometry(0.75 + q(20), 0.75 + q(10), 0.75 + q(30)).toNonIndexed()
    g.translate(q(40), q(20), q(30))
    if (i % 7 === 0) g.rotateZ(Math.PI / 6)
    parts.push(...(g.getAttribute('position').array as Float32Array))
  }
  const all = new THREE.BufferGeometry()
  all.setAttribute('position', new THREE.BufferAttribute(new Float32Array(parts), 3))
  ;(all as any).computeBoundsTree()
  return all
}

test('answers exactly as the first-hit raycast, from every drawing direction', () => {
  for (const seed of [1, 7, 42]) {
    const g = boards(seed)
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
    const pos = g.getAttribute('position')
    const ray = new THREE.Raycaster()
    ray.firstHitOnly = true
    let hits = 0, n = 0
    for (const view of Object.values(VIEWS)) {
      const dir = new THREE.Vector3(view.toViewer.x, view.toViewer.y, view.toViewer.z).normalize()
      const fast = anyHitAlong(g, dir, 0, 1e5)
      const a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3()
      // Points along every triangle edge (on faces, edges and corners), nudged toward the viewer as the drawings do.
      for (let i = 0; i < pos.count; i += 3) {
        for (let k = 0; k < 3; k++) {
          a.fromBufferAttribute(pos, i + k); b.fromBufferAttribute(pos, i + (k + 1) % 3)
          for (const t of [0, 0.125, 0.5, 1]) {
            o.copy(a).lerp(b, t).addScaledVector(dir, 2e-3)
            ray.set(o.clone(), dir)
            ray.near = 0
            ray.far = 1e5
            const slow = ray.intersectObjects([mesh], false).length > 0
            expect(fast(o)).toBe(slow)
            n++
            if (slow) hits++
          }
        }
      }
    }
    // Both answers turn up plenty of times.
    expect(hits).toBeGreaterThan(n * 0.05)
    expect(hits).toBeLessThan(n * 0.95)
  }
}, 60_000)
