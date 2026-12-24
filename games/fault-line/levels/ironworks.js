import { builder, building, footing, prop, protect, steel, section } from '../construction.js'
const data = builder(),
  { node, add } = data
const top = [],
  gallery = []
for (let i = 0; i < 7; i++) {
  const x = -18 + 6 * i,
    a = footing(data, x, 0.4, 1.1, 1),
    m = node(x, 5),
    b = node(x, 9)
  gallery.push(m)
  top.push(b)
  add('post', a, m, section('post', 0.5, 'Mill column'))
  add('post', m, b, steel(0.42, i === 3 ? 0.102 : 0.064, 'Steel stanchion'))
  if (i && i !== 3 && i !== 4)
    add('girder', gallery[i - 1], m, steel(0.32, 0.022, 'Service deck')).platform = true
}
for (let i = 0; i < 6; i++) {
  const a = top[i],
    b = top[i + 1],
    peak = node(a.x + 4.8, 12.4)
  const tie = add('girder', a, b, steel(0.3, 0.016, 'Roof tie'))
  tie.room = { name: 'factory', height: 9 }
  for (const [l, r] of [
    [a, peak],
    [peak, b],
  ])
    add('girder', l, r, steel(0.29, 0.013, 'Sawtooth rafter')).roof = true
}
for (const b of data.members) b.group = b.room || b.roof ? 'roof' : 'frame'
for (const b of data.members) if (b.roof) b.locked = 'Glazed roof · no crew access'
const cables = [node(-1.5, 6.5), node(1.5, 6.5)]
for (const n of cables) add('tie', n, top[3], steel(0.16, 0.023, 'Hanger', 'pin'))
prop(data, 'hoist', 0, 6.5, 3, 1, 1.4, { material: 'steel', nodes: cables })
const conditions = [
  { type: 'demolition', group: 'roof', elevation: 6, percent: 80, label: '80% of roof below 6 m' },
]
for (const [x, tag, name, height] of [
  [-9, 'press', 'Press', 1.45],
  [3, 'lathe', 'Lathe', 0.85],
  [15, 'generator', 'Generator', 1.1],
]) {
  const nodes = [node(x - 1.6, 0.7), node(x + 1.6, 0.7)]
  const config = { nodes, group: tag, material: 'steel', name }
  prop(data, tag, x, 0.7, 3.2, 1.2, 4, config)
  prop(data, tag, x, 0.7, 3.2, height, 2, { ...config, offset: 0.6 + height / 2 }).machinePart =
    true
  protect(data, tag, 'Salvage contract')
  conditions.push({
    type: 'preserve',
    group: tag,
    limit: 0.55,
    rotation: 0.22,
    impact: 6,
    label: name + ' safe',
    name,
  })
}
export const level = building(data, {
  id: 'ironworks',
  name: 'Ironworks',
  environment: 'works',
  camera: { y: 6.5, width: 52, height: 17 },
  difficulty: 6,
  sequential: true,
  budget: 850,
  expert: 600,
  description: 'Drop the roof. Protect three machines.',
  conditions,
})
