import { buildPlan, CATALOG, planSize, searchCatalog } from '../../src/plans/catalog'
import { cutList } from '../../src/model/cutlist'
import { serialize, deserialize } from '../../src/model/fileFormat'

test('every plan has its own name and id, a summary, tools, and a size in reason', () => {
  expect(CATALOG.length).toBeGreaterThanOrEqual(60)
  expect(new Set(CATALOG.map(p => p.id)).size).toBe(CATALOG.length)
  expect(new Set(CATALOG.map(p => p.name.toLowerCase())).size).toBe(CATALOG.length)
  for (const p of CATALOG) {
    expect(p.summary.length, p.name).toBeGreaterThan(10)
    expect(p.tools.length, p.name).toBeGreaterThan(0)
    expect(p.hours, p.name).toBeGreaterThan(0)
  }
})

test('every plan builds into a design with parts and a cut list, and saves and opens again', () => {
  for (const plan of CATALOG) {
    const p = buildPlan(plan)
    expect(p.name).toBe(plan.name)
    expect(p.boards.length, plan.name).toBeGreaterThan(0)
    expect(cutList(p).rows.length, plan.name).toBeGreaterThan(0)
    expect(() => deserialize(serialize(p)), plan.name).not.toThrow()
  }
}, 60000)

test('sizes come out as asked: the tall bookcase is 6 feet, the coffee table 42" long and 18" high', () => {
  const size = (name: string) => planSize(buildPlan(CATALOG.find(p => p.name === name)!))!
  expect(size('Tall bookcase').h).toBeCloseTo(72, 1)
  expect(size('Tall bookcase').w).toBeCloseTo(30, 1)
  const t = size('Coffee table')
  expect(Math.max(t.w, t.d)).toBeCloseTo(42, 1)
  expect(t.h).toBeCloseTo(18, 1)
})

test('search: words match the start of words anywhere, names count most, all words must match', () => {
  expect(searchCatalog('bookcase')[0].name).toMatch(/book/i)
  const birds = searchCatalog('bird').map(p => p.name)
  expect(birds).toEqual(expect.arrayContaining(['Bluebird house', 'Wren house']))
  expect(searchCatalog('cabinets kitchen').every(p => /cabinet/i.test(p.name + p.tags.join(' ')))).toBe(true)
  expect(searchCatalog('kitchen zebra')).toEqual([])
  expect(searchCatalog('').length).toBe(CATALOG.length)
})

test('filters: category, skill, time and kid-friendly', () => {
  expect(searchCatalog('', { category: 'Shop' }).every(p => p.category === 'Shop')).toBe(true)
  expect(searchCatalog('', { maxSkill: 1 }).every(p => p.skill === 1)).toBe(true)
  expect(searchCatalog('', { maxHours: 2 }).every(p => p.hours <= 2)).toBe(true)
  const kids = searchCatalog('', { kidFriendly: true })
  expect(kids.length).toBeGreaterThanOrEqual(30)
  expect(kids.every(p => p.kidFriendly && p.steps?.length)).toBe(true)
})
