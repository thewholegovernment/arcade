import { TAU, clamp, tune as C } from './motion.js'

export function dot(c, x, y, r, ink) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = ink
  c.fill()
}
export function circle(c, x, y, r, color, width, from = 0, to = TAU) {
  c.beginPath()
  c.arc(x, y, r, from, to)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
// Build bloom sprites once. No blur filters in the animation loop.
function paint(rgb) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const c = canvas.getContext('2d')
  const light = c.createRadialGradient(48, 48, 0, 48, 48, 48)
  for (const [x, a] of [
    [0, 1],
    [0.1, 0.92],
    [0.18, 0.55],
    [0.32, 0.24],
    [0.53, 0.082],
    [0.76, 0.025],
    [1, 0],
  ])
    light.addColorStop(x, 'rgba(' + rgb + ',' + a + ')')
  c.fillStyle = light
  c.fillRect(0, 0, 96, 96)
  return { image: canvas, color: 'rgb(' + rgb + ')' }
}
export const white = paint([209, 236, 255]),
  gold = paint([255, 201, 83])
const colors = [
  [25, 231, 255],
  [115, 121, 255],
  [204, 102, 255],
  [255, 56, 157],
  [255, 97, 79],
  [255, 176, 64],
  [32, 255, 179],
  [50, 150, 255],
  [251, 109, 228],
  [0, 244, 211],
  [190, 141, 255],
  [255, 132, 106],
]
const palette = colors.map(paint)
export function paintFor(i) {
  if (i === 0) return white
  if (i <= colors.length) return palette[i - 1]
  const j = (i - 1) % colors.length
  const cycle = Math.floor((i - 1) / colors.length)
  const k = cycle % 4
  const slot = k * colors.length + j
  if (!palette[slot]) {
    const a = colors[j],
      b = colors[(j + 1) % colors.length]
    palette[slot] = paint(a.map((x, n) => Math.round(x + (b[n] - x) * k * 0.19)))
  }
  return palette[slot]
}
export function glow(c, x, y, r, ink, power = 1) {
  const old = c.globalAlpha
  c.globalAlpha = clamp(old * power)
  c.drawImage(ink.image, x - r, y - r, 2 * r, 2 * r)
  c.globalAlpha = old
}

export function head(c, p, ink, player, life = 1, scale = 1) {
  const r = player ? C.player : C.copy
  c.save()
  c.translate(p.x, p.y)
  c.rotate(p.a)
  c.scale(scale, scale)
  c.globalCompositeOperation = 'lighter'
  glow(c, 0, 0, player ? 33 : 25, ink, player ? 0.75 : 0.43)
  glow(c, 0, 0, 15, ink, player ? 0.78 : 0.54)
  c.globalCompositeOperation = 'source-over'
  if (player) {
    // Dark break around the white disc stays legible over another trail.
    circle(c, 0, 0, 9.7, '#02101ed9', 4.5)
    circle(c, 0, 0, 10.1, '#fff', 1.5, 0.52, TAU - 0.52)
    c.beginPath()
    c.moveTo(16, 0)
    c.lineTo(9, -3.8)
    c.lineTo(9, 3.8)
    c.closePath()
    c.fillStyle = '#fff'
    c.fill()
    dot(c, 0, 0, r, 'white')
  } else if (life < 1) {
    dot(c, 0, 0, r, '#090c1b')
    circle(c, 0, 0, r, ink.color, 1.3)
    circle(c, 0, 0, 10.5, ink.color, 1.4, 0, TAU * life)
  } else {
    dot(c, 0, 0, r + 0.95, '#070912')
    dot(c, 0, 0, r, ink.color)
    dot(c, 1.45, 0, 2.12, '#fff9')
    c.beginPath()
    c.moveTo(10.2, 0)
    c.lineTo(6.6, 2)
    c.lineTo(6.6, -2)
    c.closePath()
    c.fillStyle = ink.color
    c.fill()
  }
  c.restore()
}

// A trail is read from the same recorded positions as the collision core.
// Use overlapping tapered strokes with fewer passes for distant history.
export function brush() {
  const samples = Array.from({ length: 260 }, () => ({}))
  return function draw(c, path, tick, ticks, ink, power, width, detail = 1) {
    const span = Math.min(tick, ticks)
    if (span <= 0) return
    const n = Math.min(256, Math.ceil(span / detail))
    for (let i = 0; i <= n; i++) path.read(tick - (span * i) / n, samples[i])
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.lineJoin = 'round'
    c.lineCap = 'butt'
    const alpha = c.globalAlpha * power
    const batch = detail <= 1 ? 6 : detail <= 3 ? 5 : 6
    for (let i = 0; i < n; i += batch) {
      const end = Math.min(n, i + batch)
      const age = ((i + end) * span) / (n * 2 * ticks)
      const v = 1 - age
      const size = width * (0.19 + 0.81 * v)
      const p = samples[i]
      c.beginPath()
      c.moveTo(p.x, p.y)
      for (let j = i + 1; j <= end; j++) c.lineTo(samples[j].x, samples[j].y)
      c.strokeStyle = ink.color
      if (age < (detail > 3 ? 0.38 : 0.8)) {
        c.globalAlpha = alpha * 0.135 * v * v
        c.lineWidth = size * 3.2
        c.stroke()
      }
      c.lineWidth = size
      c.globalAlpha = alpha * v ** 1.46
      c.stroke()
      if (age < (detail > 3 ? 0.19 : 0.42)) {
        c.globalAlpha = alpha * 0.65 * v ** 4
        c.strokeStyle = '#fff'
        c.lineWidth = 0.36 * size
        c.stroke()
      }
    }
    c.restore()
  }
}
