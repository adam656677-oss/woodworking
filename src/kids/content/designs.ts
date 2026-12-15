// The 3D designs of the starter projects, built with the same helpers as the Master Shop templates.
// Every part is a straight crosscut from standard lumber (no ripping), so a kid can cut it in a miter box.
import type { Board, ButtParams, Joint, Project } from '../../model/types'
import { emptyProject } from '../../model/woods'
import { butt, makeBoard, ORIENT, woodOf } from '../../templates/place'

const GLUE: ButtParams = { fastener: 'glue', count: 0 }
const nails = (count: number): ButtParams => ({ fastener: 'nails', count })
const screws = (count: number): ButtParams => ({ fastener: 'screws', count })

type Built = { boards: Board[]; joints: Joint[] }

function pencilHolder(p: Project): Built {
  const w = woodOf(p.woods, '1x4')
  const H = 4
  // Front and back run the full 3-1/2" width; the sides fit between them; the bottom fits inside.
  const front = makeBoard('Front', w, 3.5, H, ORIENT.uprightX, { x: 0, y: 0, z: 0 })
  const back = makeBoard('Back', w, 3.5, H, ORIENT.uprightX, { x: 0, y: 4.25, z: 0 })
  const left = makeBoard('Side', w, 3.5, H, ORIENT.uprightY, { x: 0, y: 0.75, z: 0 })
  const right = makeBoard('Side', w, 3.5, H, ORIENT.uprightY, { x: 2.75, y: 0.75, z: 0 })
  const bottom = makeBoard('Bottom', w, 3.5, 2, ORIENT.flatX, { x: 0.75, y: 0.75, z: 0 })
  return {
    boards: [front, back, left, right, bottom],
    joints: [
      butt(front, left, nails(2)), butt(front, right, nails(2)), butt(back, left, nails(2)), butt(back, right, nails(2)),
      butt(left, bottom, GLUE), butt(right, bottom, GLUE), butt(front, bottom, GLUE), butt(back, bottom, GLUE)
    ]
  }
}

