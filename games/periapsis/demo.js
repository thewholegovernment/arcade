import { brush, particle, light } from './ribbon.js'
import { TAU } from './flight.js'

// A slow phase drift keeps the two frequencies drawing new intersections.
function point(t) {
  const a = t * 0.932
  const phase = 0.54 + 0.32 * Math.sin(t * 0.42)
  const x = 142 * Math.sin(2 * a)
  const y = 83 * Math.sin(3 * a + phase)
  return { x: 0.98 * x - 0.195 * y, y: 0.195 * x + 0.98 * y }
}
const period = TAU / 0.932

export function opening() {
  const path = brush(period * 1.15, 1100)
  let last = -period * 1.15,
    position
  return (c, t) => {
    while (last <= t) {
      const p = point(last),
        a = point(last - 0.004),
        b = point(last + 0.004)
      const vx = p.x - a.x,
        vy = p.y - a.y
      const angle = Math.atan2(vx, vy)
      const bend = Math.tanh((vy * (b.x - p.x) - vx * (b.y - p.y)) * 240)
      path.add(p.x, p.y, angle, bend, last)
      position = { ...p, angle, bend }
      last += 1 / 132
    }
    c.save()
    c.globalCompositeOperation = 'lighter'
    light(c, -95, 3, 204, 0, 0.16)
    light(c, 94, 2, 194, 1, 0.15)
    c.restore()
    path.draw(c, t, true)
    const { x, y, angle, bend } = position
    particle(c, x, y, angle, bend, 1, false)
  }
}
