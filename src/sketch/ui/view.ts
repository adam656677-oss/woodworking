// The flat sheet's view (the kids' Draw It! board): zoom and pan, and typed sizes.
import { parseInches } from '../../model/units'
import { sketchBounds } from '../freehand'
import type { Sketch } from '../types'

export type View = { scale: number; ox: number; oy: number }

export function parseIn(t: string): number | null {
  const r = parseInches(t)
  return r.ok ? r.value : null
}

/** Zoom and pan so the whole drawing fits a w × h px sheet. */
export function fitView(sk: Sketch, w: number, h: number): View {
  const has = sk.entities.length > 0
  const b = has ? sketchBounds(sk) : { minX: 0, minY: 0, maxX: 24, maxY: 12 }
  const bw = Math.max(1, b.maxX - b.minX), bh = Math.max(1, b.maxY - b.minY)
  const scale = Math.max(2, Math.min(200, Math.min((w - 120) / bw, (h - 120) / bh)))
  return { scale, ox: (w - bw * scale) / 2 - b.minX * scale, oy: (h + bh * scale) / 2 + b.minY * scale }
}