function ticTacToe(p: Project): Built {
  const w10 = woodOf(p.woods, '1x10')
  const w2 = woodOf(p.woods, '1x2')
  const S = 9.25
  const base = makeBoard('Base', w10, S, S, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  const lines = [2.125, 5.625] // where each 1-1/2" strip starts: squares of 2-1/8", 2" and 2-1/8"
  const z = 0.75
  const boards: Board[] = [base]
  const joints: Joint[] = []
  // Two long strips run left to right; short strips fill the gaps between them the other way.
  for (const y of lines) {
    const s = makeBoard('Long strip', w2, 1.5, S, ORIENT.flatX, { x: 0, y, z })
    boards.push(s)
    joints.push(butt(base, s, GLUE))
  }
  const gaps: [number, number][] = [[0, 2.125], [3.625, 5.625], [7.125, S]]
  for (const x of lines) {
    for (const [y0, y1] of gaps) {
      const s = makeBoard('Short strip', w2, 1.5, y1 - y0, ORIENT.flatY, { x, y: y0, z })
      boards.push(s)
      joints.push(butt(base, s, GLUE))
    }
  }
  return { boards, joints }
}

function birdhouse(p: Project): Built {
  const w6 = woodOf(p.woods, '1x6')
  const w8 = woodOf(p.woods, '1x8')
  const H = 8
  const front = makeBoard('Front', w6, 5.5, H, ORIENT.uprightX, { x: 0, y: 0, z: 0 }, { holes: [{ diameter: 1.25, u: 2.75, v: 6 }] })
  const back = makeBoard('Back', w6, 5.5, H, ORIENT.uprightX, { x: 0, y: 6.25, z: 0 })
  const left = makeBoard('Side', w6, 5.5, H, ORIENT.uprightY, { x: 0, y: 0.75, z: 0 })
  const right = makeBoard('Side', w6, 5.5, H, ORIENT.uprightY, { x: 4.75, y: 0.75, z: 0 })
  // Four 1/4" drain holes in the floor keep rain from pooling.
  const drains = [1, 4.5].flatMap(u => [1, 3].map(v => ({ diameter: 0.25, u, v })))
  const floor = makeBoard('Floor', w6, 5.5, 4, ORIENT.flatX, { x: 0.75, y: 0.75, z: 0 }, { holes: drains })
  const roof = makeBoard('Roof', w8, 7.25, 7.5, ORIENT.flatX, { x: -1, y: -0.125, z: H })
  return {
    boards: [front, back, left, right, floor, roof],
    joints: [
      butt(front, left, nails(3)), butt(front, right, nails(3)), butt(back, left, nails(3)), butt(back, right, nails(3)),
      butt(left, floor, nails(2)), butt(right, floor, nails(2)),
      // The roof is screwed on so it can come off to clean the house out each year.
      butt(roof, front, screws(2)), butt(roof, back, screws(2))
    ]
  }
}

function pictureFrame(p: Project): Built {
  const w = woodOf(p.woods, '1x3')
  // Opening 6-1/2" × 4-1/2" so a 5×7 photo taped behind overlaps by 1/4" all round.
  const top = makeBoard('Rail', w, 2.5, 11.5, ORIENT.flatX, { x: 0, y: 7, z: 0 })
  const bottom = makeBoard('Rail', w, 2.5, 11.5, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  const left = makeBoard('Stile', w, 2.5, 4.5, ORIENT.flatY, { x: 0, y: 2.5, z: 0 })
  const right = makeBoard('Stile', w, 2.5, 4.5, ORIENT.flatY, { x: 9, y: 2.5, z: 0 })
  return {
    boards: [top, bottom, left, right],
    // Glued corners, held by a flat mending plate screwed across each corner on the back.
    joints: [butt(top, left, GLUE), butt(top, right, GLUE), butt(bottom, left, GLUE), butt(bottom, right, GLUE)]
  }
}

function toolbox(p: Project): Built {
  const w6 = woodOf(p.woods, '1x6')
  const w2 = woodOf(p.woods, '1x2')
  const L = 16
  const bottom = makeBoard('Bottom', w6, 5.5, L, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  const endA = makeBoard('End', w6, 5.5, 8, ORIENT.uprightY, { x: 0, y: 0, z: 0.75 })
  const endB = makeBoard('End', w6, 5.5, 8, ORIENT.uprightY, { x: L - 0.75, y: 0, z: 0.75 })
  const front = makeBoard('Side', w6, 5.5, L - 1.5, ORIENT.wallX, { x: 0.75, y: 0, z: 0.75 })
  const back = makeBoard('Side', w6, 5.5, L - 1.5, ORIENT.wallX, { x: 0.75, y: 4.75, z: 0.75 })
  const handle = makeBoard('Handle', w2, 1.5, L - 1.5, ORIENT.wallX, { x: 0.75, y: 2.375, z: 7.25 })
  return {
    boards: [bottom, endA, endB, front, back, handle],
    joints: [
      butt(endA, front, screws(2)), butt(endA, back, screws(2)), butt(endB, front, screws(2)), butt(endB, back, screws(2)),
      butt(bottom, endA, screws(2)), butt(bottom, endB, screws(2)), butt(bottom, front, screws(3)), butt(bottom, back, screws(3)),
      butt(endA, handle, screws(1)), butt(endB, handle, screws(1))
    ]
  }
}

function finishSampler(p: Project): Built {
  // One 1x6 board, marked into four boxes for four finishes.
  const board = makeBoard('Sampler board', woodOf(p.woods, '1x6'), 5.5, 16, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  return { boards: [board], joints: [] }
}

function coasters(p: Project): Built {
  // Four 3-1/2" squares from a 1x4, laid out side by side for the picture.
  const w = woodOf(p.woods, '1x4')
  return { boards: [0, 1, 2, 3].map(i => makeBoard('Coaster', w, 3.5, 3.5, ORIENT.flatX, { x: i * 4.5, y: 0, z: 0 })), joints: [] }
}

function bookends(p: Project): Built {
  // Each bookend: a 6" base and a 6" upright standing on its end, screwed up from underneath. Two of them.
  const w = woodOf(p.woods, '1x6')
  const boards: Board[] = [], joints: Joint[] = []
  for (const x of [0, 10]) {
    const base = makeBoard('Base', w, 5.5, 6, ORIENT.flatY, { x, y: 0, z: 0 })
    const upright = makeBoard('Upright', w, 5.5, 6, ORIENT.uprightX, { x, y: 0, z: 0.75 })
    boards.push(base, upright)
    joints.push(butt(base, upright, screws(2)))
  }
  return { boards, joints }
}

function planter(p: Project): Built {
  // A box from 1x6: ends between the sides, a bottom inside with drain holes, all screwed for the outdoors.
  const w = woodOf(p.woods, '1x6')
  const L = 14
  const front = makeBoard('Side', w, 5.5, L, ORIENT.wallX, { x: 0, y: 0, z: 0 })
  const back = makeBoard('Side', w, 5.5, L, ORIENT.wallX, { x: 0, y: 6.25, z: 0 })
  const endA = makeBoard('End', w, 5.5, 5.5, ORIENT.wallY, { x: 0, y: 0.75, z: 0 })
  const endB = makeBoard('End', w, 5.5, 5.5, ORIENT.wallY, { x: L - 0.75, y: 0.75, z: 0 })
  const holes = [3, 6.25, 9.5].map(v => ({ diameter: 0.5, u: 2.75, v }))
  // Set 3/4" up inside the box so water drains out underneath.
  const bottom = makeBoard('Bottom', w, 5.5, L - 1.5, ORIENT.flatX, { x: 0.75, y: 0.75, z: 0.75 }, { holes })
  return {
    boards: [front, back, endA, endB, bottom],
    joints: [
      butt(front, endA, screws(2)), butt(front, endB, screws(2)), butt(back, endA, screws(2)), butt(back, endB, screws(2)),
      butt(front, bottom, screws(3)), butt(back, bottom, screws(3))
    ]
  }
}

function phoneStand(p: Project): Built {
  // A 1x4 base, a 1x2 lip glued on at the front to stop the phone sliding, and a 1x4 back to lean on.
  const w4 = woodOf(p.woods, '1x4')
  const w2 = woodOf(p.woods, '1x2')
  const base = makeBoard('Base', w4, 3.5, 5.5, ORIENT.flatY, { x: 0, y: 0, z: 0 })
  const lip = makeBoard('Lip', w2, 1.5, 3.5, ORIENT.flatX, { x: 0, y: 0, z: 0.75 })
  const back = makeBoard('Back', w4, 3.5, 5, ORIENT.uprightX, { x: 0, y: 4.75, z: 0.75 })
  return { boards: [base, lip, back], joints: [butt(base, lip, GLUE), butt(base, back, screws(2))] }
}

// ---- More projects: easy (Sawdust Starter), medium (Builder) and hard (Craftsman). ----

function toyBoat(p: Project): Built {
  // A 2x4 hull with a 2x2 cabin glued and nailed on top. The bow is sawn to a point.
  const hull = makeBoard('Hull', woodOf(p.woods, '2x4'), 3.5, 10, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  const cabin = makeBoard('Cabin', woodOf(p.woods, '2x2'), 1.5, 4, ORIENT.flatX, { x: 2, y: 1, z: 1.5 })
  return { boards: [hull, cabin], joints: [butt(hull, cabin, nails(2))] }
}

function bugHotel(p: Project): Built {
  // An open 1x6 box with a shelf in the middle, to be stuffed with sticks, pine cones and bark.
  const w = woodOf(p.woods, '1x6')
  const floor = makeBoard('Floor', w, 5.5, 8, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  const left = makeBoard('Side', w, 5.5, 8, ORIENT.uprightY, { x: 0, y: 0, z: 0.75 })
  const right = makeBoard('Side', w, 5.5, 8, ORIENT.uprightY, { x: 7.25, y: 0, z: 0.75 })
  const shelf = makeBoard('Shelf', w, 5.5, 6.5, ORIENT.flatX, { x: 0.75, y: 0, z: 4.5 })
  const roof = makeBoard('Roof', w, 5.5, 8, ORIENT.flatX, { x: 0, y: 0, z: 8.75 })
  return {
    boards: [floor, left, right, shelf, roof],
    joints: [butt(floor, left, nails(2)), butt(floor, right, nails(2)), butt(roof, left, nails(2)), butt(roof, right, nails(2)), butt(left, shelf, nails(2)), butt(right, shelf, nails(2))]
  }
}

function blocks(p: Project): Built {
  // A starter set: four 2x4 cubes-ish, four long 2x4 blocks and four little 2x2 cubes.
  const w4 = woodOf(p.woods, '2x4'), w2 = woodOf(p.woods, '2x2')
  const boards: Board[] = []
  for (let i = 0; i < 4; i++) boards.push(makeBoard('Square block', w4, 3.5, 3.5, ORIENT.flatX, { x: i * 4.5, y: 0, z: 0 }))
  for (let i = 0; i < 4; i++) boards.push(makeBoard('Long block', w4, 3.5, 7, ORIENT.flatX, { x: (i % 2) * 8, y: 4.5 + Math.floor(i / 2) * 4.5, z: 0 }))
  for (let i = 0; i < 4; i++) boards.push(makeBoard('Little cube', w2, 1.5, 1.5, ORIENT.flatX, { x: i * 2.5, y: 14, z: 0 }))
  return { boards, joints: [] }
}

function stringArt(p: Project): Built {
  return { boards: [makeBoard('Board', woodOf(p.woods, '1x8'), 7.25, 12, ORIENT.flatX, { x: 0, y: 0, z: 0 })], joints: [] }
}

function plantMarkers(p: Project): Built {
  const w = woodOf(p.woods, '1x2')
  return { boards: [0, 1, 2, 3, 4, 5].map(i => makeBoard('Marker', w, 1.5, 10, ORIENT.flatY, { x: i * 2.5, y: 0, z: 0 })), joints: [] }
}

function feederTray(p: Project): Built {
  // A 1x8 floor with a 1x2 rim nailed around the top so seed doesn't blow off.
  const floor = makeBoard('Floor', woodOf(p.woods, '1x8'), 7.25, 12, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  const w2 = woodOf(p.woods, '1x2')
  const front = makeBoard('Long rim', w2, 1.5, 12, ORIENT.wallX, { x: 0, y: 0, z: 0.75 })
  const back = makeBoard('Long rim', w2, 1.5, 12, ORIENT.wallX, { x: 0, y: 6.5, z: 0.75 })
  const endA = makeBoard('Short rim', w2, 1.5, 5.75, ORIENT.wallY, { x: 0, y: 0.75, z: 0.75 })
  const endB = makeBoard('Short rim', w2, 1.5, 5.75, ORIENT.wallY, { x: 11.25, y: 0.75, z: 0.75 })
  return {
    boards: [floor, front, back, endA, endB],
    joints: [butt(floor, front, nails(3)), butt(floor, back, nails(3)), butt(floor, endA, nails(2)), butt(floor, endB, nails(2))]
  }
}

function nameSign(p: Project): Built {
  return { boards: [makeBoard('Sign', woodOf(p.woods, '1x6'), 5.5, 16, ORIENT.flatX, { x: 0, y: 0, z: 0 })], joints: [] }
}

function stepStool(p: Project): Built {
  // Two 1x10 legs, a 1x10 top and two 1x4 aprons that keep it from racking. Glued and screwed.
  const w10 = woodOf(p.woods, '1x10'), w4 = woodOf(p.woods, '1x4')
  const H = 8.25
  const legA = makeBoard('Leg', w10, 9.25, H, ORIENT.uprightY, { x: 1.5, y: 0, z: 0 })
  const legB = makeBoard('Leg', w10, 9.25, H, ORIENT.uprightY, { x: 13.75, y: 0, z: 0 })
  const top = makeBoard('Top', w10, 9.25, 16, ORIENT.flatX, { x: 0, y: 0, z: H })
  const front = makeBoard('Apron', w4, 3.5, 11.5, ORIENT.wallX, { x: 2.25, y: 0, z: H - 3.5 })
  const back = makeBoard('Apron', w4, 3.5, 11.5, ORIENT.wallX, { x: 2.25, y: 8.5, z: H - 3.5 })
  return {
    boards: [legA, legB, top, front, back],
    joints: [
      butt(top, legA, screws(3)), butt(top, legB, screws(3)), butt(top, front, screws(3)), butt(top, back, screws(3)),
      butt(legA, front, screws(2)), butt(legB, front, screws(2)), butt(legA, back, screws(2)), butt(legB, back, screws(2))
    ]
  }
}

function raceCar(p: Project): Built {
  // A 2x4 body with a 2x2 cockpit. Axle holes go through the body's sides; wheels are bought toy wheels.
  const body = makeBoard('Body', woodOf(p.woods, '2x4'), 3.5, 7, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  const cockpit = makeBoard('Cockpit', woodOf(p.woods, '2x2'), 1.5, 2.5, ORIENT.flatX, { x: 3, y: 1, z: 1.5 })
  return { boards: [body, cockpit], joints: [butt(body, cockpit, GLUE)] }
}

function pegRack(p: Project): Built {
  // A 1x4 board with five 1/2" holes for dowel pegs, hung on the wall with two screws.
  const holes = [3, 6, 9, 12, 15].map(v => ({ diameter: 0.5, u: 1.75, v }))
  return { boards: [makeBoard('Rack', woodOf(p.woods, '1x4'), 3.5, 18, ORIENT.wallX, { x: 0, y: 0, z: 0 }, { holes })], joints: [] }
}

function deskOrganizer(p: Project): Built {
  // A 1x6 base, a 1x4 back and ends, and two dividers that make three slots.
  const w6 = woodOf(p.woods, '1x6'), w4 = woodOf(p.woods, '1x4')
  const base = makeBoard('Base', w6, 5.5, 12, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  const back = makeBoard('Back', w4, 3.5, 12, ORIENT.wallX, { x: 0, y: 4.75, z: 0.75 })
  const parts = [0, 4, 8, 11.25].map((x, i) => makeBoard(i === 0 || i === 3 ? 'End' : 'Divider', w4, 3.5, 4.75, ORIENT.wallY, { x, y: 0, z: 0.75 }))
  return {
    boards: [base, back, ...parts],
    joints: [butt(base, back, GLUE), ...parts.flatMap(d => [butt(base, d, GLUE), butt(back, d, GLUE)])]
  }
}

function ringToss(p: Project): Built {
  // A 1x8 base with a 2x2 post screwed up from underneath. Rope rings are tied, not made of wood.
  const base = makeBoard('Base', woodOf(p.woods, '1x8'), 7.25, 10, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  const post = makeBoard('Post', woodOf(p.woods, '2x2'), 1.5, 12, ORIENT.uprightY, { x: 4.25, y: 2.875, z: 0.75 })
  return { boards: [base, post], joints: [butt(base, post, screws(2))] }
}

function marbleRun(p: Project): Built {
  // A 1x12 backboard standing up, with four 1x2 ramps screwed on from behind, each sloping the other way.
  const back = makeBoard('Backboard', woodOf(p.woods, '1x12'), 11.25, 24, ORIENT.uprightX, { x: 0, y: 0.75, z: 0 })
  const w2 = woodOf(p.woods, '1x2')
  const ramps = [4, 9, 14, 19].map((z, i) => makeBoard('Ramp', w2, 1.5, 9, ORIENT.wallX, { x: i % 2 ? 2.25 : 0, y: 0, z }))
  return { boards: [back, ...ramps], joints: ramps.map(r => butt(back, r, screws(2))) }
}

function coveredFeeder(p: Project): Built {
  // A 1x8 floor, four 2x2 corner posts and a 1x8 roof that overhangs to keep seed dry.
  const w8 = woodOf(p.woods, '1x8'), w2 = woodOf(p.woods, '2x2')
  const floor = makeBoard('Floor', w8, 7.25, 10, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  const posts = [[0, 0], [8.5, 0], [0, 5.75], [8.5, 5.75]].map(([x, y]) => makeBoard('Post', w2, 1.5, 8, ORIENT.uprightY, { x, y, z: 0.75 }))
  const roof = makeBoard('Roof', w8, 7.25, 12, ORIENT.flatX, { x: -1, y: 0, z: 8.75 })
  return { boards: [floor, ...posts, roof], joints: posts.flatMap(q => [butt(floor, q, screws(1)), butt(roof, q, screws(1))]) }
}

function animalPuzzle(p: Project): Built {
  // One 1x8 board; the animal and its pieces are cut on the scroll saw from the printed pattern.
  return { boards: [makeBoard('Puzzle board', woodOf(p.woods, '1x8'), 7.25, 10, ORIENT.flatX, { x: 0, y: 0, z: 0 })], joints: [] }
}

function treasureBox(p: Project): Built {
  // A 1x6 box on a 1x8 bottom, with a 1x8 lid on two small hinges.
  const w6 = woodOf(p.woods, '1x6'), w8 = woodOf(p.woods, '1x8')
  const bottom = makeBoard('Bottom', w8, 7.25, 12, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  const front = makeBoard('Side', w6, 5.5, 12, ORIENT.wallX, { x: 0, y: 0, z: 0.75 })
  const back = makeBoard('Side', w6, 5.5, 12, ORIENT.wallX, { x: 0, y: 6.5, z: 0.75 })
  const endA = makeBoard('End', w6, 5.5, 5.75, ORIENT.wallY, { x: 0, y: 0.75, z: 0.75 })
  const endB = makeBoard('End', w6, 5.5, 5.75, ORIENT.wallY, { x: 11.25, y: 0.75, z: 0.75 })
  const lid = makeBoard('Lid', w8, 7.25, 12, ORIENT.flatX, { x: 0, y: 0, z: 6.25 })
  return {
    boards: [bottom, front, back, endA, endB, lid],
    joints: [
      butt(front, endA, screws(2)), butt(front, endB, screws(2)), butt(back, endA, screws(2)), butt(back, endB, screws(2)),
      butt(bottom, front, screws(3)), butt(bottom, back, screws(3))
    ]
  }
}

function bandShooter(p: Project): Built {
  // A 1x2 barrel glued and screwed onto a 1x3 handle. The trigger is a clothespin glued to the back.
  const handle = makeBoard('Handle', woodOf(p.woods, '1x3'), 2.5, 5, ORIENT.uprightX, { x: 0, y: 0.375, z: 0 })
  const barrel = makeBoard('Barrel', woodOf(p.woods, '1x2'), 1.5, 12, ORIENT.flatX, { x: 0, y: 0, z: 5 })
  return { boards: [handle, barrel], joints: [butt(barrel, handle, screws(2))] }
}

function catapult(p: Project): Built {
  // A 1x4 base, two 1x2 uprights with a crossbar, and a 1x2 arm that pivots on a bolt between them.
  const w4 = woodOf(p.woods, '1x4'), w2 = woodOf(p.woods, '1x2')
  const base = makeBoard('Base', w4, 3.5, 14, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  const upA = makeBoard('Upright', w2, 1.5, 6, ORIENT.uprightX, { x: 6, y: 0, z: 0.75 })
  const upB = makeBoard('Upright', w2, 1.5, 6, ORIENT.uprightX, { x: 6, y: 2.75, z: 0.75 })
  const bar = makeBoard('Crossbar', w2, 1.5, 3.5, ORIENT.flatY, { x: 6, y: 0, z: 6.75 })
  const arm = makeBoard('Arm', w2, 1.5, 12, ORIENT.flatX, { x: 1, y: 1, z: 0.75 })
  return { boards: [base, upA, upB, bar, arm], joints: [butt(base, upA, screws(2)), butt(base, upB, screws(2)), butt(bar, upA, screws(1)), butt(bar, upB, screws(1))] }
}

function bookcase(p: Project): Built {
  // Two 1x10 sides and three 1x10 shelves, glued and screwed through the sides.
  const w = woodOf(p.woods, '1x10')
  const H = 24
  const left = makeBoard('Side', w, 9.25, H, ORIENT.uprightY, { x: 0, y: 0, z: 0 })
  const right = makeBoard('Side', w, 9.25, H, ORIENT.uprightY, { x: 17.25, y: 0, z: 0 })
  const shelves = [2, 12, H - 0.75].map(z => makeBoard('Shelf', w, 9.25, 16.5, ORIENT.flatX, { x: 0.75, y: 0, z }))
  return { boards: [left, right, ...shelves], joints: shelves.flatMap(s => [butt(left, s, screws(3)), butt(right, s, screws(3))]) }
}

function dollhouse(p: Project): Built {
  // Two 1x12 walls, a floor, a middle floor and a flat roof: two rooms you can reach into from the front.
  const w = woodOf(p.woods, '1x12')
  const floor = makeBoard('Floor', w, 11.25, 18, ORIENT.flatX, { x: 0, y: 0, z: 0 })
  const left = makeBoard('Wall', w, 11.25, 18, ORIENT.uprightY, { x: 0, y: 0, z: 0.75 })
  const right = makeBoard('Wall', w, 11.25, 18, ORIENT.uprightY, { x: 17.25, y: 0, z: 0.75 })
  const middle = makeBoard('Upstairs floor', w, 11.25, 16.5, ORIENT.flatX, { x: 0.75, y: 0, z: 9 })
  const roof = makeBoard('Roof', w, 11.25, 18, ORIENT.flatX, { x: 0, y: 0, z: 18.75 })
  return {
    boards: [floor, left, right, middle, roof],
    joints: [butt(floor, left, screws(3)), butt(floor, right, screws(3)), butt(roof, left, screws(3)), butt(roof, right, screws(3)), butt(left, middle, screws(2)), butt(right, middle, screws(2))]
  }
}

function kidBench(p: Project): Built {
  // A 1x10 top on two 1x10 legs (with jigsaw-cut arches at the bottom) and a 1x4 apron front and back.
  const w10 = woodOf(p.woods, '1x10'), w4 = woodOf(p.woods, '1x4')
  const H = 11.25
  const legA = makeBoard('Leg', w10, 9.25, H, ORIENT.uprightY, { x: 2, y: 0, z: 0 })
  const legB = makeBoard('Leg', w10, 9.25, H, ORIENT.uprightY, { x: 21.25, y: 0, z: 0 })
  const top = makeBoard('Seat', w10, 9.25, 24, ORIENT.flatX, { x: 0, y: 0, z: H })
  const front = makeBoard('Apron', w4, 3.5, 18.5, ORIENT.wallX, { x: 2.75, y: 0, z: H - 3.5 })
  const back = makeBoard('Apron', w4, 3.5, 18.5, ORIENT.wallX, { x: 2.75, y: 8.5, z: H - 3.5 })
  return {
    boards: [legA, legB, top, front, back],
    joints: [
      butt(top, legA, screws(3)), butt(top, legB, screws(3)), butt(top, front, screws(3)), butt(top, back, screws(3)),
      butt(legA, front, screws(2)), butt(legB, front, screws(2)), butt(legA, back, screws(2)), butt(legB, back, screws(2))
    ]
  }
}

export const DESIGNS: Record<string, (p: Project) => Built> = {
  coasters, bookends, planter, 'phone-stand': phoneStand,
  'pencil-holder': pencilHolder,
  'tic-tac-toe': ticTacToe,
  birdhouse,
  'picture-frame': pictureFrame,
  toolbox,
  'finish-sampler': finishSampler,
  'toy-boat': toyBoat, 'bug-hotel': bugHotel, blocks, 'string-art': stringArt, 'plant-markers': plantMarkers,
  'feeder-tray': feederTray, 'name-sign': nameSign,
  'step-stool': stepStool, 'race-car': raceCar, 'peg-rack': pegRack, 'desk-organizer': deskOrganizer,
  'ring-toss': ringToss, 'marble-run': marbleRun, 'covered-feeder': coveredFeeder,
  'animal-puzzle': animalPuzzle, 'treasure-box': treasureBox, 'band-shooter': bandShooter, catapult,
  bookcase, dollhouse, 'kid-bench': kidBench
}

/** A fresh project holding the starter project's design. */
export function buildDesign(id: string, name: string): Project {
  const build = DESIGNS[id]
  if (!build) throw new Error(`No design for ${id}`)
  const p = emptyProject(name)
  return { ...p, ...build(p) }
}
