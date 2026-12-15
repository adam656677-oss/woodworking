// Joint suggestions: every pair of parts that touch but have no joint yet, with the joint a woodworker would usually
// reach for there. Used after modeling in 3D, where solids are placed against each other but nothing says how they join.
import { contactBetween, jointOffers, type Contact } from '../model/contact'
import { worldBox } from '../model/geometry'
import { addJoint } from '../model/ops'
import type { Board, JointType, Project } from '../model/types'

export type Suggestion = {
  /** The part the joint is cut in (a dado's or rabbet's host), and the part that goes into it. */
  host: string
  partner: string
  contact: Contact['kind']
  offers: JointType[]
  pick: JointType
  why: string
}

export const JOINT_NAMES: Record<JointType, string> = {
  butt: 'Butt (glue/screws)', dado: 'Dado', rabbet: 'Rabbet', pocketScrew: 'Pocket screws', miter: 'Miter', joinery: 'Joinery'
}

export const CONTACT_NAMES: Record<Contact['kind'], string> = {
  endToFace: 'end meets a face', edgeToFace: 'edge meets a face', faceToFace: 'faces together', cornerEnds: 'a corner',
  endToEdge: 'end meets an edge', edgeToEdge: 'edges together', endToEnd: 'ends together'
}

const THIN = 0.5 // a back or a drawer bottom, not a structural board

/** The joint to suggest where these two parts meet, and why, from what the contact allows. */
export function pickJoint(c: Contact, host: Board, partner: Board): { pick: JointType; why: string } {
  const offers = jointOffers(c)
  const has = (t: JointType) => offers.includes(t)
  const thickHost = host.thickness >= 0.5
  switch (c.kind) {
    case 'endToFace':
      // A shelf or divider into a side: a dado holds it and lines it up; at the very end of the side, a rabbet.
      if (thickHost && c.nearHostEnd && has('rabbet')) return { pick: 'rabbet', why: 'At the end of a side, a rabbet locks the top or bottom in.' }
      if (thickHost && has('dado')) return { pick: 'dado', why: 'A dado carries the shelf\'s load and squares the case.' }
      return { pick: has('pocketScrew') ? 'pocketScrew' : 'butt', why: 'The board is too thin for a groove; screw it from behind.' }
    case 'edgeToFace':
      // A back panel's edge into the case side sits in a rabbet; a thick board's edge just butts.
      if (partner.thickness <= THIN && has('rabbet')) return { pick: 'rabbet', why: 'A thin back sits in a rabbet so its edge is hidden.' }
      return { pick: 'butt', why: 'Glue and screw the edge to the face.' }
    case 'endToEdge':
      return { pick: has('pocketScrew') ? 'pocketScrew' : 'butt', why: 'Face-frame style: pocket screws from the hidden side.' }
    case 'cornerEnds':
      if (c.hostSurface === 'face' && has('rabbet')) return { pick: 'rabbet', why: 'A rabbeted corner is strong and easy to line up.' }
      return { pick: has('miter') ? 'miter' : 'butt', why: 'A frame corner looks best mitered.' }
    case 'faceToFace':
      return { pick: 'butt', why: 'Glued face to face (a lamination).' }
    case 'edgeToEdge':
      return { pick: 'butt', why: 'Edge-glued into a wider panel.' }
    case 'endToEnd':
      return { pick: 'butt', why: 'Ends together are weak; glue and add a cleat or splice.' }
  }
}

/** Every touching pair without a joint, each with its suggested joint. */
export function suggestJoints(p: Project): Suggestion[] {
  const joined = new Set(p.joints.flatMap(j => [`${j.hostBoardId}|${j.partnerBoardId}`, `${j.partnerBoardId}|${j.hostBoardId}`]))
  const boxes = new Map(p.boards.map(b => [b.id, worldBox(b)]))
  const near = (a: string, b: string) => {
    const A = boxes.get(a)!, B = boxes.get(b)!, t = 1 / 32
    return A.min.x <= B.max.x + t && B.min.x <= A.max.x + t && A.min.y <= B.max.y + t && B.min.y <= A.max.y + t && A.min.z <= B.max.z + t && B.min.z <= A.max.z + t
  }
  const out: Suggestion[] = []
  for (let i = 0; i < p.boards.length; i++) for (let j = i + 1; j < p.boards.length; j++) {
    const a = p.boards[i], b = p.boards[j]
    if (joined.has(`${a.id}|${b.id}`) || !near(a.id, b.id)) continue
    const c = contactBetween(p, a.id, b.id)
    if (!c) continue
    const host = c.host === a.id ? a : b, partner = c.host === a.id ? b : a
    out.push({ host: host.id, partner: partner.id, contact: c.kind, offers: jointOffers(c), ...pickJoint(c, host, partner) })
  }
  return out
}

/** Adds the chosen joints in one change. A joint that can't be made is skipped and reported, not fatal. */
export function applySuggestions(p: Project, chosen: { host: string; partner: string; type: JointType }[]): { project: Project; added: number; skipped: string[] } {
  let next = p
  const skipped: string[] = []
  const name = (id: string) => p.boards.find(b => b.id === id)?.name ?? id
  for (const c of chosen) {
    const r = addJoint(next, c.type, c.host, c.partner)
    if ('error' in r) skipped.push(`${name(c.host)} and ${name(c.partner)}: ${r.error}`)
    else next = r.project
  }
  return { project: next, added: chosen.length - skipped.length, skipped }
}
