// Simple 3D teaching models of joints: each part is a few boxes, extruded outlines and dowels, in inches. Part B
// pulls away from part A along `apart`, the way the joint goes together.

export type V3 = [number, number, number]
export type Solid =
  | { box: V3; size: V3 }
  /** An outline extruded along an axis. The outline's two coordinates are the other two axes in order (x: y,z; y: x,z; z: x,y). */
  | { prism: [number, number][]; axis: 'x' | 'y' | 'z'; from: number; to: number }
  | { dowel: V3; r: number; axis: 'x' | 'y' | 'z'; len: number }
export type JointModel = { a: Solid[]; b: Solid[]; apart: V3; note?: string }

const B = (x: number, y: number, z: number, w: number, d: number, h: number): Solid => ({ box: [x, y, z], size: [w, d, h] })

/** Boxes for a range of z cut into alternating fingers (for box joints): even fingers to `even`, odd to `odd`. */
function fingers(x: number, y: number, w: number, d: number, h: number, n: number, even: Solid[], odd: Solid[]) {
  for (let i = 0; i < n; i++) (i % 2 ? odd : even).push(B(x, y, (i * h) / n, w, d, h / n))
}

const t = 0.75

export const MODELS: Record<string, JointModel> = {
  // A bottom board with B standing on its end at the left.
  butt: { a: [B(0, 0, 0, 8, 3.5, t)], b: [B(0, 0, t, t, 3.5, 6)], apart: [0, 0, 1] },
  edge: { a: [B(0, 0, 0, 10, 3, t)], b: [B(0, 3, 0, 10, 3, t)], apart: [0, 1, 0] },
  dowel: { a: [B(0, 0, 0, 10, 3, t)], b: [B(0, 3, 0, 10, 3, t), ...[2, 5, 8].map(x => ({ dowel: [x, 3, t / 2] as V3, r: 0.1875, axis: 'y' as const, len: -1 }))], apart: [0, 1, 0] },
  // A keeps the other half of each biscuit's slot.
  biscuit: { a: [B(0, 0, 0, 10, 2.5, t), B(0, 2.5, 0, 10, 0.5, t / 2 - 0.08), B(0, 2.5, t / 2 + 0.08, 10, 0.5, t / 2 - 0.08), B(0, 2.5, t / 2 - 0.08, 2, 0.5, 0.16), B(4.1, 2.5, t / 2 - 0.08, 1.9, 0.5, 0.16), B(8.1, 2.5, t / 2 - 0.08, 1.9, 0.5, 0.16)], b: [B(0, 3, 0, 10, 3, t), B(2, 2.5, t / 2 - 0.08, 2.1, 0.5, 0.16), B(6, 2.5, t / 2 - 0.08, 2.1, 0.5, 0.16)], apart: [0, 1, 0] },
  pocket: { a: [B(0, 0, 0, 8, 3.5, t)], b: [B(0, 0, t, t, 3.5, 6), { dowel: [t / 2, 1, t + 0.2], r: 0.08, axis: 'z', len: -1.1 }, { dowel: [t / 2, 2.5, t + 0.2], r: 0.08, axis: 'z', len: -1.1 }], apart: [0, 0, 1], note: 'Screws drawn straight here; in the real joint they go in at about 15° from a pocket in the back.' },
  // Two 1-1/2" beams crossing, each notched half way.
  crosslap: { a: [B(0, 3.25, 0, 3.25, 3.5, 1.5), B(6.75, 3.25, 0, 3.25, 3.5, 1.5), B(3.25, 3.25, 0, 3.5, 3.5, 0.75)], b: [B(3.25, 0, 0, 3.5, 3.25, 1.5), B(3.25, 6.75, 0, 3.5, 3.25, 1.5), B(3.25, 3.25, 0.75, 3.5, 3.5, 0.75)], apart: [0, 0, 1] },
  endlap: { a: [B(3.5, 0, 0, 6.5, 3.5, 1.5), B(0, 0, 0, 3.5, 3.5, 0.75)], b: [B(0, 3.5, 0, 3.5, 6.5, 1.5), B(0, 0, 0.75, 3.5, 3.5, 0.75)], apart: [0, 0, 1] },
  // Frames in the x-z plane, 1-1/2" thick in y. A is the rail along x, B the stile along z.
  bridle: { a: [B(3, 0, 0, 7, 1.5, 3), B(0, 0.5, 0, 3, 0.5, 3)], b: [B(0, 0, 3, 3, 1.5, 7), B(0, 0, 0, 3, 0.5, 3), B(0, 1, 0, 3, 0.5, 3)], apart: [0, 0, -1] },
  mt: { a: [B(0, 0, 0, 1.5, 1.5, 12), B(1.5, 0, 0, 1.5, 1.5, 6.5), B(1.5, 0, 8.5, 1.5, 1.5, 3.5), B(1.5, 0, 6.5, 1.5, 0.5, 2), B(1.5, 1, 6.5, 1.5, 0.5, 2)], b: [B(3, 0, 6, 9, 1.5, 3), B(1.5, 0.5, 6.5, 1.5, 0.5, 2)], apart: [1, 0, 0] },
  throughmt: { a: [B(0, 0, 0, 3, 1.5, 6.5), B(0, 0, 8.5, 3, 1.5, 3.5), B(0, 0, 6.5, 3, 0.5, 2), B(0, 1, 6.5, 3, 0.5, 2)], b: [B(3, 0, 6, 9, 1.5, 3), B(-0.25, 0.5, 6.5, 3.25, 0.5, 2)], apart: [1, 0, 0] },
  // A carcase side (x 0 to 3/4) and a shelf.
  dado: { a: [B(0, 0, 0, 0.375, 10, 12), B(0.375, 0, 0, 0.375, 10, 5), B(0.375, 0, 5.75, 0.375, 10, 6.25)], b: [B(0.375, 0, 5, 10, 10, t)], apart: [1, 0, 0] },
  rabbet: { a: [B(0, 0, 0, 0.375, 10, 12), B(0.375, 0, 0, 0.375, 10, 11.25)], b: [B(0.375, 0, 11.25, 10, 10, t)], apart: [1, 0, 0] },
  // Boards edge to edge: A has the groove, B the tongue.
  tg: { a: [B(0, 0, 0, 10, 3, 0.25), B(0, 0, 0.5, 10, 3, 0.25), B(0, 0, 0.25, 10, 2.625, 0.25)], b: [B(0, 3, 0, 10, 3, t), B(0, 2.625, 0.25, 10, 0.375, 0.25)], apart: [0, 1, 0] },
  shiplap: { a: [B(0, 0, 0, 10, 3, 0.375), B(0, 0, 0.375, 10, 2.625, 0.375)], b: [B(0, 3, 0, 10, 3, t), B(0, 2.625, 0.375, 10, 0.375, 0.375)], apart: [0, 0, 1] },
  // A splice: two beams end to end with a long sloped joint (8" long on a 1-1/2" beam).
  scarf: { a: [{ prism: [[0, 0], [8, 0], [4, 1.5], [0, 1.5]], axis: 'y', from: 0, to: 3.5 }], b: [{ prism: [[8, 0], [12, 0], [12, 1.5], [4, 1.5]], axis: 'y', from: 0, to: 3.5 }], apart: [0, 0, 1] },
  miter: { a: [{ prism: [[0, 0], [8, 0], [8, t], [t, t]], axis: 'z', from: 0, to: 3 }], b: [{ prism: [[0, 0], [t, t], [t, 8], [0, 8]], axis: 'z', from: 0, to: 3 }], apart: [-1, 1, 0] },
  // A corner of a box, 4" tall: A runs along x, B along y, each 3/4" thick.
  box: (() => { const a: Solid[] = [B(t, 0, 0, 7.25, t, 4)], b: Solid[] = [B(0, t, 0, t, 7.25, 4)]; fingers(0, 0, t, t, 4, 7, a, b); return { a, b, apart: [0, 1, 0] as V3 } })(),
  // Through dovetail: three tails on A that flare toward its end; B holds the pins.
  dovetail: (() => {
    const a: Solid[] = [B(t, 0, 0, 7.25, t, 4)], b: Solid[] = [B(0, t, 0, t, 7.25, 4)]
    const tails = [[0.4, 1.2], [1.6, 2.4], [2.8, 3.6]]
    const flare = t / 7 // about 1:7 over the 3/4" of B's thickness
    let z = 0
    for (const [lo, hi] of tails) {
      a.push({ prism: [[t, lo + flare], [t, hi - flare], [0, hi], [0, lo]], axis: 'y', from: 0, to: t })
      b.push({ prism: [[0, z], [0, lo], [t, lo + flare], [t, Math.max(0, z - flare)]], axis: 'y', from: 0, to: t })
      z = hi
    }
    b.push({ prism: [[0, z], [t, z - flare], [t, 4], [0, 4]], axis: 'y', from: 0, to: t })
    return { a, b, apart: [0, 1, 0] as V3 }
  })(),
  // Bending and laminating, shown as the bent piece's parts.
  kerf: { a: [B(0, 0, 0.5, 12, 3, 0.25), ...Array.from({ length: 11 }, (_, i) => B(i + 0.06, 0, 0, 0.88, 3, 0.5))], b: [], apart: [0, 0, 1], note: 'Kerfs cut most of the way through let the board bend toward them.' },
  lam: { a: Array.from({ length: 6 }, (_, i) => B(0, 0, i * 0.125, 12, 3, 0.125)), b: [], apart: [0, 0, 1], note: 'Thin strips glued over a curved form hold the curve once the glue sets.' },
  cooper: (() => {
    const n = 8, R = 3, th = 0.75, a: Solid[] = []
    for (let i = 0; i < n / 2 + 1; i++) {
      const a0 = (i / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2
      const p = (ang: number, r: number): [number, number] => [r * Math.cos(ang), r * Math.sin(ang)]
      a.push({ prism: [p(a0, R), p(a1, R), p(a1, R - th), p(a0, R - th)], axis: 'z', from: 0, to: 6 })
    }
    return { a, b: [], apart: [0, 0, 1] as V3, note: 'Staves with their edges beveled at 180° ÷ staves (22.5° for 8) make a curved door or a round column.' }
  })()
}
