import { tuning as T } from './materials.js'
const h = T.dt
const bias = 1 / (T.jointDamping + h),
  spinBias = 1 / (T.angularDamping + h)

// A massless bolt connects the ends at each node. The local anchor can
// be offset (e.g. the fastener below the rail). Removing a member also
// removes its contribution to the effective mass and stiffness at the pin.
function port(b, n, side) {
  const dx = n.x - b.x,
    dy = n.y - b.y,
    c = Math.cos(b.a),
    s = Math.sin(b.a)
  const spin = b.rotation > 0 ? spinBias / (h * b.rotation) : 0
  return {
    b,
    n,
    side,
    x: dx * c + dy * s,
    y: -dx * s + dy * c,
    soft: bias / (h * b.stiffness),
    spin,
    weight: spin ? 1 / (b.inertia + spin) : 0,
    rx: 0,
    ry: 0,
    xx: 0,
    xy: 0,
    yy: 0,
    px: 0,
    py: 0,
    twist: 0,
    vx: 0,
    vy: 0,
    t: 0,
    fx: 0,
    fy: 0,
    m: 0,
    damage: 0,
    util: 0,
    alive: true,
  }
}
export function connect(nodes, bodies) {
  const groups = nodes.map((n) => ({ ...n, ends: [], xx: 0, xy: 0, yy: 0, w: 0, active: true }))
  for (const b of bodies) {
    b.ends = []
    for (const side of [-1, 1]) {
      const n = groups[side < 0 ? b.from : b.to]
      const e = port(b, n, side)
      n.ends.push(e)
      b.ends.push(e)
    }
  }
  return groups
}
function impulse(e, x, y, m) {
  const b = e.b
  b.vx += b.inv * x
  b.vy += b.inv * y
  b.w += b.inertia * (e.rx * y - e.ry * x + m)
}
function refresh(n) {
  n.ends = n.ends.filter((e) => e.alive && !e.b.removed)
  n.active = n.ends.length >= (n.fixed ? 1 : 2)
  for (const e of n.ends) e.fx = e.fy = e.m = 0
  n.dirty = false
}
export function prepare(n) {
  if (n.dirty) refresh(n)
  if (!n.active) return
  let xx = 0,
    xy = 0,
    yy = 0,
    w = 0
  let ref = 0
  if (!n.fixed)
    for (const e of n.ends)
      if (e.weight) {
        ref = e.b.a - e.b.a0
        break
      }
  for (const e of n.ends) {
    const b = e.b
    const x = (e.rx = e.x * b.c - e.y * b.s),
      y = (e.ry = e.x * b.s + e.y * b.c)
    const d = b.inv + e.soft,
      a = d + b.inertia * y * y,
      f = d + b.inertia * x * x,
      k = b.inertia * x * y
    const inv = 1 / (a * f - k * k)
    xx += e.xx = f * inv
    yy += e.yy = a * inv
    xy += e.xy = k * inv
    w += e.weight
    e.px = bias * (b.x + x - n.x)
    e.py = bias * (b.y + y - n.y)
    const diff = b.a - b.a0 - ref
    e.twist = spinBias * (diff - Math.round(diff / (2 * Math.PI)) * 2 * Math.PI)
    impulse(e, e.fx, e.fy, e.m)
  }
  const inv = n.fixed ? 0 : 1 / (xx * yy - xy * xy)
  n.xx = yy * inv
  n.xy = -xy * inv
  n.yy = xx * inv
  n.w = n.fixed || !w ? 0 : 1 / w
}

// Implicit spring/damper impulses. Solve the shared bolt velocity from
// sum(impulses) = 0, then give each end its own reaction. Anchors alone
// have zero mobility. A second scalar solve transfers bending moments.
export function solve(n) {
  if (!n.active) return
  let x = 0,
    y = 0,
    m = 0
  for (const e of n.ends) {
    const b = e.b
    const vx = (e.vx = b.vx - b.w * e.ry + e.px + e.soft * e.fx)
    const vy = (e.vy = b.vy + b.w * e.rx + e.py + e.soft * e.fy)
    x += e.xx * vx + e.xy * vy
    y += e.xy * vx + e.yy * vy
  }
  const vx = n.xx * x + n.xy * y,
    vy = n.xy * x + n.yy * y
  for (const e of n.ends) {
    const dx = vx - e.vx,
      dy = vy - e.vy
    const fx = e.xx * dx + e.xy * dy,
      fy = e.xy * dx + e.yy * dy
    e.fx += fx
    e.fy += fy
    impulse(e, fx, fy, 0)
    if (e.weight) m += e.weight * (e.t = e.b.w + e.twist + e.spin * e.m)
  }
  m *= n.w
  for (const e of n.ends)
    if (e.weight) {
      const dm = (m - e.t) * e.weight
      e.m += dm
      e.b.w += e.b.inertia * dm
    }
}

export function disconnect(e) {
  e.alive = false
  e.n.dirty = true
  e.fx = e.fy = e.m = 0
}
export function stress(b, world) {
  b.util = 0
  b.axial = 0
  b.bend = 0
  b.shearUtil = b.connection = b.memberUtil = b.memberAxial = 0
  b.governing = 'Unloaded'
  for (const e of b.ends) {
    e.connection = 0
    if (!e.alive || !e.n.active) continue
    const axial = ((e.fx * b.c + e.fy * b.s) * e.side) / h
    const shear = Math.abs(e.fy * b.c - e.fx * b.s) / h
    const bending = Math.abs(e.m) / (h * b.flex)
    const load = axial / (axial < 0 ? b.compression : b.tension)
    const bolt = Math.hypot(axial, shear) / b.bolt
    // Combined normal stress, transverse shear, or bolt pull-out.
    const util = (e.util = Math.max(Math.abs(load) + bending, shear / b.shear, bolt))
    // Diagnostics only. Keep member colour independent of a limiting joint.
    e.connection = bolt
    b.connection = Math.max(b.connection, bolt)
    b.shearUtil = Math.max(b.shearUtil, shear / b.shear)
    const normal = Math.abs(load) + bending
    const member = Math.max(normal, shear / b.shear)
    if (member > b.memberUtil) {
      b.memberUtil = member
      b.memberAxial = load
    }
    if (util > b.util) {
      b.governing =
        bolt >= util
          ? 'Connection'
          : shear / b.shear >= util
            ? 'Shear'
            : bending > Math.abs(load)
              ? 'Bending'
              : load < 0
                ? 'Compression'
                : 'Tension'
      b.util = util
      b.axial = load
      b.bend = bending
    }
    if (util > 1) {
      // Fatigue only accumulates past the elastic limit. A short peak
      // must be substantially larger than the sustainable capacity.
      e.damage += (h * (util - 1) ** 1.65) / T.fatigue
      if (e.damage >= 1 && world.failure) {
        disconnect(e)
        b.broken = true
        b.breakSide = b.breakSide ? 0 : e.side
        world.events.push({
          type: bolt >= util ? 'snap' : 'break',
          x: b.x + e.rx,
          y: b.y + e.ry,
          id: b.id,
          material: b.material,
          power: Math.min(3, util),
          tick: world.tick,
        })
        world.failures++
      }
    }
  }
}
