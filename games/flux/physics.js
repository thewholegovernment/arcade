import { C, bound, radius, cos, sin, hypot } from './tuning.js'
import { feed, generator, motor } from './course.js'

const dt = C.step,
  { abs, min, max, sqrt } = Math
const event = (g, kind, x = g.x, y = g.y, power = 1) => g.events.push({ kind, x, y, power })
const body = (x, y, vx, vy) => ({ x, y, vx, vy, px: x, py: y })
export const mass = (g) => (g.solid ? g.units : g.fluid.length)
export const depth = (g) => Math.floor(g.deepest / C.meters)

// Equal-area spiral, recentered to avoid any center-of-mass drift on quick taps.
function melt(g) {
  const n = g.units,
    ps = g.fluid
  let sx = 0,
    sy = 0
  for (let i = 0; i < n; i++) {
    const a = i * 2.399963,
      r = C.unit * sqrt(i) * 0.94
    const x = cos(a) * r,
      y = sin(a) * r
    ps.push(body(g.x + x, g.y + y, g.vx, g.vy))
    sx += x
    sy += y
  }
  for (const p of ps) {
    p.px = p.x -= sx / n
    p.py = p.y -= sy / n
    const stretch = bound(g.vy * 0.19, -26, 78)
    p.vy += ((p.y - g.y) * stretch) / radius(n)
    p.vx -= ((p.x - g.x) * stretch) / radius(n)
  }
  g.solid = false
}

export function create(seed = 1, lab) {
  const g = {
    seed: seed >>> 0,
    random: generator(seed),
    sections: lab?.sections ?? [],
    lab: !!lab,
    count: 0,
    next: 282,
    recent: [],
    active: [],
    events: [],
    time: 0,
    ticks: 0,
    x: lab?.x ?? 117,
    y: lab?.y ?? 0,
    vx: lab?.vx ?? 0,
    vy: lab?.vy ?? 0,
    units: lab?.mass ?? C.initial,
    solid: true,
    held: !!lab?.solid,
    fluid: [],
    loose: [],
    impactAt: -2,
    changedAt: -2,
    lastDrain: -2,
    dead: '',
    deepest: 0,
    combo: 0,
    bonus: 0,
    score: 0,
    shattered: 0,
    losses: 0,
    recovered: 0,
    cleared: 0,
    bounces: 0,
  }
  if (!g.held) melt(g)
  if (!lab) feed(g)
  return g
}

// Closest point on the spine. Return the overlap and contact normal in a
// reusable record, shared by collision, fit and recovery checks.
const hit = { x: 0, y: 0, depth: 0 }
function contact(x, y, r, m) {
  const dx = x - m.x,
    dy = y - m.y,
    d = r + m.r
  if (abs(dx) > abs(m.c) * m.h + d || abs(dy) > abs(m.s) * m.h + d) return false
  const t = bound(dx * m.c + dy * m.s, -m.h, m.h)
  const u = dx - m.c * t,
    v = dy - m.s * t,
    l2 = u * u + v * v
  if (l2 >= d * d) return false
  const l = sqrt(l2)
  hit.x = l ? u / l : m.s
  hit.y = l ? v / l : -m.c
  hit.depth = d - l
  return true
}
function prepare(g) {
  g.active.length = 0
  for (const section of g.sections)
    for (const m of section.parts) {
      if (m.broken) continue
      if (m.motion) motor(m, g.time)
      if (abs(m.y - g.y) > m.h + 240) continue
      m.section = section
      g.active.push(m)
    }
}
function average(g) {
  let x = 0,
    y = 0,
    vx = 0,
    vy = 0
  const ps = g.fluid,
    n = ps.length
  if (!n) return
  for (const p of ps) {
    x += p.x
    y += p.y
    vx += p.vx
    vy += p.vy
  }
  g.x = x / n
  g.y = y / n
  g.vx = vx / n
  g.vy = vy / n
}

