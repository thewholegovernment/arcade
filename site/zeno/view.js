import { P, inside } from './physics.js'

const TAU = 2 * Math.PI,
  ice = '#97fafa',
  red = '#ff8c70',
  gold = '#ffdb91'
const { cos, sin, abs } = Math
const canvas = document.querySelector('canvas'),
  c = canvas.getContext('2d')
let field = null,
  ripple = null,
  time = 0,
  start = 0
const dust = Array.from({ length: 170 }, () => ({
  x: Math.random() * 360,
  y: Math.random() * 640,
  v: Math.random() * 6 + 1,
  r: Math.random() ** 3 + 0.2,
}))
const wheels = [
  { r: 122, s: 0.15, t: 0 },
  { r: 91, s: -0.26, t: 0 },
  { r: 58, s: 0.42, t: 0 },
]
const trail = [],
  sparks = []
const stage = canvas.parentElement
let offsetX, offsetY
function resize() {
  const { width, height } = canvas.getBoundingClientRect()
  const scale = stage.getBoundingClientRect().width / 360
  // Cap the fill cost of ultrawide and high-density displays.
  const ratio = Math.min(devicePixelRatio, 2.5, Math.sqrt(2700000 / (width * height)))
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  offsetX = (width / scale - 360) / 2
  offsetY = (height / scale - 640) / 2
  c.setTransform(scale * ratio, 0, 0, scale * ratio, 0, 0)
  c.translate(offsetX, offsetY)
}
const observer = new ResizeObserver(resize)
observer.observe(stage)
observer.observe(canvas)
resize()

function disc(x, y, r, color) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = color
  c.fill()
}
function arc(x, y, r, color, w = 0.7, a = 0, b = TAU) {
  c.beginPath()
  c.arc(x, y, r, a, b)
  c.lineWidth = w
  c.strokeStyle = color
  c.stroke()
}
function line(x, y, X, Y, color, w = 1) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(X, Y)
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke()
}
function bloom(x, y, r, color, alpha = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(0.36, color + '55')
  g.addColorStop(1, color + '00')
  c.save()
  c.globalAlpha *= alpha * P.glow
  c.globalCompositeOperation = 'lighter'
  disc(x, y, r, g)
  c.restore()
}
function ticks(r, n, color, major = 6) {
  c.beginPath()
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n
    const l = i % major ? 2 : 6
    c.moveTo(cos(a) * r, sin(a) * r)
    c.lineTo(cos(a) * (r + l), sin(a) * (r + l))
  }
  c.lineWidth = 0.72
  c.strokeStyle = color
  c.stroke()
}
function crystal(x, y, r) {
  const g = c.createLinearGradient(x - r, y - r, x + r, y + r)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.34, '#d9faff')
  g.addColorStop(0.4, '#7fcae0')
  g.addColorStop(0.7, '#eaffff')
  g.addColorStop(1, '#7fa3c3')
  return g
}
function core(x, y, color, held, r = 8) {
  disc(x, y, r + 2, '#0a1420')
  arc(x, y, r + 2, held ? 'white' : color, 1)
  arc(x, y, r - 1, color + '99')
  bloom(x, y, 23, color, 0.36)
  disc(x, y, r * 0.52, held ? '#fff' : color)
  if (held) {
    for (let j = 0; j < 4; j++) {
      const a = (TAU * j) / 4
      arc(x, y, r + 9, '#ecffff', 1.4, a - 0.29, a + 0.29)
    }
  }
}
function particle(x, y, held, r = P.radius) {
  bloom(x, y, r * 5, '#72dfff', 0.52)
  bloom(x, y, r * 2.4, '#e8ffff', 0.8)
  disc(x, y, r, 'white')
  if (held) arc(x, y, r + 6, '#fff', 1)
}

