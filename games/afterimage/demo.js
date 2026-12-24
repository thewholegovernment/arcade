import { TAU } from './motion.js'
import { paintFor, glow, head, brush } from './ink.js'

// The title follows one closed trefoil at constant path speed. Resample
// it by arc length so all seven heads show the very same earlier stroke.
function path() {
  let length = 0
  const raw = []
  for (let j = 0; j <= 2600; j++) {
    const t = (TAU * j) / 2600
    const x = 59 * (Math.sin(t) + 2 * Math.sin(2 * t))
    const y = 52 * (Math.cos(t) - 2 * Math.cos(2 * t)) + 21
    const a = Math.atan2(
      52 * (-Math.sin(t) + 4 * Math.sin(2 * t)),
      59 * (Math.cos(t) + 4 * Math.cos(2 * t)),
    )
    if (j) length += Math.hypot(x - raw[j - 1].x, y - raw[j - 1].y)
    raw.push({ x, y, a, length })
  }
  let j = 0
  const samples = Array.from({ length: 1800 }, (_, i) => {
    const d = (length * i) / 1800
    while (raw[j + 1].length < d) j++
    const a = raw[j],
      b = raw[j + 1],
      u = (d - a.length) / (b.length - a.length)
    return { x: a.x + u * (b.x - a.x), y: a.y + u * (b.y - a.y), a: a.a }
  })
  return {
    read(t, out) {
      const k = t % 1800,
        l = Math.floor(k),
        u = k - l
      const a = samples[l],
        b = samples[(l + 1) % 1800]
      out.x = a.x + (b.x - a.x) * u
      out.y = a.y + (b.y - a.y) * u
      out.a = a.a
      return out
    },
  }
}
const loop = path()
const stroke = brush(),
  p = {}
export function dance(c, t) {
  c.save()
  c.rotate(-0.22)
  const tick = 3600 + ((t * 195 + 60) % 1800)
  const spacing = 1800 / 7
  c.globalCompositeOperation = 'lighter'
  for (let i = 6; i >= 0; i--) {
    const mark = tick - spacing * i
    const color = paintFor(i)
    for (let j = 0; j < 86; j++) {
      loop.read(mark - j * 4, p)
      glow(c, p.x, p.y, 30, color, 0.115 * (1 - j / 86) ** 2)
    }
    // Fine, separating fibres around each primary ribbon.
    c.strokeStyle = color.color
    for (let k = -8; k <= 8; k++)
      if (k) {
        c.beginPath()
        for (let j = 0; j <= 115; j++) {
          const f = j / 115
          loop.read(mark - 3 * j, p)
          const off =
            Math.sin(f * Math.PI) *
            (k + 3.4 * Math.sin(f * 8 + k * 3 + t * 0.72)) *
            (1 + 0.46 * Math.sin(f * 6 + k))
          c.lineTo(p.x - off * Math.sin(p.a), p.y + off * Math.cos(p.a))
        }
        c.lineWidth = k % 3 ? 0.48 : 0.74
        c.globalAlpha = 0.21 - 0.013 * Math.abs(k)
        c.stroke()
      }
    c.globalAlpha = 1
    stroke(c, loop, mark, spacing * 1.68, color, 1, 5.2)
  }
  for (let i = 6; i >= 0; i--) {
    const color = paintFor(i)
    loop.read(tick - spacing * i, p)
    glow(c, p.x, p.y, 66, color, 0.49)
    glow(c, p.x, p.y, 32, color, 0.76)
    head(c, p, color, i === 0, 1, i === 0 ? 1.19 : 1.22)
  }
  c.restore()
}
