import { config, clamp, TAU } from './flight.js'

export const violet = '#c796ff',
  green = '#6bffcd'
const lightColors = ['159,79,255', '59,255,181', '202,223,255', '255,205,73', '255,90,81']
const glows = lightColors.map((rgb) => {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const g = c.getContext('2d')
  const field = g.createRadialGradient(48, 48, 0, 48, 48, 48)
  for (const [x, a] of [
    [0, 1],
    [0.09, 0.8],
    [0.21, 0.4],
    [0.4, 0.14],
    [0.7, 0.035],
    [1, 0],
  ])
    field.addColorStop(x, 'rgba(' + rgb + ',' + a + ')')
  g.fillStyle = field
  g.fillRect(0, 0, 96, 96)
  return c
})
export function light(c, x, y, r, index, alpha = 1) {
  c.globalAlpha = alpha
  c.drawImage(glows[index], x - r, y - r, r * 2, r * 2)
  c.globalAlpha = 1
}

export function dot(c, x, y, r, color) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = color
  c.fill()
}

const inks = Array.from({ length: 101 }, (_, i) => {
  const k = Math.abs(i - 50) / 50
  const color = i < 50 ? [69, 255, 186] : [183, 108, 255]
  return (
    'rgb(' + color.map((v, j) => Math.round([217, 232, 255][j] * (1 - k) + k * v)).join(',') + ')'
  )
})

// Reuse a fixed ring of samples. Times and normals belong to world-space
// positions so the brush cannot drift when the camera changes direction.
export function brush(
  life = config.trail.seconds,
  capacity = Math.ceil(life / (config.dt * config.trail.spacing)) + 2,
) {
  const points = Array.from({ length: capacity }, () => ({}))
  let head = 0,
    count = 0,
    ink = 0
  const at = (i) => points[(head + capacity - count + i) % capacity]
  function add(x, y, angle, bend, t) {
    const p = points[head]
    p.x = x
    p.y = y
    p.nx = Math.cos(angle)
    p.ny = -Math.sin(angle)
    p.t = t
    ink += (Math.sign(bend) * Math.pow(Math.abs(bend), 0.34) - ink) * 0.35
    p.ink = ink
    p.color = inks[Math.round(50 + 50 * ink)]
    p.glow = Math.abs(ink) < 0.14 ? 2 : ink > 0 ? 0 : 1
    p.pressure = Math.abs(bend)
    head = (head + 1) % capacity
    count = Math.min(count + 1, capacity)
  }
  function draw(c, t, demo = false) {
    if (count < 2) return
    const power = config.trail.light
    const width = config.trail.width * (demo ? 1.42 : 1)
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.lineCap = 'butt'
    c.lineJoin = 'round'
    for (let i = 1; i < count; i += 2) {
      const p = at(i)
      const a = clamp(1 - (t - p.t) / life)
      light(
        c,
        p.x,
        p.y,
        (demo ? 38 : 27) * (0.56 + a * 0.44),
        p.glow,
        power *
          (0.063 + 0.09 * p.pressure) *
          a *
          a *
          (demo ? Math.min(0.85, Math.hypot(p.x - at(i - 1).x, p.y - at(i - 1).y) * 0.45) : 1),
      )
    }
    for (let i = 0; i < count - 1; i += 5) {
      const end = Math.min(i + 5, count - 1)
      const p = at(i),
        q = at(end)
      const k = clamp(1 - (t - q.t) / life)
      if (!k) continue
      const weight = width * (0.25 + 0.75 * k) * (0.8 + 0.37 * q.pressure)
      let pigment = p.color
      if (p.color !== q.color) {
        pigment = c.createLinearGradient(p.x, p.y, q.x, q.y)
        pigment.addColorStop(0, p.color)
        pigment.addColorStop(1, q.color)
      }
      c.beginPath()
      c.moveTo(p.x, p.y)
      for (let j = i + 1; j <= end; j++) c.lineTo(at(j).x, at(j).y)
      c.strokeStyle = pigment
      c.globalAlpha = 0.17 * k * k * power
      c.lineWidth = weight * 2
      c.stroke()
      c.globalAlpha = 0.87 * k ** 1.32
      c.lineWidth = weight
      c.stroke()
      c.globalAlpha = 0.72 * k ** 3 * power
      c.lineWidth = weight * 0.39
      c.strokeStyle = '#fff'
      c.stroke()

      c.lineWidth = demo ? 0.82 : 0.58
      c.globalAlpha = 0.57 * k ** 1.24
      c.strokeStyle = pigment
      for (let side = -1; side <= 1; side += 2) {
        c.beginPath()
        for (let j = i; j <= end; j++) {
          const v = at(j)
          const age = (t - v.t) / life
          const off =
            side *
            (1.7 + Math.sin(age * 3) * 6 + 2.5 * Math.cos(v.t * 4 + side * 2)) *
            Math.min(1, age * 6)
          c.lineTo(v.x + off * v.nx, v.y + off * v.ny)
        }
        c.stroke()
      }
    }
    c.restore()
  }
  return { add, draw }
}

