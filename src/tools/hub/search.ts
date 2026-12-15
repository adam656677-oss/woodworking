// One search box for every calculator: each word typed must turn up in the name, the extra search words or the group.
// Matches in the name come first.

export type Searchable = { name: string; words: string[]; group: string }

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9/.#"' ]+/g, ' ')

export function searchCalcs<T extends Searchable>(list: T[], query: string): T[] {
  const words = norm(query).split(/\s+/).filter(Boolean)
  if (!words.length) return list
  const scored: [T, number][] = []
  for (const c of list) {
    const name = norm(c.name), rest = norm([...c.words, c.group].join(' '))
    let score = 0
    let all = true
    for (const w of words) {
      if (name.includes(w)) score += name.split(/\s+/).some(x => x.startsWith(w)) ? 3 : 2
      else if (rest.includes(w)) score += 1
      else { all = false; break }
    }
    if (all) scored.push([c, score])
  }
  return scored.sort((a, b) => b[1] - a[1]).map(([c]) => c)
}
