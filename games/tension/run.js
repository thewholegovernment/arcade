import { tune, pair, swing, swap, clamp } from './physics.js'
import { course } from './course.js'

export function start(seed = 1, sandbox = false) {
  const g = {
    m: pair(),
    time: 0,
    ticks: 0,
    height: 0,
    peak: 0,
    score: 0,
    bonus: 0,
    claimed: -2,
    chain: 0,
    dead: null,
    prize: null,
    objects: [],
    density: 0,
    world: sandbox ? null : course(seed),
  }
  exchange(g)
  if (g.world) g.objects = g.world(0, 0, 0, g.claimed)
  return g
}

export function exchange(g) {
  if (g.dead) return
  const m = g.m
  const y = m.points[1 - m.anchor].y
  const high = y > g.peak + 32
  const quality = swap(m)
  g.chain = quality > 0.32 && high ? g.chain + 1 : 0
  // Distance is banked only at a new highest pivot. No passive orbit points.
  g.peak = Math.max(g.peak, y)
  g.height = Math.floor(g.peak / tune.metres)
  g.score = g.height + g.bonus
}

function nearest(x, y, ax, ay, bx, by) {
  const dx = bx - ax,
    dy = by - ay
  const k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))
  return (x - ax - dx * k) ** 2 + (y - ay - dy * k) ** 2
}

// Only the pink blades test the segment between endpoints. Ordinary cores
// and the full length of each rotating arm test each particle separately.
export function contact(o, m) {
  const { type, x, y, r, dx, dy } = o
  for (const p of m.points) {
    const d =
      type === 'rotor'
        ? nearest(p.x, p.y, x - dx, y - dy, x + dx, y + dy)
        : (x - p.x) ** 2 + (y - p.y) ** 2
    if (d <= (r + tune.radius) ** 2) return p
  }
  if (type === 'cut') {
    const [a, b] = m.points
    if (nearest(x, y, a.x, a.y, b.x, b.y) <= (r + 1) ** 2) return o
  }
}

export function step(g) {
  if (g.dead) return
  swing(g.m)
  g.time = ++g.ticks * tune.dt
  if (!g.world) return
  const [a, b] = g.m.points,
    x = (a.x + b.x) / 2,
    y = (a.y + b.y) / 2
  g.objects = g.world(x, y, g.time, g.claimed)
  g.density = 0
  for (const o of g.objects) {
    if (o.hidden || Math.abs(x - o.x) > 230 || Math.abs(y - o.y) > 300) continue
    if (o.type !== 'node') g.density++
    if (Math.abs(x - o.x) > 146 || Math.abs(y - o.y) > 146) continue
    const hit = contact(o, g.m)
    if (!hit) continue
    if (o.type === 'node') {
      // One bonus per altitude band, regardless of horizontal travel.
      if (o.row <= g.claimed) continue
      g.bonus += o.value
      g.score += o.value
      g.claimed = o.row
      g.prize = { x: o.x, y: o.y, value: o.value, t: g.time }
      o.hidden = true
    } else {
      g.dead = { type: o.type, x: hit.x, y: hit.y }
      break
    }
  }
}
