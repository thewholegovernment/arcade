// World units and seconds. Heading is measured clockwise from +Y (up).
export const config = Object.freeze({
  dt: 1 / 120,
  speed: 146,
  radius: 5,
  initial: 0.39,
  acceleration: 4.95,
  maxOmega: 4.15,
  minRadius: 36,
  flickWindow: 0.078,
  flickStrength: 0.18,
  decay: 72,
  crossTime: 0.085,
  camera: { width: 392, height: 664, leadX: 0.35, leadY: 0.83, follow: 5.6, zoom: 2.5 },
  trail: { seconds: 6.25, width: 3.1, light: 1, spacing: 2 },
  world: { first: 670, spacing: 470, width: 540, metre: 8 },
})

export const TAU = Math.PI * 2
export const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n))
export const limit = Math.min(config.maxOmega, config.speed / config.minRadius)
const C = config

// A = alternate on a fresh press, B = opposite turn on release, C = right only
export function flight(mode = 'A') {
  return {
    mode,
    x: 0,
    y: 0,
    angle: 0,
    omega: 0,
    held: false,
    age: 0,
    sign: mode === 'B' ? -1 : 0,
    next: 1,
  }
}

export function hold(p, pressed) {
  if (pressed === p.held) return false
  p.held = pressed
  p.age = 0
  if (pressed) {
    p.sign = p.next
    if (p.mode === 'A') p.next = -p.sign
  } else if (p.mode === 'B') p.sign = -1
  return true
}

// A short tap advances the turn cue without forcing a large correction.
// The longer ramp reaches the same radius independent of display cadence.
function force(p) {
  if (!p.held && p.mode !== 'B') {
    const w = p.omega * Math.exp(-C.decay * C.dt)
    return Math.abs(w) < 0.001 ? 0 : w
  }
  const early = Math.min(C.flickWindow, p.age)
  const drive = C.initial + C.acceleration * (p.age - early + early * C.flickStrength)
  const target = p.sign * Math.min(limit, drive)
  if (p.mode === 'B' && p.age < C.crossTime)
    return p.omega + (target - p.omega) * Math.min(1, C.dt / (C.crossTime - p.age))
  return target
}

export function fly(p) {
  const w = force(p)
  const delta = (w + p.omega) * 0.5 * C.dt
  const mid = p.angle + delta * 0.5
  // Exact chord of this step's arc. No accumulated drift from normalizing
  // a Cartesian velocity or Euler-stepping a perpendicular acceleration.
  const distance = C.speed * C.dt * (delta === 0 ? 1 : Math.sin(delta * 0.5) / (delta * 0.5))
  p.x += Math.sin(mid) * distance
  p.y += Math.cos(mid) * distance
  p.angle = (p.angle + delta) % TAU
  p.omega = w
  p.age += C.dt
}
