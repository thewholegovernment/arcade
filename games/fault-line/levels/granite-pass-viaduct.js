import { builder, footing, section, structure } from '../construction.js'
const data = builder(),
  { node, add } = data
const supports = [footing(data, -42, 32, 2.5, 7)]
for (const [x, y, n, w] of [
  [-27, 18, 3, 2.7],
  [-7, 4, 6, 3.8],
  [13, 11, 4, 3.2],
  [31, 22, 2, 2.5],
]) {
  let l = footing(data, x - w, y, 2.2, 4),
    r = footing(data, x + w, y, 2.2, 4)
  for (let i = 1; i <= n; i++) {
    const d = w + ((1.8 - w) * i) / n,
      h = y + ((32 - y) * i) / n,
      L = node(x - d, h),
      R = node(x + d, h)
    add('post', l, L, section('post', 0.61))
    add('post', r, R, section('post', 0.61))
    add('brace', l, R, section('brace', 0.32))
    if (i < n || n >= 4) add('brace', r, L, section('brace', 0.32))
    if (i < n) add('sill', L, R)
    l = L
    r = R
  }
  supports.push(l, r)
}
supports.push(footing(data, 42, 32, 2.5, 7))
for (const side of [-1, 1]) data.foundations.push({ x: side * 42.6, y: 34, height: 4, width: 1.2 })
const lower = [supports[0]]
for (const end of supports.slice(1)) {
  const a = lower.at(-1),
    count = Math.ceil((end.x - a.x) / 5.5)
  for (let j = 1; j < count; j++) lower.push(node(a.x + (j * (end.x - a.x)) / count, 32))
  lower.push(end)
}
let prev
lower.forEach((l, i) => {
  const u = node(l.x, 36, l.fixed)
  add('tie', l, u, section('tie', 0.34))
  if (i) {
    add('deck', prev, u)
    add('rail', prev, u, { offset: 0.55 })
    add('girder', lower[i - 1], l, section('girder', 0.54))
    add('tie', i % 2 ? lower[i - 1] : l, i % 2 ? u : prev, section('tie', 0.4))
  }
  prev = u
})
export const level = {
  ...structure(data),
  id: 'granite-pass-viaduct',
  name: 'Granite Pass Viaduct',
  difficulty: 4,
  environment: 'alpine',
  camera: { y: 17, width: 102, height: 43 },
  terrain: [
    [-150, 36],
    [-43, 36],
    [-43, 28],
    [-37, 23],
    [-31, 16],
    [-23, 16],
    [-20, 8],
    [-17, 2],
    [-2, 2],
    [0, -4],
    [7, -4],
    [9, 9],
    [18, 9],
    [25, 19],
    [35, 20],
    [41, 27],
    [43, 28],
    [43, 36],
    [150, 36],
  ],
  water: 0,
  objective: { kinds: ['deck', 'rail'] },
  description: 'Drop 75% of the railway by 10 m.',
  goal: 75,
  drop: 10,
  expert: 1045,
  budget: 1450,
}
