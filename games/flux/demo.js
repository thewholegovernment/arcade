// Suspended sample in the title chamber. Damped springs keep the metal in
// view as lobes peel away and are gathered back into the sphere.
import { C, radius } from './tuning.js'
import { glow, ring } from './machine.js'
const { sin, cos } = Math
const R = radius(C.initial)

function target(i, t) {
  if (i >= 19) {
    const q = i - 18
    return {
      x: 5 + q * 2.1 + sin(t * 1.72 + q * 0.56) * 8,
      y: -9 - q * (6.6 + 1.8 * sin(1.68 * t)),
    }
  }
  const a = i * 2.39996 + t * 0.32,
    r = C.unit * Math.sqrt(i + 0.33)
  const y = sin(a) * r
  return {
    x: r * cos(a) * (0.89 + 0.14 * sin(t * 2 + a * 3)) - y * 0.19 - 2,
    y: y * (1 + 0.14 * cos(t * 1.74 + a)) + 5.5 + cos(a * 2 + t * 1.54) * 3,
  }
}

export function sample() {
  const ps = Array.from({ length: C.initial }, (_, i) => ({ ...target(i, 0), vx: 0, vy: 0 }))
  let held = false,
    pulse = 10,
    time = 0,
    k = 0
  return function (c, metal, dt, down, height) {
    if (held !== down) {
      pulse = 0
      held = down
    }
    time += dt
    pulse += dt
    k = down ? Math.min(1, k + dt * 6.6) : Math.max(0, k - dt * 5)
    for (let rest = dt; rest > 0; rest -= C.step) {
      const step = Math.min(rest, C.step)
      ps.forEach((p, i) => {
        const goal = target(i, time)
        const r = C.unit * Math.sqrt(i),
          angle = i * 2.39996
        const x = down ? r * cos(angle) : goal.x,
          y = down ? r * sin(angle) : goal.y
        const spring = down ? 790 : 190,
          damping = down ? 43 : 13
        p.vx += ((x - p.x) * spring - p.vx * damping) * step
        p.vy += ((y - p.y) * spring - p.vy * damping) * step
        p.x += p.vx * step
        p.y += p.vy * step
      })
    }
    c.save()
    c.translate(180, height * 0.45 + sin(time * 1.67) * 5)
    glow(c, 0, 0, 118, down ? '#eadfff62' : '#ccc1ff41')
    if (pulse < 0.49) {
      c.save()
      c.globalAlpha = (1 - pulse / 0.49) ** 2
      ring(c, 0, 0, 71 + (58 * pulse) / 0.49, '#dfdfff', 1)
      ring(c, 0, 0, 64 + (51 * pulse) / 0.49, '#d4c5ff', 0.7)
      c.restore()
    }
    const zoom = Math.min(3.38, height * 0.00448)
    c.scale(zoom, zoom)
    for (let j = 0; j < 8; j++) {
      const a = j * 2.4 + time * (j % 2 ? 0.39 : -0.19)
      const dist = (34 + 5 * sin(j + time * 1.52)) * (1 - k)
      const x = cos(a) * dist,
        y = sin(a) * dist * 1.07
      metal.bead(c, x, y, 1.8 + 1.1 * cos(j * 4.3))
    }
    if (k === 1) {
      c.rotate(0.12 * sin(time * 1.71))
      metal.bead(c, 0, 0, R * (1 + 0.035 * sin(pulse * 31) * Math.exp(-pulse * 5)))
      ring(c, 0, 0, R, '#f5f2ff', 0.31)
    } else metal.paint(c, ps, C.unit, time, 4.3, Math.exp(-pulse * 5))
    c.restore()
  }
}