export function particle(c, x, y, angle, bend, next, showCue = true, held = false) {
  const r = config.radius
  const glow = Math.abs(bend) < 0.04 ? 2 : bend > 0 ? 0 : 1
  c.save()
  c.translate(x, y)
  c.rotate(-angle)
  c.globalCompositeOperation = 'lighter'
  light(c, 0, 0, 54, glow, 0.42)
  light(c, 0, 0, 29, glow, 0.87)
  light(c, 0, 0, 17, 2, 0.78)
  c.beginPath()
  c.ellipse(0, 0, r, r * 1.16, 0, 0, TAU)
  c.fillStyle = '#fff'
  c.fill()
  if (showCue) {
    // Arrow is always in the local frame of the particle. While held it
    // already shows the next press, independent of the current trail.
    const size = held ? 0.8 : 1
    c.scale(next * size, size)
    c.globalAlpha = held ? 0.74 : 1
    c.globalCompositeOperation = 'source-over'
    const color = next > 0 ? violet : green
    const line = c.createLinearGradient(0, 7, 12, 32)
    line.addColorStop(0, color + '30')
    line.addColorStop(1, color)
    c.strokeStyle = line
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(0, 10)
    c.bezierCurveTo(0, 19, 4, 28, 17, 30)
    c.stroke()
    c.beginPath()
    c.moveTo(23, 30)
    c.lineTo(13, 34)
    c.lineTo(15, 29.6)
    c.lineTo(14, 24)
    c.closePath()
    c.fillStyle = color
    c.fill()
    light(c, 17, 30, 15, next > 0 ? 0 : 1, 0.37)
  }
  c.restore()
}

// Keep a miniature of this run. Halving the sampling rate as the buffer
// fills gives the whole route a fixed memory budget, even in long games.
export function signature() {
  const points = new Array(2048)
  let count = 0,
    stride = 4
  function add(x, y, bend) {
    if (count === points.length) {
      for (let i = 0; i < count / 2; i++) points[i] = points[2 * i]
      count /= 2
      stride *= 2
    }
    points[count++] = {
      x,
      y,
      color: inks[Math.round(50 + 50 * Math.sign(bend) * Math.sqrt(Math.abs(bend)))],
    }
  }
  add(0, 0, 0)
  function sample(g, bend) {
    if (g.ticks % stride === 0 || g.dead) add(g.p.x, g.p.y, bend)
  }
  function draw(canvas) {
    const c = canvas.getContext('2d')
    const { width, height } = canvas
    c.clearRect(0, 0, width, height)
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0
    for (let i = 0; i < count; i++) {
      const { x, y } = points[i]
      x1 = Math.min(x1, x)
      x2 = Math.max(x2, x)
      y1 = Math.min(y1, y)
      y2 = Math.max(y2, y)
    }
    // Rotate long climbs onto the long axis of the score sheet.
    const rotate = y2 - y1 > x2 - x1
    const w = rotate ? y2 - y1 : x2 - x1,
      h = rotate ? x2 - x1 : y2 - y1
    const s = Math.min((width - 50) / Math.max(w, 1), (height - 36) / Math.max(h, 1))
    c.save()
    c.translate(width / 2, height / 2)
    if (rotate) c.rotate(Math.PI / 2)
    c.scale(s, -s)
    c.translate(-(x1 + x2) / 2, -(y1 + y2) / 2)
    c.lineCap = 'round'
    c.lineWidth = 3.5 / s
    for (let i = 1; i < count; i++) {
      const p = points[i - 1],
        q = points[i]
      c.beginPath()
      c.moveTo(p.x, p.y)
      c.lineTo(q.x, q.y)
      c.strokeStyle = q.color
      c.stroke()
    }
    const end = points[count - 1]
    dot(c, 0, 0, 4 / s, green)
    light(c, end.x, end.y, 27 / s, 0)
    dot(c, end.x, end.y, 6 / s, 'white')
    c.restore()
  }
  return { sample, draw }
}