// A sphere may form against a surface, but cannot form across a beam or grate.
// If the members span both sides they keep flowing until they clear it.
function solidify(g) {
  const r = radius(mass(g))
  let x = g.x,
    y = g.y
  for (const p of g.fluid) if ((p.x - x) ** 2 + (p.y - y) ** 2 > (r * 2.55) ** 2) return false
  for (let k = 0; k < 4; k++) {
    x = bound(x, C.wall + r, C.width - C.wall - r)
    for (const m of g.active)
      if (contact(x, y, r, m)) {
        const nx = hit.x,
          ny = hit.y,
          d = hit.depth
        if (d > r * 0.8) return false
        for (const p of g.fluid) if ((p.x - x) * nx + (p.y - y) * ny < d - r - m.r) return false
        x += nx * (d + C.skin)
        y += ny * (d + C.skin)
      }
  }
  if (x < C.wall + r - 0.01 || x > C.width - C.wall - r + 0.01 || hypot(x - g.x, y - g.y) > r * 0.8)
    return false
  if (g.active.some((m) => contact(x, y, r - 0.01, m))) return false
  // Bring a spread-out puddle up off its contact patch over a few steps.
  // Do not count this shape change as a launch impulse.
  const shift = hypot(x - g.x, y - g.y)
  if (shift > 3 || g.fluid.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > (r * 1.66) ** 2)) {
    const contraction = 0.16
    const dx = (x - g.x) * min(1, 2.3 / (shift + 0.001)),
      dy = (y - g.y) * min(1, 2.3 / (shift + 0.001))
    for (const p of g.fluid) {
      p.x += dx + (g.x - p.x) * contraction
      p.y += dy + (g.y - p.y) * contraction
    }
    average(g)
    return false
  }
  g.solid = true
  g.x = x
  g.y = y
  g.units = g.fluid.length
  g.fluid.length = 0
  event(g, 'lock')
  return true
}
function die(g, cause) {
  if (g.dead) return
  g.dead = cause
  event(g, 'end')
}
function bonus(g, count, x = g.x, y = g.y) {
  g.bonus += count
  event(g, 'points', x, y, count)
}
function damage(g, section, x, y) {
  g.combo = 0
  g.losses++
  if (section) section.damaged = true
  event(g, 'damage', x, y)
  if (mass(g) === 0 || mass(g) + g.loose.length < C.minimum) die(g, 'Mass depleted')
}
function separate(g, p, section) {
  p.life = C.grace
  p.origin = section
  g.loose.push(p)
}
function split(g, i, m, splash) {
  const p = g.fluid[i]
  g.fluid.splice(i, 1)
  if (splash) {
    // These particles still exist. No score for reabsorbing the same
    // unit repeatedly on one obstacle.
    p.vx = p.x < g.x ? -139 : 139
    p.vy = -122
    separate(g, p, m?.section)
  } else damage(g, m?.section, p.x, p.y)
}
function impact(g, speed, m, x, y) {
  if (g.time - g.impactAt < 0.11 || speed < 54) return
  g.impactAt = g.time
  if (g.solid) {
    g.bounces++
    if (m?.type === 'rotor') m.section.returns = (m.section.returns || 0) + 1
    if (m && !m.section.bounced) {
      m.section.bounced = true
      if (g.time - g.changedAt < 0.24) bonus(g, 12, x, y)
    }
  }
  event(g, g.solid ? 'bounce' : 'splash', x, y, min(1, speed / 320))
}
function rigid(g) {
  const r = radius(g.units)
  g.vy = min(g.terminal, g.vy + C.gravity * dt)
  g.x += g.vx * dt
  g.y += g.vy * dt
  let squeezed = 0
  for (let k = 0; k < C.passes; k++) {
    const left = C.wall + r,
      right = C.width - left
    if (g.x < left || g.x > right) {
      const side = g.x < left ? 1 : -1
      if (g.vx * side < 0) {
        impact(g, abs(g.vx), null, g.x - side * r, g.y)
        g.vx *= -0.58
      }
      g.x = bound(g.x, left, right)
    }
    for (const m of g.active) {
      if (m.broken || !contact(g.x, g.y, r, m)) continue
      if (m.type === 'mill') {
        die(g, 'Caught in the rollers')
        return
      }
      const { x: nx, y: ny, depth } = hit
      const x = g.x - r * nx,
        y = g.y - r * ny
      const ux = m.vx - m.w * (y - m.y),
        uy = m.w * (x - m.x)
      const vn = (g.vx - ux) * nx + (g.vy - uy) * ny
      if (m.type === 'glass' && -vn >= C.glassSpeed) {
        m.broken = true
        g.vy *= 0.86
        g.vx *= 0.94
        g.shattered++
        bonus(
          g,
          35 + (g.time - g.changedAt < 0.28 ? 15 : 0) + (m.section.name === 'bypass' ? 40 : 0),
          x,
          y,
        )
        event(g, 'shatter', x, y, m)
        continue
      }
      if (m.type === 'piston' && k === 0) squeezed |= nx > 0 ? 1 : 2
      g.x += nx * (depth + C.skin)
      g.y += ny * (depth + C.skin)
      if (vn >= 0) continue
      const vt = (g.vy - uy) * nx - (g.vx - ux) * ny
      const normal = -vn * (1 + (vn < -60 ? C.bounce : 0)),
        tangent = vt * C.slide * dt
      g.vx += nx * normal + ny * tangent
      g.vy += ny * normal - nx * tangent
      impact(g, -vn, m, x, y)
    }
  }
  if (squeezed === 3) die(g, 'Crushed between pistons')
  g.vx = bound(g.vx, -C.horizontalLimit, C.horizontalLimit)
  g.vy = bound(g.vy, -g.terminal, g.terminal)
}

