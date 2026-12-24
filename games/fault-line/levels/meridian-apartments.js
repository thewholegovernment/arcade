import { builder, building, footing, section, prop, protect } from '../construction.js'
const data = builder(),
  { node, add } = data
function block(x, span, bays, stories, group) {
  let row = Array.from({ length: bays + 1 }, (_, i) => footing(data, x + span * i, 0.4, 1.15, 1))
  const rooms = ['living', 'bedroom', 'office', 'bath', 'kitchen']
  for (let j = 0; j < stories; j++) {
    const next = row.map((p) => node(p.x, p.y + 3.6))
    for (const [i, p] of next.entries()) {
      add('post', row[i], p, section('post', 0.43, 'Timber column')).group = group
      if (!i) continue
      const beam = add('girder', next[i - 1], p, section('girder', 0.37, 'Floor beam'))
      beam.group = group
      const name =
        group !== 'block'
          ? 'facade'
          : !j
            ? ['shop', 'lobby', 'cafe', 'office'][i - 1]
            : i === 2
              ? 'stairs'
              : rooms[(i + j) % rooms.length]
      beam.room = { name, height: 3.6 }
    }
    if (group === 'block' && j < stories - 1) {
      const side = j % 2 === 0 ? -1 : 1,
        n = side < 0 ? next[0] : next.at(-1)
      const tip = node(n.x + side * 1.5, n.y)
      const b = add(
        'sill',
        side < 0 ? tip : n,
        side < 0 ? n : tip,
        section('sill', 0.22, 'Balcony'),
      )
      b.balcony = true
      b.group = group
    }
    row = next
  }
}
block(-10, 5, 4, 6, 'block')
block(-21, 6, 1, 2, 'west')
block(15, 6, 1, 2, 'east')
for (const side of ['west', 'east']) protect(data, side, 'Adjacent property')
prop(data, 'tank', 2.5, 23.5, 2.9, 2.4, 3.8, { group: 'block' })
for (const [tag, x, floor, l, h, mass] of [
  ['sofa', 7.5, 1, 2.3, 1, 0.22],
  ['bed', -7.5, 2, 2.5, 0.76, 0.19],
  ['desk', 2.5, 3, 1.9, 0.95, 0.17],
  ['washer', 7.5, 4, 1.4, 1.25, 0.28],
  ['bath', -7.5, 5, 2.3, 0.86, 0.38],
  ['table', 2.5, 1, 2, 0.91, 0.14],
  ['crate', -7.5, 0, 1.4, 1.21, 0.22],
])
  prop(data, tag, x, floor * 3.6 + (floor ? 0.7 : 0.1) + h / 2, l, h, mass)
export const level = building(data, {
  id: 'meridian-apartments',
  name: 'Meridian Apartments',
  environment: 'city',
  camera: { y: 12, width: 49, height: 28 },
  difficulty: 7,
  sequential: true,
  budget: 2100,
  expert: 1400,
  description: 'Lower the block inside the lot.',
  conditions: [
    { type: 'height', group: 'block', elevation: 12, label: 'Height at most 12 m' },
    {
      type: 'contain',
      groups: ['block', 'contents'],
      left: -14.6,
      right: 14.6,
      minMass: 0.25,
      label: 'Debris inside the lot',
    },
    ...['West', 'East'].map((name) => ({
      type: 'preserve',
      group: name.toLowerCase(),
      limit: 0.32,
      rotation: 0.15,
      label: name + ' neighbour intact',
      name: name + ' neighbour',
    })),
  ],
})
