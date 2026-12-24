import { builder, footing, section, structure } from '../construction.js'
import { sections } from '../materials.js'
const data = builder(),
  { node, add } = data
let mid = footing(data, 0, 1, 1.8, 2)
let l = footing(data, -4.5, 1, 1.8, 2),
  r = footing(data, 4.5, 1, 1.8, 2)
for (let i = 1; i <= 4; i++) {
  const x = 4.5 - 0.375 * i,
    y = 1 + 4 * i,
    L = node(-x, y),
    R = node(x, y)
  add('post', l, L, section('post', 0.68))
  add('post', r, R, section('post', 0.68)).ladder = true
  const m = node(0, y)
  for (const [a, b] of [
    [l, m],
    [mid, L],
    [r, m],
    [mid, R],
  ])
    add('brace', a, b, section('brace', 0.54))
  add('post', mid, m, section('post', 0.6))
  mid = m
  for (const end of [L, R])
    add(
      'sill',
      end,
      m,
      section('sill', i === 4 ? 0.85 : 0.42, i === 4 ? 'Tank platform' : 'Tower sill'),
    )
  l = L
  r = R
}
// 36 tonnes of water and 9 m³ of timber distributed across the saddle.
const tank = add('girder', l, r, {
  offset: 3.35,
  section: { ...sections.girder, name: 'Oak reservoir', width: 6, area: 1.5, extra: 6 },
})
tank.locked = true
tank.reservoir = { spillHeight: 5.5 }
export const level = {
  ...structure(data),
  id: 'mill-creek-water-tower',
  name: 'Mill Creek Water Tower',
  difficulty: 2,
  environment: 'farm',
  camera: { y: 11.7, width: 34, height: 27 },
  terrain: [
    [-100, 0],
    [100, 0],
  ],
  water: -Infinity,
  objective: { target: tank.id, elevation: 4.5 },
  description: 'Lower the tank centre to 4.5 m above ground.',
  goal: 100,
  expert: 640,
  budget: 700,
}
