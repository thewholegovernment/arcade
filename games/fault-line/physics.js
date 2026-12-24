import { tuning as T } from './materials.js'
import { connect, prepare, solve, stress, disconnect } from './connections.js'
import { broadphase, contacts, resolve } from './collisions.js'
const h = T.dt

export function build(level) {
  const bodies = level.members.map((m) => ({
    ...m,
    a0: m.a,
    x0: m.x,
    y0: m.y,
    c: Math.cos(m.a),
    s: Math.sin(m.a),
    vx: 0,
    vy: 0,
    w: 0,
    util: 0,
    axial: 0,
    bend: 0,
    broken: false,
    breakSide: 0,
    removed: false,
    wet: false,
    ends: null,
  }))
  const groups = connect(level.nodes, bodies)
  const world = { level, bodies, groups, tick: 0, events: [], failures: 0, failure: true }
  for (const g of groups) g.dirty = true
  world.space = broadphase(world)
  return world
}

export function remove(world, ids) {
  for (const id of ids) {
    const b = world.bodies[id]
    b.removed = true
    for (const e of b.ends) disconnect(e)
  }
}

function fluid(b, w) {
  const y = w.level.water
  if (b.y - Math.abs(b.s) * b.length * 0.5 - b.width > y) {
    b.wet = false
    return
  }
  let wet = 0
  for (let i = -2; i <= 2; i++) {
    const d = (b.length * i) / 5,
      rx = b.c * d,
      ry = b.s * d
    const f = Math.min(1, Math.max(0, 0.5 + (y - b.y - ry) / b.width)) / 5
    if (!f) continue
    const vx = b.vx - b.w * ry,
      vy = b.vy + b.w * rx
    const drag = T.drag + 0.27 * Math.hypot(vx, vy)
    const fx = -b.mass * drag * vx * h * f
    const fy = (T.waterDensity * b.volume * T.gravity - b.mass * drag * vy) * h * f
    b.vx += fx * b.inv
    b.vy += fy * b.inv
    b.w += (rx * fy - ry * fx) * b.inertia
    if (!b.wet && !wet && vy < -2)
      w.events.push({
        type: 'water',
        x: b.x + rx,
        y,
        power: Math.min(3, (-vy * Math.sqrt(b.mass)) / 10),
        id: b.id,
        tick: w.tick,
      })
    wet += f
  }
  b.wet = wet > 0
}

export function step(w, gravity = T.gravity) {
  w.tick++
  const { bodies, groups } = w
  for (const b of bodies)
    if (!b.removed) {
      b.c = Math.cos(b.a)
      b.s = Math.sin(b.a)
      b.vy -= gravity * h
      fluid(b, w)
    }
  for (const n of groups) prepare(n)
  const hits = contacts(w)
  for (let i = 0; i < T.iterations; i++) {
    for (let j = 0; j < groups.length; j++) solve(groups[i % 2 ? groups.length - j - 1 : j])
    for (let j = 0; j < hits.length; j++) resolve(hits[j])
  }
  for (const b of bodies)
    if (!b.removed) {
      stress(b, w)
      const scale = Math.max(
        1,
        (Math.hypot(b.vx, b.vy) + Math.abs(b.w) * b.length * 0.5) / T.maxSpeed,
      )
      b.vx /= scale
      b.vy /= scale
      b.w /= scale
      b.x += h * b.vx
      b.y += h * b.vy
      b.a += h * b.w
    }
}
export function settle(w) {
  for (let i = 1; i <= T.settle / h; i++) step(w, T.gravity * Math.min(1, (i * h) / 1.25))
  w.tick = 0
  w.events.length = 0
  return w
}
