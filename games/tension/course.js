import { clamp, TAU } from './physics.js'

const width = 552
const first = 476
const pitch = 328

// Coordinate-addressed cells allow backtracking in either direction with a
// bounded working set. Each formation fits inside its own band of the shaft.
function random(row, col, seed) {
  let n = Math.imul(row + 993, 0x27d4eb2d) ^ Math.imul(col, 0x165667b1) ^ seed
  return () => {
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
  }
}

export function cell(row, col, seed) {
  const rng = random(row, col, seed)
  const phase = rng() * TAU
  const sign = rng() > 0.5 ? 1 : -1
  const difficulty = clamp((row - 1) / 14)
  const cx =
    width * col +
    (row === 0 ? 0 : row === 1 ? 42 : Math.sin(row * 2.25) * 123) +
    (rng() - 0.5) * 56 * difficulty
  const cy = first + row * pitch + (rng() - 0.5) * 40 * difficulty
  const objects = []
  function put(type, x, y, r, extra) {
    const o = { type, x: cx + sign * x, y: cy + y, r, phase, row, ...extra }
    objects.push(o)
    return o
  }
  const core = (x, y, r) => put('core', x, y, r)
  const gem = (x, y, value = 3) => put('node', x, y, 10, { value })
  const slide = (x, y) =>
    put('slide', x, y, 27, { origin: cx + sign * x, travel: 60, rate: 1 + difficulty * 0.56 })
  const rotor = (x, y) =>
    put('rotor', x, y, 9, { length: 77, rate: sign * (0.51 + difficulty * 0.48) })
  const cut = (x, y) => put('cut', x, y, 18)
  // The outer route between neighbouring formations always stays open.
  const variant = row < 6 ? row : row % 6 === 0 ? 0 : 1 + Math.floor(rng() * 7)
  switch (variant) {
    case 0:
      core(-178, 0, 29)
      core(178, 0, 29)
      gem(0, 0)
      break
    case 1:
      core(-141, 27, 37)
      core(143, -25, 31)
      gem(5, 0)
      break
    case 2:
      core(-111, 0, 40)
      core(111, 0, 40)
      gem(0, 0, 7)
      break
    case 3:
      slide(-83, -11)
      core(128, 17, 42)
      gem(53, 2, 6)
      break
    case 4:
      core(-159, -44, 28)
      rotor(53, 0)
      gem(-59, 24, 6)
      break
    case 5:
      cut(-61, -8)
      core(104, 22, 45)
      gem(4, -12, 7)
      break
    case 6:
      rotor(-118, 1)
      cut(56, -53)
      core(144, 28, 26)
      gem(-8, 31, 8)
      break
    case 7:
      slide(86, 33)
      core(-113, -49, 34)
      cut(-158, 61)
      gem(-21, -6, 8)
      break
  }
  return objects
}

export function course(seed) {
  let xIndex, yIndex
  let objects = []
  return (x, y, time, claimed) => {
    const col = Math.round(x / width)
    const row = Math.round((y - first) / pitch)
    if (xIndex !== col || yIndex !== row) {
      xIndex = col
      yIndex = row
      objects = []
      for (let i = Math.max(0, row - 3); i <= row + 4; i++) {
        for (let j = col - 3; j <= col + 3; j++) objects.push(...cell(i, j, seed))
      }
      if (row < 3) objects.push({ type: 'node', x: 0, y: 222, r: 10, row: -1, value: 3 })
    }
    for (const o of objects) {
      if (o.type === 'node') o.hidden = o.row <= claimed
      if (o.type === 'slide') o.x = o.origin + Math.sin(o.phase + time * o.rate) * o.travel
      if (o.type === 'rotor') {
        const angle = o.phase + time * o.rate
        o.dx = Math.cos(angle) * o.length
        o.dy = Math.sin(angle) * o.length
      }
    }
    return objects
  }
}
