// World coordinates in points, positive y up. Times in seconds.
export const tune = Object.freeze({
  dt: 1 / 120,
  radius: 6.4,
  rest: 54,
  min: 37,
  max: 99,
  stiffness: 80,
  damping: 1.75,
  centrifugal: 0.88,
  recoil: 0.76,
  transfer: 0.94,
  launch: 196,
  maxSpeed: 510,
  maxRadial: 198,
  cruise: 4.06,
  maxOmega: 6.3,
  angularDrag: 1.8,
  inertia: 0.56,
  impulse: 1.65,
  pulseDecay: 1,
  breathing: 3.4,
  summitEase: 0.24,
  springTransfer: 0.62,
  maxArc: 2,
  metres: 8,
})
export const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x))
export const TAU = 2 * Math.PI
const P = tune

export function pair() {
  return {
    points: [
      { x: 0, y: 0 },
      { x: 0, y: -70 },
    ],
    anchor: 1,
    angle: Math.PI / 2,
    r: 70,
    vr: 0,
    omega: P.cruise,
    arc: Math.PI,
    pulse: 0,
    elapsed: 0,
  }
}

export function tension(m) {
  return clamp((m.r - P.rest) / (P.max - P.rest))
}

// Rotating the basis by pi keeps both positions unchanged. Transferring
// signed angular momentum launches the old pivot in the opposite tangent.
export function swap(m) {
  const stretch = tension(m)
  const timing = clamp(1 - Math.abs(m.arc - Math.PI) / 2)
  const quality = timing * (0.35 + 0.65 * stretch)
  const spring = Math.sqrt(P.stiffness) * Math.max(0, m.r - P.rest)
  const impulse = Math.hypot(
    m.omega * m.r * P.transfer,
    spring * P.springTransfer * clamp(m.arc / P.maxArc),
  )
  m.pulse = clamp(m.pulse * 0.76 + quality)
  m.omega = clamp(Math.max(P.launch, impulse) / m.r, P.cruise * 0.86, P.maxOmega)
  m.vr = clamp(
    Math.min(0, m.vr * 0.45) - spring * P.recoil * clamp(m.arc / P.maxArc),
    -P.maxRadial,
    0,
  )
  m.omega = Math.min(m.omega, Math.sqrt(P.maxSpeed ** 2 - m.vr ** 2) / m.r)
  m.anchor = 1 - m.anchor
  m.angle = (m.angle + Math.PI) % TAU
  m.arc = 0
  m.elapsed = 0
  return quality
}

export function swing(m) {
  const h = P.dt
  m.elapsed += h
  m.pulse *= 1 - P.pulseDecay * h
  // Let a parked orbit breathe gently instead of damping into a rigid hoop.
  const rest = P.rest + P.breathing * clamp(m.elapsed - 1) * Math.sin(m.elapsed * 3.7)
  const accel =
    P.centrifugal * m.omega * m.omega * m.r - P.stiffness * (m.r - rest) - P.damping * m.vr
  m.vr = clamp(m.vr + accel * h, -P.maxRadial, P.maxRadial)
  m.r += m.vr * h
  if (m.r < P.min || m.r > P.max) {
    m.r = clamp(m.r, P.min, P.max)
    m.vr *= -0.35
  }
  const target = P.cruise + P.impulse * m.pulse
  const torque = P.angularDrag * (target - m.omega) - (P.inertia * m.vr * m.omega) / m.r
  const cap = Math.sqrt(P.maxSpeed ** 2 - m.vr ** 2) / m.r
  m.omega = clamp(m.omega + h * torque, P.cruise * 0.8, Math.min(P.maxOmega, cap))
  // Slightly more hang time near the top. Redistribute the beat along
  // the orbit without snapping either the angle or the point of release.
  const crest = Math.max(0, Math.sin(m.angle)) ** 6
  const rate = m.omega * (1 + P.summitEase * (0.15 - crest))
  const delta = Math.min(rate, cap, P.maxOmega) * h
  m.arc += delta
  m.angle = (m.angle + delta) % TAU
  const a = m.points[m.anchor],
    b = m.points[1 - m.anchor]
  b.x = a.x + m.r * Math.cos(m.angle)
  b.y = a.y + m.r * Math.sin(m.angle)
}
