// Angles increase clockwise, in radians. The camera never rotates.
export const TAU = 2 * Math.PI
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const tune = Object.freeze({
  dt: 1 / 120,
  inner: 48,
  outer: 167,
  start: 116,
  startAngle: -Math.PI / 2,
  inSpeed: 150,
  outSpeed: 150,
  damping: 12,
  inAccel: 1800,
  outAccel: 1800,
  brake: 15,
  omegaIn: TAU / 1.76,
  omegaOut: TAU / 4.96,
  softening: 30,
  particle: 5.15,
  hit: 3.8,
  wall: 5.2,
  opening: 48,
  warmup: 1.4,
  preview: 0.52,
  lookahead: 4.33,
  firstGap: 2.92,
  lastGap: 1.56,
  ramp: 44,
  perLap: 10,
  prize: 2,
  tolerance: 13,
  trail: { duration: 12.6, bright: 1.22, weight: 1.0, spacing: 2 },
})
const C = tune
export const inward = (r) => (C.outer - r) / (C.outer - C.inner)

// A softened reciprocal gives a little more time for the final correction
// on an inside line. Other profiles are only selected via the lab URL.
export function omega(r, curve = 'soft') {
  let k = inward(r)
  if (curve === 'uniform') return TAU / 3
  if (curve === 'inverse') k *= C.inner / r
  else if (curve === 'square') k *= ((C.inner / r) ** 2 * (C.outer + r)) / (C.outer + C.inner)
  else if (curve !== 'linear') k *= (C.inner + C.softening) / (r + C.softening)
  return C.omegaOut + k * (C.omegaIn - C.omegaOut)
}

export function orbit(curve = 'soft', drive = 'damped') {
  return { r: C.start, v: 0, a: C.startAngle, arc: 0, w: omega(C.start, curve), curve, drive }
}

// Keep total angle separate from the wrapped angle used for drawing.
// Integrate at the mean rate of both ends of each radial step.
export function move(p, held) {
  const h = C.dt
  const room = held ? p.r - C.inner : C.outer - p.r
  const speed = held ? C.inSpeed : C.outSpeed
  const force = held ? -C.inAccel : C.outAccel
  let v
  if (p.drive === 'direct') v = held ? -speed : speed
  else if (p.drive === 'ramp') v = clamp(p.v + force * h, -C.inSpeed, C.outSpeed)
  else v = p.v + (force / C.damping - p.v) * (1 - Math.exp(-C.damping * h))
  // Ease only on approach. Leaving a boundary gets the full acceleration.
  const stop = speed * Math.sqrt(clamp(room / C.brake))
  if (held) v = Math.max(-stop, v)
  else v = Math.min(stop, v)
  p.v = clamp(v, -C.inSpeed, C.outSpeed)
  p.r = clamp(p.r + p.v * h, C.inner, C.outer)
  if (p.r === C.inner || p.r === C.outer) p.v = 0
  const w = omega(p.r, p.curve)
  p.arc += (p.w + w) * 0.5 * h
  p.a = (C.startAngle + p.arc) % TAU
  p.w = w
}
