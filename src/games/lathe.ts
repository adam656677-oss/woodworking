// Lathe Turning: a spinning blank, a target shape, and a gouge that takes wood off where it touches.
// Radii are fractions of the blank's radius (1 = the square blank's size), along the blank from 0 to 1.
export const SAMPLES = 61
/** The tool rest: the gouge can't reach in closer than this to the centre. */
export const TOOL_REACH = 0.12
export type Blank = { radii: number[] }
export type Target = { id: string; name: string; level: 'Easy' | 'Medium' | 'Hard'; radii: number[] }

const shape = (f: (t: number) => number) => Array.from({ length: SAMPLES }, (_, i) => Math.min(1, Math.max(TOOL_REACH, f(i / (SAMPLES - 1)))))
const bump = (t: number, c: number, w: number) => Math.exp(-(((t - c) / w) ** 2))
/** 0 before a, 1 after b, a smooth S-curve between. */
const ease = (a: number, b: number, t: number) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x) }
/** Half of a ball: full `r` at the centre c, down to 0 at c ± w. */
const ball = (t: number, c: number, w: number, r: number) => r * Math.sqrt(Math.max(0, 1 - ((t - c) / w) ** 2))

export const LATHE_TARGETS: Target[] = [
  // A pen: a slim barrel with a raised centre band, tapering to the nib.
  { id: 'pen', name: 'Pen', level: 'Easy', radii: shape(t => 0.24 + 0.16 * bump(t, 0.5, 0.05) + 0.04 * Math.sin(t * Math.PI) - 0.12 * Math.max(0, t - 0.8) / 0.2) },
  { id: 'bowl', name: 'Little bowl', level: 'Easy', radii: shape(t => 0.25 + 0.7 * Math.sqrt(Math.max(0, Math.sin(Math.min(1, t * 1.05) * Math.PI / 2)))) },
  { id: 'candle', name: 'Candlestick', level: 'Medium', radii: shape(t => 0.75 * bump(t, 0.05, 0.12) + 0.32 + 0.22 * bump(t, 0.45, 0.07) + 0.45 * bump(t, 0.95, 0.08) - 0.12 * bump(t, 0.25, 0.1)) },
  // A spinning top: a short handle, a wide body, and a cone down to the point it spins on.
  { id: 'top', name: 'Spinning top', level: 'Easy', radii: shape(t => t < 0.28 ? 0.18 : 0.18 + 0.62 * ease(0.28, 0.45, t) - 0.7 * ease(0.5, 1, t)) },
  // A mushroom: a straight stem under a round cap.
  { id: 'mushroom', name: 'Mushroom', level: 'Easy', radii: shape(t => Math.max(0.24 + 0.1 * ease(0, 0.5, 1 - t) * 0.6, ball(t, 0.6, 0.4, 0.82) * ease(0.5, 0.6, t))) },
  // A honey dipper: a slim handle and a head of even rings made with the parting tool.
  { id: 'dipper', name: 'Honey dipper', level: 'Medium', radii: shape(t => t < 0.5 ? 0.18 + 0.06 * bump(t, 0.03, 0.04) : 0.18 + ease(0.5, 0.56, t) * (1 - ease(0.94, 1, t)) * (0.32 + 0.14 * Math.cos((t - 0.56) * 2 * Math.PI * 5))) },
  // A rolling pin: two handles and one long straight barrel.
  { id: 'rollingpin', name: 'Rolling pin', level: 'Medium', radii: shape(t => 0.24 + 0.46 * ease(0.16, 0.22, t) * (1 - ease(0.78, 0.84, t))) },
  // A chess pawn: a wide base, a cove, a collar bead, a neck and a round head.
  { id: 'pawn', name: 'Chess pawn', level: 'Medium', radii: shape(t => Math.max(0.2 + 0.55 * bump(t, 0.04, 0.1) - 0.04 * ease(0.1, 0.5, t) + 0.26 * bump(t, 0.52, 0.035), ball(t, 0.78, 0.2, 0.46))) },
  // A mini baseball bat: knob, thin handle, a long smooth taper up to the barrel, a rounded end.
  { id: 'bat', name: 'Mini baseball bat', level: 'Hard', radii: shape(t => 0.2 + 0.2 * bump(t, 0.03, 0.035) + 0.4 * ease(0.3, 0.85, t) - 0.25 * ease(0.94, 1, t)) },
  // A hanging ornament: a little finial, a ball, then a long thin icicle with tiny beads.
  { id: 'ornament', name: 'Ornament', level: 'Hard', radii: shape(t => Math.max(0.15 + 0.14 * bump(t, 0.05, 0.025) + 0.1 * bump(t, 0.62, 0.018) + 0.07 * bump(t, 0.76, 0.015) - 0.03 * ease(0.5, 1, t), ball(t, 0.3, 0.2, 0.72))) }
]

export const newBlank = (_t?: Target): Blank => ({ radii: Array(SAMPLES).fill(1) })

/** One pass of the gouge at `at` (0–1 along the blank) with this much pressure (0–1): a little wood comes off near it. */
export function cut(b: Blank, at: number, pressure: number, seconds = 1 / 60): Blank {
  const c = at * (SAMPLES - 1)
  // The same speed at any screen refresh rate: 0.05 a frame at 60 frames a second.
  const take = 3 * Math.min(seconds, 0.1) * Math.max(0, Math.min(1, pressure))
  return { radii: b.radii.map((r, i) => {
    const d = Math.abs(i - c)
    if (d > 2.5) return r
    return Math.max(TOOL_REACH, r - take * Math.exp(-((d / 1.2) ** 2)))
  }) }
}

/**
 * How close the turning is to the target (100 = exactly), and where it went too deep (0–1 along). Wood taken
 * past the line counts double — it can't be put back — and each spot is measured against the worst it could be.
 */
export function score(b: Blank, t: Target): { percent: number; tooDeep: number[] } {
  let miss = 0
  const tooDeep: number[] = []
  b.radii.forEach((r, i) => {
    const want = t.radii[i]
    // Each spot: 0 when right on the line, 1 when as far off as it could be. Wood left on is measured against
    // the uncut blank; wood taken past the line counts double against what was there to lose.
    miss += r >= want ? (r - want) / Math.max(1 - want, 1e-9) : Math.min(1, (2 * (want - r)) / Math.max(want - TOOL_REACH, 1e-9))
    if (r < want - 0.03) tooDeep.push(i / (SAMPLES - 1))
  })
  return { percent: Math.round(100 * Math.max(0, 1 - miss / b.radii.length)), tooDeep }
}