function liquid(g) {
  const ps = g.fluid,
    r = C.unit,
    n = ps.length
  const tension = g.held ? C.gather : C.cohesion
  const fall = min(C.gravity, (g.terminal - g.vy) / dt)
  const speed = g.held ? 0 : bound(g.vy / g.terminal, 0, 1)
  const stretch = speed * 0.42
  // Air pulls more strongly on the exposed tail. Subtract its mean so
  // reshaping the drop never gives its center a free acceleration.
  const rad = radius(n)
  let drag = 0
  for (const p of ps) {
    p.wake = bound((g.y - p.y) / rad - 0.44, 0, 1) * rad * 31 * speed ** 2
    drag += p.wake / n
  }
  for (const p of ps) {
    p.px = p.x
    p.py = p.y
    const dx = g.x - p.x,
      dy = g.y - p.y
    const pull = min(tension, (g.held ? 2100 : 1100) / sqrt(dx * dx + dy * dy + 0.001))
    p.vx += (dx * pull * (1 + stretch) + (g.vx - p.vx) * C.viscosity) * dt
    p.vy += (dy * pull * (1 - stretch) + (g.vy - p.vy) * C.viscosity + fall + drag - p.wake) * dt
    p.vx = bound(p.vx, -C.horizontalLimit, C.horizontalLimit)
    p.vy = bound(p.vy, -g.terminal, g.terminal + C.internalSpeed)
    p.x += p.vx * dt
    p.y += p.vy * dt
  }
  let burn, violent
  for (let pass = 0; pass < C.passes; pass++) {
    // Position-based pressure. All internal displacements are equal and opposite.
    for (let i = 0; i < n; i++) {
      const a = ps[i]
      for (let j = 0; j < i; j++) {
        const b = ps[j]
        const dx = b.x - a.x,
          dy = b.y - a.y,
          d2 = dx * dx + dy * dy
        if (d2 >= C.spacing * C.spacing) continue
        const k = (C.spacing / sqrt(d2 + 0.000001) - 1) * C.pressure
        a.x -= dx * k
        a.y -= dy * k
        b.x += dx * k
        b.y += dy * k
      }
    }
    for (const p of ps) {
      p.x = bound(p.x, C.wall + r, C.width - C.wall - r)
      for (const m of g.active) {
        if (m.type === 'grate' || m.type === 'mill' || !contact(p.x, p.y, r, m)) continue
        const { x: nx, y: ny, depth } = hit
        p.x += nx * (depth + C.skin)
        p.y += ny * (depth + C.skin)
        if (pass !== 0) continue
        const ux = m.vx - m.w * (p.y - m.y),
          uy = m.w * (p.x - m.x)
        const vx = p.vx - ux,
          vy = p.vy - uy,
          speed = -vx * nx - vy * ny
        const friction = bound((vx * ny - vy * nx) * C.grip * dt * dt, -0.3, 0.3)
        p.x -= ny * friction
        p.y += nx * friction
        if (m.type === 'heat') burn = { p, m }
        if (speed > 85 && g.time - g.impactAt > 0.11) {
          if (
            speed > C.impactSpeed &&
            g.vy > C.impactSpeed * 0.79 &&
            n > C.minimum + 1 &&
            m.type !== 'drain'
          )
            violent = { p, m }
          impact(g, speed, m, p.x, p.y)
        }
      }
    }
  }
  for (const p of ps) {
    p.vx = bound((p.x - p.px) / dt, -C.horizontalLimit, C.horizontalLimit)
    p.vy = bound((p.y - p.py) / dt, -g.terminal, g.terminal + C.internalSpeed)
  }
  if (burn && g.time - g.lastDrain >= C.drainPeriod) {
    g.lastDrain = g.time
    split(g, ps.indexOf(burn.p), burn.m, false)
  } else if (violent) split(g, ps.indexOf(violent.p), violent.m, true)
  average(g)
  // A narrow stream can bridge a splitter briefly. Unconnected outliers
  // eventually become free droplets instead of tethering the camera.
  let detached = false
  for (let i = ps.length - 1; i >= 0 && ps.length > 1; i--) {
    const p = ps[i]
    const d2 = (p.x - g.x) ** 2 + (p.y - g.y) ** 2
    p.separation = d2 > 76 ** 2 ? (p.separation || 0) + dt : 0
    if (d2 > 110 ** 2 || p.separation > 0.19) {
      const section = g.sections.find((s) => !s.scored)
      separate(g, p, section)
      ps.splice(i, 1)
      detached = true
    }
  }
  if (detached) average(g)
}

