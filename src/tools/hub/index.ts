// Every calculator in the hub, in the order the groups are listed.
import { FASTENERS, FINISHING, SHOP } from './shop'
import { FURNITURE, JOINERY } from './joinery'
import { LAYOUT, MOVEMENT, SAW, SPEEDS } from './layout'
import { LOGS, LUMBER } from './lumber'
import { GROUPS, type Group, type HubCalc } from './types'

export const HUB: HubCalc[] = [...LUMBER, ...LOGS, ...MOVEMENT, ...LAYOUT, ...SAW, ...SPEEDS, ...JOINERY, ...FURNITURE, ...FASTENERS, ...FINISHING, ...SHOP]
  .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group))

export const hubCalc = (id: string) => HUB.find(c => c.id === id)

export const byGroup = (list: HubCalc[]): [Group, HubCalc[]][] =>
  GROUPS.map(g => [g, list.filter(c => c.group === g)] as [Group, HubCalc[]]).filter(([, l]) => l.length > 0)

export { GROUPS, runCalc } from './types'
export type { Answer, Group, HubCalc, Input } from './types'
