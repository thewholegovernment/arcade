import { steer, tune as C, clamp } from './motion.js'
import { step } from './run.js'

export function lab(params) {
  if (!params.has('lab')) return {}
  const number = (name, value, min, max) => clamp(Number(params.get(name) ?? value) || 0, min, max)
  const mode = params.get('mode')?.toUpperCase()
  const stress = Math.floor(number('stress', 0, 0, 100))
  return {
    mode: mode === 'B' || mode === 'C' ? mode : 'A',
    shape: params.get('shape'),
    speed: number('speed', C.speed, 70, 235),
    radius: number('radius', C.radius, 28, 115),
    accel: number('accel', C.acceleration, 14, 150),
    interval: number('interval', C.interval, 2, 10),
    variation: number('variation', C.variation, 0, 1),
    preview: params.get('preview') !== 'off',
    pickups: params.get('pickups') !== 'off',
    empty: params.has('empty'),
    invulnerable: stress > 0,
    stress,
  }
}
export function populate(g) {
  let rng = 415,
    change = 0
  const end = Math.round(g.options.interval * C.hz * g.options.stress) + C.hz
  while (g.tick < end) {
    if (g.tick === change) {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0
      change += 21 + (rng % 126)
      steer(g.p, !g.p.held)
    }
    step(g)
  }
  steer(g.p, false)
}