function absorb(g, x, y) {
  if (g.solid) g.units++
  else g.fluid.push(body(x, y, g.vx, g.vy))
  event(g, 'merge', x, y)
}
function droplets(g) {
  const r = radius(mass(g))
  for (const s of g.sections)
    for (const d of s.drops) {
      if (d.taken || hypot(d.x - g.x, d.y - g.y) > r + 12) continue
      d.taken = true
      if (mass(g) + g.loose.length < C.maximum) absorb(g, d.x, d.y)
      bonus(g, 18, d.x, d.y)
    }
  for (let i = g.loose.length - 1; i >= 0; i--) {
    const p = g.loose[i]
    const dx = g.x - p.x,
      dy = g.y - p.y,
      d = hypot(dx, dy)
    p.life -= dt
    if (p.life <= 0 || d > 225) {
      g.loose.splice(i, 1)
      damage(g, p.origin, p.x, p.y)
      continue
    }
    if (d < C.recall && p.life < C.grace - 0.18) {
      if (d < r + 6 && mass(g) < C.maximum) {
        absorb(g, p.x, p.y)
        g.recovered++
        if (p.origin && !p.origin.reclaimed) {
          p.origin.reclaimed = true
          bonus(g, 8, p.x, p.y)
        }
        g.loose.splice(i, 1)
        continue
      }
      const k = (g.held ? 50 : 22) * dt
      p.vx += dx * k
      p.vy += dy * k
    }
    p.vy = min(g.terminal, p.vy + C.gravity * dt)
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.x < C.wall + 4 || p.x > C.width - C.wall - 4) {
      p.x = bound(p.x, C.wall + 4, C.width - C.wall - 4)
      p.vx *= -0.35
    }
    for (const m of g.active)
      if (!m.broken && m.type !== 'grate' && m.type !== 'mill' && contact(p.x, p.y, 3, m)) {
        p.x += hit.x * hit.depth
        p.y += hit.y * hit.depth
        const v = min(0, hit.x * p.vx + hit.y * p.vy)
        p.vx -= hit.x * v
        p.vy -= hit.y * v
      }
  }
}

export function step(g, held) {
  g.events.length = 0
  if (g.dead) return
  g.time = ++g.ticks * dt
  g.terminal = min(C.maxSpeed, C.speed + g.deepest * 0.006)
  if (!g.lab) feed(g)
  prepare(g)
  if (held !== g.held) {
    g.changedAt = g.time
    g.held = held
    if (!held && g.solid) {
      melt(g)
      event(g, 'flow')
    }
  }
  if (held && !g.solid) solidify(g)
  if (g.solid) rigid(g)
  else liquid(g)
  droplets(g)
  g.deepest = max(g.deepest, g.y)
  for (const s of g.sections)
    if (!s.scored && g.y > s.end + 36) {
      s.scored = true
      g.cleared++
      if (!s.damaged) {
        g.combo = min(8, g.combo + 1)
        bonus(g, 4 * g.combo + (g.vy > g.terminal * 0.92 ? 8 : 0))
      }
    }
  g.score = depth(g) + g.bonus
}
