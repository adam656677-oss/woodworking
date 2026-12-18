// "Is anything in the way?" for hidden-line drawings: the same answer as three-mesh-bvh's raycastFirst (the box
// and triangle tests are the same arithmetic), but it stops at the first hit instead of looking for the nearest,
// reads the tree without re-wrapping its buffer on every ray, and builds no hit records. Shop drawings cast
// about a million of these for a large kitchen, so this is where the time goes.
import * as THREE from 'three'
import type { MeshBVH } from 'three-mesh-bvh'

// three-mesh-bvh's node layout (src/core/Constants.js, nodeBufferUtils.js): 32 bytes a node, the bounds as six
// floats, then the leaf flag, count and offset (or the right child's offset and split axis).
const UINT32_PER_NODE = 8
const IS_LEAF = 0xffff

export type AnyHit = (origin: THREE.Vector3) => boolean

/**
 * A tester for rays along one direction against a geometry whose bounds tree is built, as `Raycaster` with
 * `firstHitOnly` would cast them at an untransformed, double-sided mesh: true when the ray from `origin` meets
 * any triangle between `near` and `far`.
 */
export function anyHitAlong(geometry: THREE.BufferGeometry, direction: THREE.Vector3, near: number, far: number): AnyHit {
  const bvh = (geometry as { boundsTree?: MeshBVH }).boundsTree as unknown as { _roots: ArrayBuffer[]; _indirectBuffer: unknown } | undefined
  if (!bvh || bvh._indirectBuffer) throw new Error('anyHitAlong needs a direct bounds tree')
  // What Mesh.raycast does to the ray first, for an identity world matrix (the direction is re-normalised).
  const inverse = new THREE.Matrix4()
  const ray = new THREE.Ray(new THREE.Vector3(), direction.clone()).applyMatrix4(inverse)
  const dir = ray.direction
  const scale = dir.clone().multiply(new THREE.Vector3(1, 1, 1)).length()
  const lo = near / scale, hi = far / scale
  const roots = bvh._roots.map(b => ({ f32: new Float32Array(b), u16: new Uint16Array(b), u32: new Uint32Array(b) }))
  const index = geometry.getIndex()
  const pos = geometry.getAttribute('position') as THREE.BufferAttribute
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), point = new THREE.Vector3()
  const invx = 1 / dir.x, invy = 1 / dir.y, invz = 1 / dir.z

  // intersectsNodeBounds, word for word.
  const boxHit = (f: Float32Array, n: number, ox: number, oy: number, oz: number): boolean => {
    let tmin, tmax, tymin, tymax, tzmin, tzmax
    if (invx >= 0) { tmin = (f[n] - ox) * invx; tmax = (f[n + 3] - ox) * invx } else { tmin = (f[n + 3] - ox) * invx; tmax = (f[n] - ox) * invx }
    if (invy >= 0) { tymin = (f[n + 1] - oy) * invy; tymax = (f[n + 4] - oy) * invy } else { tymin = (f[n + 4] - oy) * invy; tymax = (f[n + 1] - oy) * invy }
    if (tmin > tymax || tymin > tmax) return false
    if (tymin > tmin || isNaN(tmin)) tmin = tymin
    if (tymax < tmax || isNaN(tmax)) tmax = tymax
    if (invz >= 0) { tzmin = (f[n + 2] - oz) * invz; tzmax = (f[n + 5] - oz) * invz } else { tzmin = (f[n + 5] - oz) * invz; tzmax = (f[n + 2] - oz) * invz }
    if (tmin > tzmax || tzmin > tmax) return false
    if (tzmin > tmin || tmin !== tmin) tmin = tzmin
    if (tzmax < tmax || tmax !== tmax) tmax = tzmax
    return tmin <= hi && tmax >= lo
  }
  // intersectTri for a double-sided material, without the hit record. Positions are read straight from the
  // arrays (what fromBufferAttribute reads for a plain, unnormalised attribute).
  const plain = !(pos as unknown as { isInterleavedBufferAttribute?: boolean }).isInterleavedBufferAttribute && !pos.normalized && pos.itemSize === 3
  const P = pos.array as ArrayLike<number>, I = index ? (index.array as ArrayLike<number>) : null
  const triHit = (tri: number): boolean => {
    let a = tri * 3, b = a + 1, c = a + 2
    if (I) { a = I[a]; b = I[b]; c = I[c] }
    if (plain) {
      vA.set(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]); vB.set(P[b * 3], P[b * 3 + 1], P[b * 3 + 2]); vC.set(P[c * 3], P[c * 3 + 1], P[c * 3 + 2])
    } else { vA.fromBufferAttribute(pos, a); vB.fromBufferAttribute(pos, b); vC.fromBufferAttribute(pos, c) }
    if (ray.intersectTriangle(vA, vB, vC, false, point) === null) return false
    const d = ray.origin.distanceTo(point)
    return !(d < lo || d > hi)
  }
  const stack: number[] = []
  /** Depth first through one tree, children before siblings; the root's own box is not tested (as raycastFirst). */
  const search = (r: (typeof roots)[number], ox: number, oy: number, oz: number): boolean => {
    const { f32, u16, u32 } = r
    let top = 0
    stack[top++] = 0
    while (top) {
      const n32 = stack[--top], n16 = n32 * 2
      if (u16[n16 + 15] === IS_LEAF) {
        for (let i = u32[n32 + 6], end = i + u16[n16 + 14]; i < end; i++) if (triHit(i)) return true
        continue
      }
      const left = n32 + UINT32_PER_NODE, right = n32 + u32[n32 + 6] * UINT32_PER_NODE
      if (boxHit(f32, right, ox, oy, oz)) stack[top++] = right
      if (boxHit(f32, left, ox, oy, oz)) stack[top++] = left
    }
    return false
  }
  return origin => {
    ray.origin.copy(origin)
    for (const r of roots) if (search(r, origin.x, origin.y, origin.z)) return true
    return false
  }
}
