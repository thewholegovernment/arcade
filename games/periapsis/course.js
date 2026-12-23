import { config, flight, hold, fly, clamp, TAU } from './flight.js'

const { width, spacing, first } = config.world

function random(seed, row, column) {
  let state = seed ^ Math.imul(row + 539, 0x27d4eb2d) ^ Math.imul(column + 238, 0x165667b1)
  return () => {
    state = (state + 0x9e3779b9) | 0
    let n = Math.imul(state ^ (state >>> 16), 0x21f0aaad)
    n = Math.imul(n ^ (n >>> 15), 0x735a2d97)
    return ((n ^ (n >>> 15)) >>> 0) / 4294967296
  }
}

// This optional tightening channel follows the actual trajectory of a held
// turn. Offset the two rails along its normal, leaving room on both sides.
export function bendPath() {
  const p = flight()
  p.angle = -0.83
  hold(p, true)
  const path = []
  const halfGap = 35
  for (let i = 0; i <= 90; i++) {
    if (i % 3 === 0)
      path.push({
        x: p.x,
        y: p.y,
        nx: halfGap * Math.cos(p.angle),
        ny: -halfGap * Math.sin(p.angle),
      })
    fly(p)
  }
  return path
}
const bend = bendPath()
const intro = ['island', 'gate', 'weave', 'channel', 'drift', 'ring', 'island', 'turn', 'wheel']
const late = ['gate', 'weave', 'channel', 'drift', 'ring', 'turn', 'wheel', 'stagger']

export function cell(seed, row, column) {
  const rng = random(seed, row, column)
  const level = clamp(row / 18)
  const type =
    row === -1
      ? 'guide'
      : (intro[row] ?? (row % 7 === 0 ? 'island' : late[Math.floor(rng() * late.length)]))
  const direction = row < 2 ? 1 : rng() < 0.5 ? -1 : 1
  const phase = rng() * TAU
  // Shift the entire band together. The open route between adjacent cells
  // stays wide at every difficulty and changes sides gradually.
  const offset =
    row <= 0 ? 0 : row === 1 ? 86 : 135 * Math.sin(0.97 * row - 0.72 + (seed % 13) * 0.13)
  const cx = column * width + offset
  const cy = first + row * spacing
  const objects = []
  let index = 0
  const X = (x) => cx + direction * x
  function mote(x, y) {
    // Corresponding motes in parallel lanes share a slot.
    objects.push({ type: 'mote', x: X(x), y: cy + y, r: 13, row, slot: index++ })
  }
  function core(x, y, r, travel = 0) {
    objects.push({
      type: 'core',
      x: X(x),
      origin: X(x),
      y: cy + y,
      r,
      travel,
      phase: phase + y * 0.1,
      rate: 0.86 + level * 0.51,
    })
  }
  function arc(x, y, radius, angle, half, rate = 0) {
    objects.push({
      type: 'arc',
      x: X(x),
      y: cy + y,
      r: 6.5,
      radius,
      phase: direction > 0 ? angle : Math.PI - angle,
      half,
      rate: rate * direction,
    })
  }
  switch (type) {
    case 'guide':
      // A half-second right curve, a short coast and a matching left.
      for (const [x, y] of [
        [32, 90],
        [62, 127],
        [92, 165],
        [115, 208],
        [117, 255],
      ])
        mote(x, y - cy)
      break
    case 'island':
      core(0, 0, row === 0 ? 54 : 64)
      for (let j = -2; j <= 2; j++) mote(97 - 6 * j * j, j * 49)
      break
    case 'gate':
      core(-132, -15, 47 + 9 * level)
      core(132, 15, 44 + 7 * level)
      for (let j = -2; j <= 2; j++) mote(-13 * j, j * 45)
      break
    case 'weave':
      core(-66, -84, 44 + 10 * level)
      core(66, 84, 44 + 10 * level)
      for (let j = -2; j <= 2; j++) mote(-42 * Math.sin(j * 0.86), j * 53)
      break
    case 'channel': {
      const gap = 57 - 15 * level
      for (const r of [122 - gap, 122 + gap]) arc(-105, 0, r, 0, 0.82)
      for (let j = -2; j <= 2; j++) mote(-105 + 122 * Math.cos(j * 0.38), 122 * Math.sin(j * 0.38))
      break
    }
    case 'drift': {
      const travel = 46 + 8 * clamp((row - 4) / 5)
      core(-100, -43, 37, travel)
      core(100, 43, 37, travel)
      for (let j = -2; j <= 2; j++) mote(0, j * 50)
      break
    }
    case 'ring':
    case 'wheel': {
      const spin = type === 'wheel' ? 0.18 + level * 0.16 : 0
      const tilt = spin ? phase : 0.29
      const half = spin ? 0.81 + 0.13 * level : 0.97 + 0.13 * level
      for (let j = 0; j < 2; j++) arc(0, 0, 112, tilt + Math.PI * j, half, spin)
      for (let j = -1; j <= 1; j++) mote(-j * 13, 42 * j)
      break
    }
    case 'turn': {
      for (const side of [-1, 1]) {
        const pts = bend.map((p) => ({
          x: X(28 + p.x + side * p.nx),
          y: cy - 46 + p.y + side * p.ny,
        }))
        objects.push({ type: 'rail', x: cx, y: cy, r: 5.5, pts })
      }
      for (let i = 0; i < bend.length; i += 6) mote(28 + bend[i].x, bend[i].y - 46)
      core(143, 18, 35)
      break
    }
    case 'stagger':
      core(-121, 88, 41)
      core(0, -57, 48, 21)
      core(121, 88, 41)
      for (let j = -2; j <= 2; j++) mote(87 - j * 16, j * 46)
      break
  }
  return { type, row, cx, cy, objects }
}

export function course(seed) {
  let rows, cols, bands
  return (x, y) => {
    const col = Math.round(x / width),
      row = Math.round((y - first) / spacing)
    if (col !== cols || row !== rows) {
      cols = col
      rows = row
      bands = []
      for (let i = Math.max(-1, row - 2); i <= row + 3; i++) {
        for (let j = col - 3; j <= col + 3; j++) bands.push(cell(seed, i, j))
      }
    }
    return bands
  }
}
