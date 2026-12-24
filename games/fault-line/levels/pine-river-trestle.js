import { builder } from '../construction.js'
const terrain = [
  [-100, 25],
  [-38, 25],
  [-38, 19],
  [-34, 17],
  [-30, 12],
  [-26, 12],
  [-21, 8],
  [-18, 5],
  [-14, 5],
  [-11, 0],
  [-8, -3],
  [-4, -5],
  [8, -5],
  [13, -3],
  [16, 0],
  [19, 3],
  [21, 6],
  [25, 6],
  [29, 10],
  [30, 13],
  [34, 13],
  [38, 19],
  [38, 25],
  [100, 25],
]
// Centre, elevation of footing, number of storeys, base half-width.
const towers = [
  [-28, 14, 2, 2.12],
  [-16, 6.8, 3, 2.3],
  [-3, 1.8, 4, 2.68],
  [10, 1.8, 4, 2.62],
  [23, 7.8, 3, 2.22],
  [32, 14.7, 2, 1.95],
]
function pineRiver() {
  const data = builder(),
    { node, add, foundations } = data
  const underside = 22.55
  const supports = [node(-37.25, underside, true)]
  for (const side of [-1, 1])
    foundations.push({ x: 38.25 * side, y: 21.35, height: 7.3, width: 2.5 })
  for (const [x, y, floors, base] of towers) {
    for (const side of [-1, 1]) {
      const height = y < 3 ? 7.3 : 4.4
      foundations.push({ x: x + side * base, y: y - height / 2, height, width: y < 3 ? 2.1 : 1.66 })
    }
    let l = node(x - base, y, true),
      r = node(x + base, y, true)
    for (let i = 1; i <= floors; i++) {
      const w = base + ((1.48 - base) * i) / floors
      const h = y + ((underside - y) * i) / floors
      const L = node(x - w, h),
        R = node(x + w, h)
      add('post', l, L)
      add('post', r, R)
      add('brace', l, R)
      add('brace', r, L)
      if (i < floors) add('sill', L, R)
      l = L
      r = R
    }
    supports.push(l, r)
  }
  supports.push(node(37.25, underside, true))
  const lower = [supports[0]]
  for (const n of supports.slice(1)) {
    const prev = lower.at(-1)
    const count = Math.ceil((n.x - prev.x) / 5.8)
    for (let i = 1; i < count; i++)
      lower.push(node(prev.x + (i * (n.x - prev.x)) / count, underside))
    lower.push(n)
  }
  const upper = lower.map((n, i) =>
    node(i === 0 ? -38 : i === lower.length - 1 ? 38 : n.x, 25, i === 0 || i === lower.length - 1),
  )
  for (let i = 0; i < lower.length; i++) {
    add('tie', lower[i], upper[i])
    if (!i) continue
    add('deck', upper[i - 1], upper[i])
    add('rail', upper[i - 1], upper[i], { offset: 0.55 })
    add('girder', lower[i - 1], lower[i])
    if (i % 2) add('tie', lower[i - 1], upper[i])
    else add('tie', lower[i], upper[i - 1])
  }
  return {
    members: data.members,
    nodes: data.nodes,
    foundations,
    terrain,
    water: 0,
    goal: 65,
    drop: 6,
    expert: 815,
    budget: 1250,
    span: 76,
  }
}
export const level = {
  ...pineRiver(),
  id: 'pine-river-trestle',
  name: 'Pine River Trestle',
  environment: 'pine',
  camera: { y: 12, width: 96, height: 30.8 },
  difficulty: 1,
  description: 'Drop 65% of the railway by 6 m.',
  objective: { kinds: ['deck', 'rail'] },
}
