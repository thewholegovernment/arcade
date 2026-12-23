// Distances are in shaft units, positive down. Times are in seconds.
export const C = Object.freeze({
  width: 360,
  wall: 12,
  step: 1 / 120,
  gravity: 620,
  speed: 352,
  maxSpeed: 450,
  horizontalLimit: 355,
  internalSpeed: 162,
  initial: 23,
  maximum: 30,
  minimum: 7,
  unit: 4.25,
  bounce: 0.64,
  slide: 0.17,
  glassSpeed: 214,
  impactSpeed: 395,
  cohesion: 55,
  gather: 190,
  viscosity: 4.6,
  spacing: 7.2,
  pressure: 0.43,
  grip: 6,
  recall: 74,
  grace: 3.2,
  drainPeriod: 0.199,
  skin: 0.02,
  passes: 3,
  meters: 14,
  lookAhead: 930,
  retain: 550,
  cameraResponse: 9,
  maxEffects: 96,
})
export const bound = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
export const radius = (units) => C.unit * Math.sqrt(units)

// Engines can differ in the last bit of trig functions. Stabilize the few
// transcendental inputs before the contact solver amplifies that difference.
export const stable = (value) => Math.round(value * 1e10) / 1e10
export const sin = (a) => stable(Math.sin(a))
export const cos = (a) => stable(Math.cos(a))
export const hypot = (x, y) => Math.sqrt(x * x + y * y)
