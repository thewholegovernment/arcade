import { tuning as T } from './materials.js'
const dt = T.dt
// The narrow phase treats a timber as a capsule. A pair of end contacts
// lets long members rest flat. Sweep on X first, including the distance
// the fastest point on each member could travel in one timestep.
function bounds(b) {
  const r = (b.r = b.width * 0.5),
    extent = (b.half = Math.max(0, b.length * 0.5 - r))
  const extra = r + T.skin + dt * (Math.hypot(b.vx, b.vy) + Math.abs(b.w) * extent)
  const dx = extent * b.c,
    dy = extent * b.s
  b.x1 = b.x - dx
  b.y1 = b.y - dy
  b.x2 = b.x + dx
  b.y2 = b.y + dy
  b.lo = b.x - Math.abs(dx) - extra
  b.hi = b.x + Math.abs(dx) + extra
  b.low = b.y - Math.abs(dy) - extra
  b.high = b.y + Math.abs(dy) + extra
}
export function broadphase(w) {
  const items = w.bodies.slice()
  const wall = (x1, y1, x2, y2) => {
    const length = Math.hypot(x2 - x1, y2 - y1)
    const b = {
      id: items.length,
      x: (x1 + x2) / 2,
      y: (y1 + y2) / 2,
      length,
      width: 0,
      c: (x2 - x1) / length,
      s: (y2 - y1) / length,
      inv: 0,
      inertia: 0,
      vx: 0,
      vy: 0,
      w: 0,
      fixed: true,
    }
    bounds(b)
    items.push(b)
  }
  const { terrain, foundations } = w.level
  for (let i = 1; i < terrain.length; i++) wall(...terrain[i - 1], ...terrain[i])
  for (const { x, y, width, height } of foundations) {
    const l = x - width / 2,
      r = x + width / 2,
      t = y + height / 2,
      b = y - height / 2
    wall(l, b, l, t)
    wall(l, t, r, t)
    wall(r, t, r, b)
  }
  const size = items.length
  const space = {
    items,
    size,
    ignore: new Uint8Array(size * size),
    hits: [],
    pool: [],
    overlaps: [],
  }
  // End overlaps at plates, crossed X braces on two faces, and embedded
  // anchors start interleaved. Enable the pair once it separates.
  for (const b of w.bodies) bounds(b)
  for (const a of w.bodies)
    for (const b of items)
      if (a.id < b.id) {
        const shared =
          !b.fixed && (a.from === b.from || a.from === b.to || a.to === b.from || a.to === b.to)
        if (shared || distance2(a, b) < (a.r + b.r + 0.03) ** 2) {
          space.overlaps.push({ a, b })
          space.ignore[a.id * size + b.id] = space.ignore[b.id * size + a.id] = 1
        }
      }
  return space
}
function endDist(x, y, b) {
  const u = Math.max(-b.half, Math.min(b.half, (x - b.x) * b.c + (y - b.y) * b.s))
  return (x - b.x - b.c * u) ** 2 + (y - b.y - b.s * u) ** 2
}
function distance2(a, b) {
  const den = a.s * b.c - b.s * a.c
  if (Math.abs(den) > 1e-8) {
    const dx = b.x - a.x,
      dy = b.y - a.y
    if (
      Math.abs((b.c * dy - b.s * dx) / den) <= a.half &&
      Math.abs((a.c * dy - a.s * dx) / den) <= b.half
    )
      return 0
  }
  return Math.min(
    endDist(a.x1, a.y1, b),
    endDist(a.x2, a.y2, b),
    endDist(b.x1, b.y1, a),
    endDist(b.x2, b.y2, a),
  )
}

