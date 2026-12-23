// World units are independent of display pixels. Positive y points down.
export const P = Object.freeze({
  width: 360,
  height: 640,
  dt: 1 / 120,
  gravity: 196,
  drag: 0.038,
  friction: 0.075,
  bounce: 0.16,
  radius: 7,
  field: 52,
  goal: 23,
  skin: 0.015,
  maxSpeed: 430,
  motorSpeed: 1,
  glow: 1,
})
const { sin, cos, hypot, min, max } = Math
export const inside = (o, f) => !!f && (o.x - f.x) ** 2 + (o.y - f.y) ** 2 <= P.field ** 2

// Motors evaluate from their own clock. Stopping one never advances its phase.
function pose(m, t) {
  const { x, y, a, slide, spin = 0, fall } = m
  let dx = 0,
    dy = 0
  if (slide) {
    const [sx, sy, speed, phase] = slide
    const u = cos(speed * t + phase)
    dx = sx * u
    dy = sy * u
  }
  if (fall) dy = (fall * t * t) / 2
  return { x: x + dx, y: y + dy, a: a + spin * t }
}

export function world(level) {
  const parts = level.parts.map((m) => ({
    ...m,
    ...pose(m, 0),
    source: m,
    t: 0,
    vx: 0,
    vy: 0,
    w: 0,
  }))
  const [x, y, vx = 0, vy = 0] = level.start
  const ball = { x, y, vx, vy, r: P.radius, held: false }
  const carrier = parts.find((m) => m.orbit)
  if (carrier) carry(ball, carrier)
  return { level, parts, ball, carrier, time: 0, state: 'running', hits: [] }
}

function carry(b, m) {
  const u = m.orbit * cos(m.a),
    v = m.orbit * sin(m.a)
  b.x = m.x + u
  b.y = m.y + v
  b.vx = -v * m.spin * P.motorSpeed
  b.vy = u * m.spin * P.motorSpeed
}

// Closest point on a capsule spine. Circles have half length zero.
function contact(b, m) {
  const x = b.x - m.x,
    y = b.y - m.y,
    range = m.r + b.r
  if (Math.abs(x) > m.h + range || Math.abs(y) > m.h + range) return
  const c = cos(m.a),
    s = sin(m.a)
  const d = max(-m.h, min(m.h, x * c + y * s))
  const u = x - c * d,
    v = y - s * d
  if (u * u + v * v >= range * range) return
  const length = hypot(u, v)
  return { nx: length ? u / length : s, ny: length ? v / length : -c, depth: range - length }
}

function collide(g, b, m, hit) {
  const { nx, ny, depth } = hit
  if (m.hot && !m.held) {
    g.state = 'lost'
    return
  }
  b.x += nx * (depth + P.skin)
  b.y += ny * (depth + P.skin)
  // Relative velocity at the contact, including tangential arm motion.
  const vx = m.held ? 0 : m.vx - m.w * (b.y - ny * b.r - m.y)
  const vy = m.held ? 0 : m.vy + m.w * (b.x - nx * b.r - m.x)
  const vn = (b.vx - vx) * nx + (b.vy - vy) * ny
  if (vn >= 0) return
  const vt = (b.vy - vy) * nx - (b.vx - vx) * ny
  const impulse = -vn * (1 + (vn < -22 ? (m.bounce ?? P.bounce) : 0))
  const slip = vt * min(1, P.dt * (m.grip ?? P.friction))
  b.vx += impulse * nx + slip * ny
  b.vy += impulse * ny - slip * nx
  if (-vn > 32) g.hits.push({ x: b.x - nx * b.r, y: b.y - ny * b.r, power: -vn })
}

// From a separated state, first capsule contact always involves an endpoint.
// A small substep bounds travel well below even the narrowest diameter.
function endTouches(a, b) {
  const x = cos(a.a) * a.h,
    y = sin(a.a) * a.h
  return (
    contact({ x: a.x + x, y: a.y + y, r: a.r }, b) || contact({ x: a.x - x, y: a.y - y, r: a.r }, b)
  )
}

function advance(g, m, dt) {
  if (!m.moving || m.held) return
  const t = m.t + dt * P.motorSpeed
  const next = pose(m.source, t)
  const b = g.ball
  // A motor stalls against the solid stopped particle. Shots reflect instead.
  const future = { ...next, h: m.h, r: m.r }
  const blocked =
    (b.held && contact(b, future)) ||
    g.parts.some((other) => other.held && (endTouches(future, other) || endTouches(other, future)))
  if (blocked) {
    if (m.shot) {
      const [sx, sy, speed, phase] = m.source.slide
      m.source = { ...m.source, slide: [sx, sy, speed, -2 * speed * m.t - phase] }
    }
    m.vx = m.vy = m.w = 0
    return
  }
  if (Math.floor(t * 2) > Math.floor(m.t * 2)) g.tick = true
  m.vx = (next.x - m.x) / dt
  m.vy = (next.y - m.y) / dt
  m.w = (next.a - m.a) / dt
  Object.assign(m, next, { t })
}

export function step(g, field) {
  if (g.state !== 'running') return
  const dt = P.dt,
    b = g.ball
  g.tick = false
  g.time += dt
  g.hits.length = 0
  b.held = inside(b, field)
  for (const m of g.parts) {
    m.held = m.moving && inside(m, field)
  }
  for (const m of g.parts) advance(g, m, dt)
  // The rotating magnetic cradle releases on loss of synchrony.
  if (g.carrier) {
    if (g.carrier.held || b.held) g.carrier = null
    else {
      carry(b, g.carrier)
      return
    }
  }
  if (b.held) return
  b.vy += P.gravity * dt
  const scale = min(1 - P.drag * dt, P.maxSpeed / (hypot(b.vx, b.vy) || 1))
  b.vx *= scale
  b.vy *= scale
  b.x += b.vx * dt
  b.y += b.vy * dt
  for (let i = 0; i < 3; i++) {
    for (const m of g.parts) {
      if (m.orbit) continue
      const hit = contact(b, m)
      if (hit) collide(g, b, m, hit)
      if (g.state === 'lost') return
    }
  }
  if (b.y > 610 || b.x < -10 || b.x > 370 || b.y < 0) g.state = 'lost'
  const [x, y] = g.level.goal
  if (hypot(b.x - x, b.y - y) < P.goal) g.state = 'won'
}
