import { builder, footing, section, structure } from '../construction.js'
const data = builder(),
  { node, add } = data
let lower, upper
for (let i = 0; i <= 8; i++) {
  const x = i * 4 - 16
  const l = i === 0 || i === 8 || i === 1 || i === 7 ? footing(data, x, 8, 2, 8) : node(x, 8),
    u = node(x, 13)
  add('tie', l, u, section('tie', 0.38, 'King post'))
  if (i) {
    if (i <= 2 || i >= 7)
      add('brace', i <= 4 ? lower : l, i <= 4 ? u : upper, section('brace', 0.38))
    add('girder', lower, l, section('girder', 0.55, 'Road bearer')).group = 'road'
    add('girder', upper, u, section('girder', 0.52, 'Roof chord')).roof = true
    add('brace', i <= 4 ? l : lower, i <= 4 ? upper : u, section('brace', 0.42, 'Truss diagonal'))
  }
  lower = l
  upper = u
}
export const level = {
  ...structure(data),
  id: 'cedar-hollow-bridge',
  name: 'Cedar Hollow Bridge',
  difficulty: 3,
  environment: 'autumn',
  camera: { y: 7.3, width: 46, height: 17 },
  terrain: [
    [-100, 8],
    [-17, 8],
    [-17, 3],
    [-14, 2],
    [-10, -1],
    [9, -1],
    [14, 2],
    [17, 3],
    [17, 8],
    [100, 8],
  ],
  water: 0,
  objective: { group: 'road', elevation: 4 },
  description: 'Bring 70% of the roadway below 4 m.',
  goal: 70,
  expert: 335,
  budget: 500,
}