function sculpture(dt) {
  const x = 180,
    y = 292
  c.save()
  c.translate(x, y)
  bloom(0, 0, 180, '#217490', 0.33)
  arc(0, 0, 144, '#80e9ff38')
  ticks(138, 120, '#96e3ff7a', 10)
  for (let i = 0; i < 3; i++) {
    const m = wheels[i],
      r = m.r
    const point = () => ({ x: x + r * cos(m.t + i * 2), y: y + r * sin(m.t + i * 2) })
    const held = inside(point(), field)
    if (!held) m.t += m.s * dt
    const p = point()
    c.save()
    c.rotate(m.t + i * 2)
    const color = held ? '#ffffff' : i === 1 ? gold : ice
    const metal = c.createLinearGradient(-r, 0, r, 0)
    ;['#7199a6', '#31495d', '#101d2a', '#427080', '#15202d', '#709bac'].forEach((k, j) =>
      metal.addColorStop(j / 5, k),
    )
    arc(0, 0, r + 9, color + '44')
    arc(0, 0, r - 9, color + '33')
    ticks(r - 14, i === 2 ? 48 : 96, color + '99')
    for (let j = 0; j < 5; j++) {
      const a = (j * TAU) / 5,
        b = a + TAU / 5 - 0.095
      arc(0, 2, r, '#01080b', 13, a, b)
      arc(0, 0, r, held ? crystal(0, 0, r) : metal, 10, a, b)
      arc(0, 0, r - 5, color + 'aa', 0.9, a, b)
      arc(0, 0, r + 4, '#afeeff55', 1, a, b)
      arc(0, 0, r, '#081622', 3, a + 0.14, b - 0.14)
      arc(0, 0, r, color, 1.1, a + 0.16, b - 0.24)
      disc(cos(a + 0.07) * r, sin(a + 0.07) * r, 1.3, '#08111a')
    }
    c.restore()
    bloom(p.x - x, p.y - y, 40, color, 0.36)
    core(p.x - x, p.y - y, color, held, 9)
  }
  const held = inside({ x, y }, field)
  if (!held) centerAngle += dt * 0.84
  c.rotate(centerAngle)
  for (let i = 0; i < 4; i++) {
    c.rotate(TAU / 4)
    arc(0, 0, 31, ice, 1, 0, 1.27)
    disc(31, 0, 1.9, '#fff')
  }
  bloom(0, 0, 62, '#52f4ff', 0.66)
  particle(0, 0, held, 11)
  c.restore()
}
let centerAngle = 0

