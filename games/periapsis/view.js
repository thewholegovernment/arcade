import { config as C, clamp, limit, TAU } from './flight.js'
import { brush, particle, light, dot, signature } from './ribbon.js'
import { drawCourse } from './forms.js'
import { opening } from './demo.js'
const cam = C.camera

function texture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 768
  const c = canvas.getContext('2d')
  // A seamless tile, anchored to the world. Long contour lines and fine
  // flecks give a stationary frame of reference even between formations.
  for (let j = 0; j < 2; j++) {
    const g = c.createLinearGradient(0, 0, 0, 768)
    for (const [i, a] of [
      [0, 0],
      [0.24, 0.135],
      [0.52, 0.028],
      [0.8, 0.12],
      [1, 0],
    ])
      g.addColorStop(i, 'rgba(' + (j ? '108,198,190' : '166,138,239') + ',' + a + ')')
    c.strokeStyle = g
    c.lineWidth = 0.78
    for (let k = 0; k < 17; k++) {
      c.beginPath()
      for (let y = 0; y <= 768; y += 4) {
        const a = (y / 768) * TAU + j * 3
        const x =
          175 +
          j * 383 +
          74 * Math.cos(a) +
          Math.sin(a * 2 + 0.15 * k) * 32 +
          (k - 8) * (6 + 4 * Math.sin(a))
        c.lineTo(x, y)
      }
      c.stroke()
    }
  }
  for (let i = 0; i < 275; i++) {
    c.fillStyle = 'rgba(184,207,236,' + (0.08 + 0.23 * Math.sin(i * 142) ** 2) + ')'
    const k = 0.6 + (i % 3) * 0.55
    c.fillRect(3 + ((i * 991 + i * i * 7) % 762), 3 + ((i * 71 + i * i * 27) % 762), k, k)
  }
  return canvas
}

export function renderer(canvas) {
  const c = canvas.getContext('2d')
  const tile = texture()
  const sculpture = opening()
  function demo(t) {
    const s = Math.min(w / 366, h / 555, 2.15)
    background(t * 9, t * 13, unit)
    c.setTransform(dpr * s, 0, 0, -dpr * s, dpr * w * 0.5, dpr * h * 0.44)
    sculpture(c, t)
  }
  let w, h, dpr, unit, trail, trace, x, y, zoom
  function resize() {
    w = Math.max(1, canvas.clientWidth)
    h = Math.max(1, canvas.clientHeight)
    dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(3000000 / (w * h)))
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    unit = Math.min(w / cam.width, h / cam.height)
  }
  function reset() {
    x = 0
    y = 92
    zoom = 1
    trace = signature()
    trail = brush()
    trail.add(0, 0, 0, 0, 0)
  }
  function drift(g) {
    const p = g.p
    const sin = Math.sin(p.angle),
      cos = Math.cos(p.angle)
    const turn = p.omega / limit
    // At full curvature follow the centre of the loop. Fade in the
    // tangent look-ahead again on exit without rotating the world.
    const radius = C.speed / limit
    const lead = (1 - Math.abs(turn)) * C.speed
    const tx = p.x + sin * lead * cam.leadX + cos * turn * radius
    const ty = p.y + cos * lead * cam.leadY - sin * turn * radius
    const a = 1 - Math.exp(-cam.follow * C.dt)
    x += (tx - x) * a
    y += (ty - y) * a
    zoom += (1 - 0.058 * Math.abs(turn) - zoom) * (1 - Math.exp(-cam.zoom * C.dt))
    trace.sample(g, turn)
    if (g.ticks % C.trail.spacing === 0) trail.add(p.x, p.y, p.angle, turn, g.time)
  }
  function background(cx, cy, s) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.clearRect(0, 0, w, h)
    const size = 768 * s
    let dx = (w / 2 - cx * s * 0.45) % size,
      dy = (h / 2 + cy * s * 0.45) % size
    if (dx > 0) dx -= size
    if (dy > 0) dy -= size
    for (let i = dx; i < w; i += size)
      for (let j = dy; j < h; j += size) c.drawImage(tile, i, j, size, size)
    c.lineCap = c.lineJoin = 'round'
  }
  function marks(rect) {
    c.save()
    c.scale(1, -1)
    c.fillStyle = '#aec5df'
    c.font = '500 10px Space, sans-serif'
    for (let i = Math.ceil(rect.bottom / 40); i <= rect.top / 40; i++) {
      const main = i % 5 === 0
      c.globalAlpha = main ? 0.52 : 0.25
      c.fillRect(rect.left + 7, -40 * i, main ? 10 : 4, 0.7)
      c.fillRect(rect.right - 7, -40 * i, main ? -10 : -4, 0.7)
      if (main && i !== 0) c.fillText((i * 40) / C.world.metre + ' m', rect.left + 23, -40 * i + 3)
    }
    c.restore()
  }
  function play(g, age = 0) {
    const p = g.p
    const s = unit * zoom * (1 - 0.18 * clamp(age / 0.71) ** 2)
    background(x, y, unit)
    c.setTransform(dpr * s, 0, 0, -dpr * s, dpr * (w / 2 - x * s), dpr * (h / 2 + y * s))
    const rect = {
      left: x - w / (2 * s),
      right: x + w / (2 * s),
      top: y + h / (2 * s),
      bottom: y - h / (2 * s),
    }
    marks(rect)
    trail.draw(c, g.time)
    drawCourse(c, g, rect)
    if (!g.dead) {
      // A quiet compass when the course is above the viewport.
      if (p.y < 0 && g.peak - p.y > 125) {
        c.save()
        c.translate(x, rect.top - 118)
        c.globalAlpha = clamp((g.peak - p.y - 125) / 100) * 0.68
        c.lineWidth = 1.6
        c.strokeStyle = '#becde4'
        c.beginPath()
        for (const dy of [0, 7]) {
          c.moveTo(-8, dy)
          c.lineTo(0, dy + 5)
          c.lineTo(8, dy)
        }
        c.stroke()
        c.restore()
      }
      particle(c, p.x, p.y, p.angle, p.omega / limit, p.next, true, p.held)
    } else {
      const q = clamp(age / 0.65)
      light(c, p.x, p.y, 70, 4, (1 - q) * 0.82)
      c.save()
      c.translate(p.x, p.y)
      c.globalCompositeOperation = 'lighter'
      c.globalAlpha = 1 - q * q
      c.fillStyle = '#ffe7f4'
      for (let i = 0; i < 24; i++) {
        c.rotate(2.4)
        const r = (1 - (1 - q) ** 3) * (15 + ((i * 29) % 41))
        c.fillRect(r, 0, 7 - 6 * q, 1.3)
      }
      c.restore()
      dot(c, p.x, p.y, 5, '#fff')
    }
  }
  resize()
  reset()
  return { resize, drift, reset, play, demo, trace: (canvas) => trace.draw(canvas) }
}