function endpoint(w, x, y, a, b) {
  const dx = x - b.x,
    dy = y - b.y
  const u = Math.max(-b.half, Math.min(b.half, dx * b.c + dy * b.s))
  const nx = dx - u * b.c,
    ny = dy - u * b.s
  const d = Math.sqrt(nx * nx + ny * ny)
  const gap = d - a.r - b.r
  if (d < 1e-9 || gap > 2 * T.maxSpeed * dt) return
  const X = nx / d,
    Y = ny / d
  x -= X * a.r
  y -= Y * a.r
  const ax = x - a.x,
    ay = y - a.y,
    bx = x - b.x,
    by = y - b.y
  const na = ax * Y - ay * X,
    nb = bx * Y - by * X,
    ta = ax * X + ay * Y,
    tb = bx * X + by * Y
  const v = X * (a.vx - b.vx) + Y * (a.vy - b.vy) + na * a.w - nb * b.w
  if (gap > T.skin && gap + v * dt > T.skin) return
  const inv = a.inv + b.inv,
    normal = 1 / (inv + a.inertia * na * na + b.inertia * nb * nb)
  const { hits, pool } = w.space
  const h = pool[hits.length] ?? (pool[hits.length] = {})
  h.a = a
  h.b = b
  h.x = X
  h.y = Y
  h.na = na
  h.nb = nb
  h.ta = ta
  h.tb = tb
  h.normal = normal
  h.tangent = 1 / (inv + a.inertia * ta * ta + b.inertia * tb * tb)
  h.bias = gap > 0 ? gap / dt : Math.max(-2, Math.min(0, ((gap + 0.006) * 0.22) / dt))
  h.f = 0
  h.g = 0
  hits.push(h)
  if (v < -T.impactSpeed && gap < 0.025) {
    const beam = a.fixed ? b : a
    const power = -v * Math.sqrt(normal) * 0.115
    if (power > 0.25 && (!beam.lastHit || w.tick - beam.lastHit > 12)) {
      w.events.push({
        type: a.fixed || b.fixed ? 'ground' : 'hit',
        material: beam.material,
        id: beam.id,
        x,
        y,
        power: Math.min(3, power),
        tick: w.tick,
      })
      beam.lastHit = w.tick
    }
  }
}
export function contacts(w) {
  const { items, hits, ignore, size, overlaps } = w.space
  hits.length = 0
  for (const b of w.bodies) if (!b.removed) bounds(b)
  for (let i = overlaps.length - 1; i >= 0; i--) {
    const { a, b } = overlaps[i]
    if (!a.removed && !b.removed && distance2(a, b) < (a.r + b.r + 0.06) ** 2) continue
    ignore[a.id * size + b.id] = ignore[b.id * size + a.id] = 0
    overlaps[i] = overlaps[overlaps.length - 1]
    overlaps.pop()
  }
  items.sort((a, b) => a.lo - b.lo || a.id - b.id)
  for (let i = 0; i < items.length; i++) {
    const a = items[i]
    if (a.removed) continue
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j]
      if (b.lo > a.hi) break
      if (b.removed || (a.fixed && b.fixed) || a.low > b.high || b.low > a.high) continue
      if (ignore[a.id * size + b.id]) continue
      endpoint(w, a.x1, a.y1, a, b)
      endpoint(w, a.x2, a.y2, a, b)
      endpoint(w, b.x1, b.y1, b, a)
      endpoint(w, b.x2, b.y2, b, a)
    }
  }
  return hits
}
export function resolve(h) {
  const { a, b, x, y, na, nb, ta, tb } = h
  const dvx = a.vx - b.vx,
    dvy = a.vy - b.vy
  const n = Math.max(0, h.f - h.normal * (dvx * x + dvy * y + na * a.w - nb * b.w + h.bias))
  const limit = n * T.friction
  const t = Math.max(
    -limit,
    Math.min(limit, h.g - h.tangent * (dvy * x - dvx * y + ta * a.w - tb * b.w)),
  )
  const dn = n - h.f,
    dtan = t - h.g
  h.f = n
  h.g = t
  const fx = dn * x - dtan * y,
    fy = dn * y + dtan * x
  a.vx += fx * a.inv
  a.vy += fy * a.inv
  a.w += (na * dn + ta * dtan) * a.inertia
  b.vx -= fx * b.inv
  b.vy -= fy * b.inv
  b.w -= (nb * dn + tb * dtan) * b.inertia
}
