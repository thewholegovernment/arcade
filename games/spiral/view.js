import { tune as C, TAU, clamp } from './physics.js'
import { ribbon, glow, particle, disk, circle } from './light.js'
import { core, field, base } from './instrument.js'
import { demo } from './demo.js'
import { hazards } from './hazards.js'

export function renderer(canvas, plate) {
  const c = canvas.getContext('2d')
  const fixed = plate.getContext('2d')
  let dpr, w, h, center, scale, trail, lapAt, lastSize, lastLap
  function resize() {
    w = Math.max(plate.clientWidth, 1)
    h = Math.max(plate.clientHeight, 1)
    dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(3200000 / (w * h)))
    plate.width = Math.round(w * dpr)
    plate.height = Math.round(h * dpr)
    lastSize = 0
    const tall = h > w * 1.35
    center = h * (tall ? 0.46 : 0.515)
    scale = Math.min(w / 393, h / (w > h * 1.3 ? 407 : 459))
    document.body.style.setProperty('--center', center + 'px')
    document.body.style.setProperty('--size', scale * 25 + 'px')
  }
  function reset(g) {
    lastLap = 0
    lapAt = -5
    trail = ribbon()
    trail.add(g.p, 0)
  }
  function sample(g) {
    if (g.ticks % C.trail.spacing === 0) trail.add(g.p, g.time)
    if (g.laps > lastLap) {
      lastLap = g.laps
      lapAt = g.time
    }
  }
  // Bake the large engraved frame at its actual display resolution. The
  // second canvas only repaints the moving parts inside the dial.
  function clear(s, cy) {
    const size = s * 409
    if (size !== lastSize) {
      lastSize = size
      fixed.resetTransform()
      fixed.clearRect(0, 0, plate.width, plate.height)
      fixed.setTransform(s * dpr, 0, 0, s * dpr, w * 0.5 * dpr, cy * dpr)
      base(fixed)
      canvas.style.top = cy + 'px'
      canvas.style.width = canvas.style.height = size + 'px'
      const pixels = Math.min(1152, Math.max(1, Math.round(size * Math.min(dpr, 1.5))))
      canvas.width = canvas.height = pixels
      c.setTransform(pixels / 409, 0, 0, pixels / 409, pixels * 0.5, pixels * 0.5)
    }
    c.clearRect(-205, -205, 410, 410)
  }
  function title(t) {
    const compact = h < 520
    clear(Math.min(w / 401, h / (compact ? 639 : 672)), h * (compact ? 0.462 : 0.463))
    field(c, t, 0)
    demo(c, t)
    core(c, t, 0, 10, true)
  }
  function play(g, age = 0) {
    const turns = g.p.arc / TAU
    clear(scale, center)
    field(c, g.time, turns)
    trail.draw(c, g.time, g.p, g.sandbox ? 1 : clamp(age / 0.36))
    core(c, g.time, turns, g.time - lapAt, g.sandbox)
    hazards(c, g, age)
    if (g.dead) {
      const p = g.p,
        q = clamp(age / 0.38)
      c.save()
      c.translate(Math.cos(p.a) * p.r, Math.sin(p.a) * p.r)
      c.globalCompositeOperation = 'lighter'
      glow(c, 0, 0, 42, 5, 1 - q)
      c.globalAlpha = 1 - q
      circle(c, 5 + 21 * Math.sqrt(q), '#ffb18e', 1.25)
      c.globalAlpha = 1
      disk(c, 0, 0, C.particle, '#fff7f0')
      c.restore()
    } else particle(c, g.p)
  }
  resize()
  return { reset, sample, resize, title, play }
}