function portal([x, y]) {
  c.save()
  c.translate(x, y)
  const p = 0.5 + 0.5 * sin(2.8 * time)
  bloom(0, 0, 49, gold, 0.24 + p * 0.26)
  disc(0, 0, 19, '#151c23')
  arc(0, 0, 23, gold + '69')
  arc(0, 0, 19, gold, 1.35)
  c.rotate(time * 0.35)
  for (let i = 0; i < 4; i++) {
    c.rotate(TAU / 4)
    arc(0, 0, 26, gold, 1.1, 0, 0.92)
    disc(23, 0, 1.4, 'white')
  }
  c.rotate(time * -0.79)
  c.strokeStyle = gold
  c.strokeRect(-9, -9, 18, 18)
  bloom(0, 0, 17, gold, 0.6)
  disc(0, 0, 2 + p * 2, '#fff4ce')
  c.restore()
}
function tracks(m) {
  c.save()
  const color = m.hot ? red : ice
  const { x, y, slide, spin, fall } = m.source
  c.translate(x, y)
  if (slide || fall) {
    const [u, v] = slide || [0, 0]
    c.setLineDash([2, 5])
    line(-u, -v, u, fall ? 560 - y : v, color + '70')
    c.setLineDash([])
    for (const k of [-1, 1]) arc(k * u, k * v, 3, color + '99', 1)
  }
  if (spin) {
    const r = m.orbit || m.h + 7
    arc(0, 0, r, color + '52')
    ticks(r + 3, 60, color + '61', 10)
    const a = m.a + Math.sign(spin) * 0.7
    c.rotate(a)
    c.scale(1, Math.sign(spin))
    line(r - 4, -5, r, 0, color)
    line(r + 4, -5, r, 0, color)
  }
  c.restore()
}
function mechanism(m) {
  c.save()
  c.translate(m.x, m.y)
  c.rotate(m.a)
  c.lineCap = 'round'
  const { h, r, held } = m,
    color = held ? '#dbfaff' : m.hot ? red : ice
  if (!m.moving) {
    line(-h, 1, h, 1, '#01040a', r * 2 + 2)
    line(-h, 0, h, 0, '#2a4053', r * 2)
    line(-h, -r + 1, h, -r + 1, '#90aebd', 1.4)
    line(-h, r - 1, h, r - 1, '#496174', 1)
    for (let j = -h + 10; j < h - 6; j += 8) line(j, 1, j + 2, -1, '#7896a078', 0.8)
    for (const x of [-h, h]) {
      disc(x, 0, 3, '#101c29')
      disc(x, 0, 1, '#8caabd')
    }
  } else if (m.orbit) {
    line(-44, 0, 87, 0, '#435b6c', 7)
    line(-44, 0, 87, 0, color, 1)
    disc(-44, 0, 10, '#304758')
    arc(-44, 0, 10, color)
    arc(87, 0, 13, color, 2, -0.8, 4)
    core(0, 0, color, held, 12)
  } else if (m.shot) {
    bloom(0, 0, 29, color, 0.5)
    core(0, 0, color, held, r - 2)
    arc(0, 0, 14, color + '77')
  } else {
    const g = c.createLinearGradient(0, -r, 0, r)
    g.addColorStop(0, color)
    g.addColorStop(0.2, m.hot ? '#8a473b' : '#467286')
    g.addColorStop(0.61, '#142433')
    g.addColorStop(1, '#395469')
    line(-h, 1, h, 1, '#030812', r * 2 + 2)
    line(-h, 0, h, 0, held ? crystal(0, 0, h) : g, r * 2)
    line(-h, 0, h, 0, '#09131d', r)
    line(-h, 0, h, 0, color, 1.65)
    for (const x of [-h, h]) {
      disc(x, 0, r * 0.72, '#111c25')
      disc(x, 0, 2.6, color)
      bloom(x, 0, 13, color, 0.46)
    }
    core(0, 0, color, held, 9)
  }
  c.restore()
}
export function burst(x, y, color = ice, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU,
      s = Math.random() * 75 + 20
    sparks.push({ x, y, color, vx: s * cos(a), vy: s * sin(a), life: 0.45 })
  }
}
export function record(g) {
  if (!g.ball.held) {
    trail.unshift({ x: g.ball.x, y: g.ball.y })
    if (trail.length > 23) trail.pop()
  }
  for (const hit of g.hits) burst(hit.x, hit.y, '#defaff', 5)
}
export function clear() {
  trail.length = sparks.length = 0
  ripple = field = null
}
export function setField(f) {
  if (!field && f) start = time
  if (field && !f) ripple = { ...field, t: time }
  field = f
}
function temporal() {
  if (ripple) {
    const k = (time - ripple.t) / 0.43
    if (k >= 1) ripple = null
    else {
      c.save()
      c.globalAlpha = (1 - k) ** 2
      arc(ripple.x, ripple.y, P.field + 50 * k, ice, 1.5)
      arc(ripple.x, ripple.y, P.field * (1 - k), '#dcffff77', 1)
      c.restore()
    }
  }
  if (!field) return
  const { x, y } = field,
    r = P.field * (1 - (1 - Math.min(1, (time - start) * 8)) ** 3)
  const g = c.createRadialGradient(x, y, 0, x, y, Math.max(0.1, r))
  g.addColorStop(0, '#60bfff12')
  g.addColorStop(0.84, '#74dafa2b')
  g.addColorStop(1, '#afffff85')
  disc(x, y, r, g)
  arc(x, y, r, '#e4ffff', 1.35)
  arc(x, y, r + 3, '#92faff66', 1)
  arc(x, y, r * 0.8, '#afffff70')
  arc(x, y, r * 0.64, '#afffff3d')
  c.save()
  c.translate(x, y)
  c.rotate((time - start) * 0.24)
  ticks(r + 5, 48, '#9cecffb3', 12)
  for (let j = 0; j < 4; j++) {
    c.rotate(TAU / 4)
    arc(0, 0, r + 10, ice, 1.2, 0.25, 1.29)
    bloom(r, 0, 15, ice, 0.55)
  }
  c.restore()
}

export function draw(g, dt) {
  time += dt
  c.clearRect(-offsetX - 1, -offsetY - 1, 362 + 2 * offsetX, 642 + 2 * offsetY)
  for (const d of dust) {
    if (!inside(d, field)) d.y = (d.y + 640 - d.v * dt) % 640
    disc(d.x, d.y, d.r, '#c8f7ff65')
  }
  if (!g) sculpture(dt)
  else {
    for (const m of g.parts) if (m.moving) tracks(m)
    for (const m of g.parts) mechanism(m)
    portal(g.level.goal)
    for (let i = trail.length - 1; i >= 0; i--) {
      const p = trail[i]
      disc(p.x, p.y, 5 * (1 - i / 24), '#a5faff2e')
    }
    const b = g.ball
    if (g.state === 'running') particle(b.x, b.y, b.held)
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i]
    if (!inside(p, field)) {
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
    }
    if (p.life <= 0) {
      sparks.splice(i, 1)
      continue
    }
    disc(p.x, p.y, p.life * 3, p.color)
  }
  temporal()
}
