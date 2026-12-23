import { tune as C, TAU, orbit, move, clamp } from './physics.js'
import { sequence, populate } from './patterns.js'

export function start(seed = 1, { sandbox = false, curve, drive } = {}) {
  const next = sequence(seed)
  return {
    p: orbit(curve, drive),
    sandbox,
    next,
    pending: next(),
    items: [],
    time: 0,
    ticks: 0,
    score: 0,
    laps: 0,
    hits: 0,
    chain: 0,
    cleared: 0,
    prize: null,
    dead: null,
  }
}

// Store centre lines in the rotating frame of each encounter. Collision
// and drawing share these same round-ended capsules, even in a spiral.
function rail(o, r0, r1, base = 0, sweep = o.sweep, width = C.wall) {
  const pts = []
  const steps = Math.max(1, Math.ceil(sweep * 25))
  for (let i = 0; i <= steps; i++) {
    const k = i / steps,
      a = base + k * sweep
    const r = r0 + (r1 - r0) * k
    pts.push({ x: r * Math.cos(a), y: r * Math.sin(a) })
  }
  o.walls.push({ pts, width })
}
function build(o) {
  const lo = C.inner - 6,
    hi = C.outer + 6
  switch (o.kind) {
    case 'iris':
      // Each curved jaw slides on a spoke at the opposite end of the gap.
      for (const side of [-1, 1]) {
        rail(o, 1, 1)
        const arm = o.walls.at(-1)
        arm.side = side
        arm.axes = arm.pts.map((p) => ({ ...p }))
        if (side < 0) {
          arm.pts.unshift({ x: lo, y: 0 })
        } else arm.pts.push({ x: hi * Math.cos(o.sweep), y: hi * Math.sin(o.sweep) })
      }
      break
    case 'gate':
      if (o.side !== 'outer') rail(o, lo, o.goal - o.gap / 2)
      if (o.side !== 'inner') rail(o, o.goal + o.gap / 2, hi)
      break
    case 'bridge':
      rail(o, 89, 126)
      break
    case 'arc':
    case 'tide':
      rail(o, 107, 107)
      break
    case 'channel':
      for (const side of [-1, 1]) rail(o, o.goal + (side * o.gap) / 2, o.end + (side * o.gap) / 2)
      break
    case 'orb': {
      const r = o.goal < 107 ? 134 : 81
      rail(o, r, r, 0, 0, 17)
      break
    }
  }
}
function sync(o, g) {
  if (!o.walls.length) build(o)
  const age = g.time - o.born
  o.at += o.spin * C.dt
  o.d = g.p.arc - o.at
  o.live = age >= C.preview
  if (o.kind === 'iris') {
    const open = (1 + Math.cos(age * 2.6 + o.phase)) * 6
    const r = o.goal + Math.sin(age * 1.82 + o.phase) * 8
    o.aim = r
    for (const { side, axes, pts } of o.walls) {
      const radius = clamp(r + side * (o.gap * 0.5 + open), C.inner + 1, C.outer - 1)
      for (let i = 0; i < axes.length; i++) {
        const p = pts[side < 0 ? i + 1 : i]
        p.x = radius * axes[i].x
        p.y = radius * axes[i].y
      }
    }
  } else if (o.kind === 'tide') {
    const r = 107 + Math.sin(age * 1.36 + o.phase) * 18
    o.scale = r / 107
  }
}
export function distance2(x, y, a, b) {
  const u = b.x - a.x,
    v = b.y - a.y
  const t = clamp(((x - a.x) * u + (y - a.y) * v) / (u * u + v * v || 1))
  return (x - a.x - u * t) ** 2 + (y - a.y - v * t) ** 2
}

export function contact(o, angle, r) {
  const x = r * Math.cos(angle),
    y = r * Math.sin(angle)
  const scale = o.scale || 1
  for (const { pts, width } of o.walls) {
    const rr = ((C.hit + width) / scale) ** 2
    for (let i = 1; i < pts.length; i++)
      if (distance2(x / scale, y / scale, pts[i - 1], pts[i]) <= rr) return true
  }
  return false
}
function visit(g, o) {
  if (o.d < -0.54 || !o.live) return
  // Across the entire radius, the fastest relative step is under 3 units,
  // less than one sixth the thinnest combined diameter.
  if (contact(o, o.d, g.p.r)) {
    g.dead = o
    return
  }
  const angle = o.sweep * 0.5,
    r = o.aim ?? (o.goal + o.end) * 0.5
  if (
    !o.paid &&
    Math.abs(o.d - angle) < 0.36 &&
    (g.p.r - r) ** 2 + 2 * g.p.r * r * (1 - Math.cos(o.d - angle)) <= C.tolerance ** 2
  ) {
    g.hits++
    g.chain++
    o.paid = true
    g.prize = { r, a: C.startAngle + o.at + angle, time: g.time }
  }
  if (!o.clear && o.d > o.sweep + 0.28) {
    g.cleared++
    o.clear = true
    if (!o.paid) g.chain = 0
  }
}

export function step(g, held) {
  if (g.dead) return
  move(g.p, held)
  g.time = ++g.ticks * C.dt
  g.laps = Math.floor(g.p.arc / TAU)
  if (g.sandbox) return
  populate(g)
  for (const o of g.items) {
    sync(o, g)
    visit(g, o)
    if (g.dead) break
  }
  if (g.items.length && g.items[0].d > g.items[0].sweep + 0.67) g.items.shift()
  g.score = Math.floor((g.p.arc / TAU) * C.perLap) + g.hits * C.prize
}
