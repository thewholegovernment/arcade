import { config as C, flight, fly, clamp } from './flight.js'
import { course } from './course.js'

const { first, spacing, metre } = C.world
export function start(seed = 1, mode = 'A', sandbox = false) {
  const chunks = sandbox ? () => [] : course(seed)
  const g = {
    p: flight(mode),
    ticks: 0,
    time: 0,
    peak: 0,
    distance: 0,
    bonus: 0,
    score: 0,
    dead: null,
    prize: null,
    chain: 0,
    seen: new Map(),
    floor: -1,
    chunks,
    bands: chunks(0, 0),
  }
  updateObjects(g)
  return g
}

function updateObjects(g) {
  for (const band of g.bands) {
    for (const o of band.objects) {
      if (o.type === 'mote') {
        o.spent = o.row < g.floor || !!(g.seen.get(o.row) & (1 << o.slot))
      } else if (o.type === 'arc') o.angle = o.phase + o.rate * g.time
      else if (o.travel) o.x = o.origin + o.travel * Math.sin(o.phase + o.rate * g.time)
    }
  }
}

function lineDistance(x, y, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const u = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))
  return (x - a.x - u * dx) ** 2 + (y - a.y - u * dy) ** 2
}

// Exact annular sector with rounded tips, matching the Canvas stroke.
// The nearest point is either on the arc or one of its two end caps.
export function touches(o, x, y, t) {
  const r = o.r + C.radius
  if (o.type === 'rail') {
    for (let j = 1; j < o.pts.length; j++)
      if (lineDistance(x, y, o.pts[j - 1], o.pts[j]) <= r * r) return true
    return false
  }
  const dx = x - (o.travel ? o.origin + o.travel * Math.sin(o.phase + o.rate * t) : o.x)
  const dy = y - o.y
  if (o.type !== 'arc') return dx * dx + dy * dy <= r * r
  const d = Math.hypot(dx, dy)
  if (Math.abs(d - o.radius) > r) return false
  const angle = o.phase + o.rate * t
  const side = Math.abs(
    Math.atan2(
      dy * Math.cos(angle) - dx * Math.sin(angle),
      dx * Math.cos(angle) + dy * Math.sin(angle),
    ),
  )
  if (side <= o.half) return true
  return d * d + o.radius ** 2 - 2 * d * o.radius * Math.cos(side - o.half) <= r * r
}

function collect(g, o) {
  g.seen.set(o.row, (g.seen.get(o.row) || 0) | (1 << o.slot))
  g.chain = g.prize && g.time - g.prize.time < 1.22 ? g.chain + 1 : 1
  g.bonus += 2
  g.prize = { time: g.time, x: o.x, y: o.y }
  o.spent = true
}

export function step(g) {
  if (g.dead) return
  const p = g.p
  const x = p.x,
    y = p.y
  fly(p)
  g.time = ++g.ticks * C.dt
  g.bands = g.chunks(p.x, p.y)
  g.peak = Math.max(g.peak, p.y)
  g.distance = Math.floor(g.peak / metre)
  const floor = Math.floor((g.peak - first) / spacing) - 2
  if (g.floor < floor) {
    g.floor = floor
    for (const key of g.seen.keys()) if (key < floor) g.seen.delete(key)
  }
  updateObjects(g)
  // Subdivide by relative travel, including the moving surface. At normal
  // speed even the thinnest rail takes several ticks to cross.
  for (const b of g.bands) {
    if (Math.abs(b.cx - p.x) > 230 + C.speed * C.dt || Math.abs(b.cy - p.y) > 180 + C.speed * C.dt)
      continue
    for (const o of b.objects) {
      if (o.spent) continue
      const speed = (o.travel || o.radius || 0) * Math.abs(o.rate || 0)
      const n = Math.ceil(((C.speed + speed) * C.dt) / (C.radius * 0.5))
      for (let j = 1; j <= n; j++) {
        const u = j / n
        if (!touches(o, x + (p.x - x) * u, y + (p.y - y) * u, g.time - (1 - u) * C.dt)) continue
        if (o.type === 'mote') collect(g, o)
        else g.dead = o.type
        break
      }
      if (g.dead) break
    }
    if (g.dead) break
  }
  g.score = g.distance + g.bonus
}
