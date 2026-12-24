import { builder, building, footing, section, prop, protect } from '../construction.js'
const data = builder(),
  { node, add } = data
const rooms = [
  ['kitchen', 'dining', 'entry', 'library', 'drawing'],
  ['bedroom', 'study', 'stairs', 'bath', 'bedroom'],
  ['storage', 'bedroom', 'stairs', 'study'],
]
const floors = [Array.from({ length: 6 }, (_, i) => footing(data, -17 + 5 * i, 0.4, 1.1, 1))]
for (const row of rooms) {
  const below = floors.at(-1),
    next = below.slice(0, row.length + 1).map((b) => node(b.x, b.y + 4))
  for (const [i, n] of next.entries()) {
    add('post', below[i], n, section('post', 0.36, 'Oak upright'))
    if (i)
      add('girder', next[i - 1], n, section('girder', 0.34, 'Floor joist')).room = {
        name: row[i - 1],
        height: 4,
      }
  }
  floors.push(next)
}
const attic = floors[3]
for (const [i, j, h] of [
  [0, 2, 16.6],
  [2, 4, 15.4],
  [4, 5, 11.2],
]) {
  const row = j === 5 ? floors[2] : attic
  const apex = node((row[i].x + row[j].x) / 2, h)
  add('girder', row[i], apex, section('girder', 0.31, 'Rafter')).roof = true
  add('girder', apex, row[j], section('girder', 0.31, 'Rafter')).roof = true
  if (j - i === 2) add('tie', row[i + 1], apex, section('tie', 0.24, 'King post'))
}
for (const b of data.members) b.group = 'house'
// Shared lower jamb carries the inner greenhouse eave.
const edge = floors[1][5],
  ridge = node(12.5, 6.5),
  middle = node(12.5, 4.4),
  end = node(17, 4.4)
for (const p of [middle, end])
  add('post', footing(data, p.x, 0.4, 0.85, 1), p, section('post', 0.22, 'Glazing post'))
for (const [a, b] of [
  [edge, middle],
  [middle, end],
]) {
  add('sill', a, b, section('sill', 0.2, 'Eave')).room = { name: 'conservatory', height: 4 }
}
for (const [a, b] of [
  [edge, ridge],
  [ridge, end],
])
  add('girder', a, b, section('girder', 0.19, 'Glass roof')).roof = true
for (const b of data.members) b.group ??= 'glass'
protect(data, 'glass', 'Heritage glasshouse')
prop(data, 'table', -9.5, 0.55, 2.5, 0.94, 0.22)
prop(data, 'desk', -9.5, 5.18, 2, 0.98, 0.16)
prop(data, 'bath', 0.5, 5.1, 2.25, 0.86, 0.42)
prop(data, 'crate', -14.5, 9.34, 1.5, 1.3, 0.25)
prop(data, 'bed', -9.5, 9.1, 2.6, 0.82, 0.27)
export const level = building(data, {
  id: 'willowbrook-manor',
  name: 'Willowbrook Manor',
  environment: 'manor',
  camera: { y: 8, width: 47, height: 19 },
  difficulty: 5,
  budget: 575,
  expert: 330,
  description: 'Lower the house. Save the glasshouse.',
  conditions: [
    {
      type: 'demolition',
      group: 'house',
      elevation: 5,
      percent: 85,
      label: '85% of house below 5 m',
    },
    {
      type: 'preserve',
      group: 'glass',
      limit: 0.38,
      rotation: 0.13,
      label: 'Conservatory intact',
      name: 'Conservatory',
    },
  ],
})
