import { TAU, clamp } from './physics.js'
import { circle, disk, glow, gradient, sheet } from './light.js'

function ticks(c, r, count, length, color, weight = 0.6) {
  c.beginPath()
  for (let i = 0; i < count; i++) {
    const a = (TAU * i) / count,
      x = Math.cos(a),
      y = Math.sin(a)
    c.moveTo(x * r, y * r)
    c.lineTo(x * (r + length), y * (r + length))
  }
  c.strokeStyle = color
  c.lineWidth = weight
  c.stroke()
}
function jewelry(c) {
  // A dark vitreous dial with engraved divisions and a fine polished lip.
  disk(
    c,
    0,
    0,
    181,
    gradient(c, [
      [0, '#01040c'],
      [0.28, '#100f19'],
      [0.43, '#0c1a1f'],
      [0.62, '#051721'],
      [0.91, '#08142a'],
      [0.96, '#0c1734'],
      [1, '#04081a'],
    ]),
  )
  for (let j = 0; j < 30; j++)
    circle(c, 47 + 4.3 * j, j % 5 === 0 ? '#d5faff16' : '#9ecccc06', 0.48)
  for (let j = 0; j < 8; j++) {
    c.save()
    c.rotate((TAU * j) / 8)
    const m = c.createLinearGradient(43, 0, 173, 0)
    m.addColorStop(0, '#ffd68614')
    m.addColorStop(0.55, '#5ddfc604')
    m.addColorStop(1, '#7cbcff1b')
    c.strokeStyle = m
    c.lineWidth = 0.5
    c.beginPath()
    c.moveTo(41, 0)
    c.lineTo(174, 0)
    c.stroke()
    c.restore()
  }
  for (let j = 0; j < 420; j++) {
    const a = j * 3.88,
      r = 44 + 128 * ((j * 67.345) % 1)
    disk(c, Math.cos(a) * r, Math.sin(a) * r, 0.29 + (j % 3) * 0.09, '#acddff3a')
  }
  const edge = c.createLinearGradient(-139, -180, 111, 178)
  for (const [t, s] of [
    [0, '#2f4378'],
    [0.14, '#a2c7f3'],
    [0.33, '#254d78'],
    [0.49, '#355899'],
    [0.67, '#142858'],
    [0.85, '#7ea3da'],
    [1, '#203566'],
  ])
    edge.addColorStop(t, s)
  circle(c, 175, edge, 0.8)
  circle(c, 176.2, '#395c874c', 0.4)
  ticks(c, 177.5, 240, 2.25, '#628ada83')
  ticks(c, 177, 60, 4.1, '#92bcf3c4', 0.72)
  circle(c, 182.8, '#78b8ff36', 0.42)
  for (let i = 0; i < 12; i++) {
    const major = i % 3 === 0
    c.rotate(Math.PI / 6)
    const k = major ? 3 : 1.85
    c.beginPath()
    c.moveTo(183 - k * 1.25, 0)
    c.lineTo(183, -k * 0.59)
    c.lineTo(183 + k * 1.25, 0)
    c.lineTo(183, k * 0.59)
    c.fillStyle = major ? '#fce1a4' : '#a4bfdf'
    c.fill()
    if (major) glow(c, 183, 0, 12, 0, 0.58)
  }
}
const dial = sheet(1200, (c) => {
  c.scale(3, 3)
  jewelry(c)
})
const hub = sheet(480, (c) => {
  c.scale(3, 3)
  disk(
    c,
    0,
    0,
    80,
    gradient(
      c,
      [
        [0, '#000006'],
        [0.42, '#020409'],
        [0.46, '#754023'],
        [0.48, '#ffad55'],
        [0.5, '#e8984387'],
        [0.59, '#ffb35326'],
        [1, '#ff9e2e00'],
      ],
      0,
      80,
    ),
  )
  circle(c, 41.6, '#ffc26770', 0.6)
  circle(c, 37.6, '#ffeaba', 1.1)
  disk(
    c,
    0,
    0,
    36.7,
    gradient(
      c,
      [
        [0, '#010309'],
        [0.79, '#020309'],
        [1, '#15110e'],
      ],
      0,
      37,
    ),
  )
  circle(c, 34.6, '#ffbd6160', 0.6)
  circle(c, 30, '#ffd99527', 0.6)
  ticks(c, 39.8, 120, 1.3, '#ffe09a94', 0.44)
})
// This fine engine-turned texture is outside the playable radius.
const lace = sheet(1440, (c) => {
  c.scale(2.3, 2.3)
  c.lineWidth = 0.37
  for (let k = 0; k < 32; k++) {
    c.beginPath()
    for (let i = 0; i <= 860; i++) {
      const a = (TAU * i) / 860
      const r = 203 + k * 1.58 + (13 + k * 0.46) * Math.sin(a * 12 + k * 0.082)
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    c.strokeStyle = 'rgba(131,157,243,' + (0.05 + 0.105 * (1 - k / 32)) + ')'
    c.stroke()
  }
  for (const r of [211, 246, 260, 263, 294]) circle(c, r, '#6b93cb2e', 0.48)
})
export function base(c) {
  c.drawImage(lace, -313, -313, 626, 626)
  c.drawImage(dial, -200, -200, 400, 400)
}
export function field(c, t, turns) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.rotate(t * 0.088)
  const late = clamp(turns / 24)
  glow(c, -95, -60, 160, 3, 0.09 + 0.12 * late)
  glow(c, 100, 33, 130, 1, 0.07)
  for (let j = 0; j < 3; j++) {
    c.rotate(TAU / 3)
    circle(c, 173.6, '#82dfff82', 1, 0, 0.23)
    circle(c, 173.6, '#c1eeffba', 1, 0, 0.045)
    glow(c, 173, 0, 19, 2, 0.44)
  }
  c.restore()
}
export function core(c, t, turns, lapAge, title) {
  c.drawImage(hub, -80, -80, 160, 160)
  c.save()
  c.rotate(t * 0.43)
  for (let j = 0; j < 3; j++) {
    c.rotate(TAU / 3)
    const angle = 1.26 + 0.33 * Math.cos(1.23 * t)
    circle(c, 43, '#fbc679ad', 0.65, 0.07, angle)
    glow(c, 43, 0, 14, 0, 0.85)
    disk(c, 43, 0, 1.12, '#ffefc8')
  }
  c.rotate(-t * 0.69)
  ticks(c, 34, 12, -1.7, '#ffe5aa8c')
  if (title) {
    for (let j = 0; j < 22; j++) {
      c.rotate(TAU / 22)
      c.beginPath()
      c.moveTo(8, 0)
      c.bezierCurveTo(12, -4, 21, 1, 27, 0)
      c.lineWidth = 0.6
      c.strokeStyle = '#ffce8066'
      c.stroke()
    }
    circle(c, 8.5, '#ffcf7d', 0.6)
    glow(c, 0, 0, 17, 0, 0.55)
    disk(c, 0, 0, 1.45, '#fff1bd')
  }
  c.restore()
  if (!title) {
    circle(c, 37.3, '#30253b', 1.9)
    const a = (turns % 1) * TAU - Math.PI / 2
    circle(c, 37.3, '#ffe4a0', 1.9, -Math.PI / 2, a)
    glow(c, 37 * Math.cos(a), 37 * Math.sin(a), 12, 0, 0.92)
    if (lapAge < 0.52) {
      c.save()
      c.globalAlpha = 1 - lapAge / 0.52
      circle(c, 38 + lapAge * 18, '#ffc670', 1)
      c.restore()
    }
  }
}
