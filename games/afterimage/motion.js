// World units, radians and seconds. In canvas coordinates positive rotation is clockwise.
export const TAU = Math.PI * 2
export const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x))
export const tune = Object.freeze({
  hz: 120,
  width: 400,
  height: 608,
  corner: 86,
  wallKick: 0.21,
  speed: 136,
  radius: 52,
  acceleration: 57,
  player: 5.9,
  copy: 5.45,
  hit: 4.3,
  interval: 5,
  variation: 0.95,
  warning: 0.93,
  grace: 0.83,
  extraGrace: 0.33,
  preview: 0.27,
  previewRange: 82,
  near: 24,
  trail: 2.64,
  opacity: 0.78,
  playerTrail: 2.12,
  pickup: 14,
  firstPickup: 1.65,
  respawn: 1.05,
  impact: 0.34,
})
export const dt = 1 / tune.hz
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export function arena(shape) {
  const { width, height, corner } = tune
  if (shape === 'circle') return { width, height: width, corner: width / 2 }
  return { width, height, corner: shape === 'box' ? 22 : corner }
}
export function player(board, options) {
  const speed = options.speed ?? tune.speed
  return {
    x: board.width * 0.5,
    y: board.height * 0.55,
    a: -Math.PI / 2,
    w: 0,
    mode: options.mode || 'A',
    held: false,
    sign: -1,
    aim: null,
    speed,
    turn: speed / (options.radius ?? tune.radius),
    accel: options.accel ?? tune.acceleration,
  }
}
export function steer(p, held, aim = null) {
  if (p.mode === 'B') {
    if (held && !p.held) p.sign = -p.sign
  } else p.sign = held ? 1 : -1
  p.held = held
  p.aim = held ? aim : null
}

// Clearance from the nearest point on a rounded rectangle. Insetting the
// corner's radius by the core size gives the locus of possible contacts.
export function inside(b, x, y, pad) {
  const r = b.corner
  const dx = x - clamp(x, r, b.width - r),
    dy = y - clamp(y, r, b.height - r)
  return dx * dx + dy * dy <= (r - pad) ** 2
}
export function move(p, b) {
  let target = p.turn * p.sign
  if (p.mode === 'B' && !p.held) target = 0
  if (p.mode === 'C') {
    const aim = p.aim
    if (aim) {
      const error = wrap(Math.atan2(aim.y - p.y, aim.x - p.x) - p.a)
      target = clamp(error * 9, -p.turn, p.turn)
    } else target = p.held ? p.turn : 0
  }
  const w = p.w + clamp(target - p.w, -p.accel * dt, p.accel * dt)
  const da = 0.5 * (p.w + w) * dt
  p.w = w
  const mid = p.a + da * 0.5
  const dx = p.speed * dt * Math.cos(mid),
    dy = p.speed * dt * Math.sin(mid)
  const end = p.a + da
  const x = p.x + dx,
    y = p.y + dy
  if (inside(b, x, y, tune.player)) {
    p.x = x
    p.y = y
    p.a = end
    return null
  }
  // A convex wall gives one exit on this short chord. Save both sides
  // of the instantaneous reflection for playback and swept contacts.
  let lo = 0,
    hi = 1
  for (let i = 0; i < 20; i++) {
    const k = (lo + hi) * 0.5
    if (inside(b, p.x + dx * k, p.y + dy * k, tune.player)) lo = k
    else hi = k
  }
  const bx = p.x + dx * lo,
    by = p.y + dy * lo,
    r = b.corner
  const nx = bx - clamp(bx, r, b.width - r),
    ny = by - clamp(by, r, b.height - r)
  const normal = Math.atan2(ny, nx)
  const before = p.a + da * lo
  // A small minimum exit angle prevents a grazing turn from vibrating
  // along the same edge. No changes to forward speed.
  const tangent = clamp(
    wrap(before - normal),
    -Math.PI / 2 + tune.wallKick,
    Math.PI / 2 - tune.wallKick,
  )
  const after = normal + Math.PI - tangent
  const remaining = 1 - lo,
    angle = after + da * 0.5 * remaining
  p.x = bx + p.speed * dt * remaining * Math.cos(angle)
  p.y = by + p.speed * dt * remaining * Math.sin(angle)
  p.a = after + da * remaining
  return { k: lo, x: bx, y: by, before, after, normal }
}
