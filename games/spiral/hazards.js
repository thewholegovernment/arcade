import { tune as C, TAU, clamp } from './physics.js'
import { glow, disk, circle } from './light.js'
function wall(c, o, w) {
  const s = o.scale || 1
  const { pts, width } = w
  if (o.kind === 'orb') {
    const { x, y } = pts[0]
    c.save()
    c.translate(x, y)
    glow(c, 0, 0, width * 2, 5, 0.56)
    disk(c, 0, 0, width, '#210e19')
    circle(c, width - 0.9, '#ff7862', 1.8)
    circle(c, width - 4, '#9f3039', 1)
    circle(c, width - 7, '#ff9c7660', 1.3, 0, Math.PI)
    disk(c, 0, 0, 2.4, '#ffad8a')
    c.restore()
    return
  }
  c.beginPath()
  for (const p of pts) c.lineTo(p.x * s, p.y * s)
  for (const [offset, color] of [
    [5, '#ff452524'],
    [0, '#ff8065'],
    [-2.3, '#9c3538'],
    [-4.7, '#261223'],
    [-8, '#47202d'],
  ]) {
    c.strokeStyle = color
    c.lineWidth = 2 * width + offset
    c.stroke()
  }
  for (const p of [pts[0], pts.at(-1)]) {
    const x = p.x * s,
      y = p.y * s
    glow(c, x, y, 18, 5, 0.84)
    disk(c, x, y, 3.65, '#ff7456')
    disk(c, x, y, 2.35, '#ffe1bd')
  }
}
function motion(c, o) {
  // Little chevrons on the leading side show the sense of rotation.
  const sign = Math.sign(o.spin)
  for (const w of o.walls) {
    const p = w.pts[sign > 0 ? w.pts.length - 1 : 0]
    c.save()
    c.rotate(sign > 0 ? o.sweep : 0)
    c.translate(Math.hypot(p.x, p.y) * (o.scale || 1), sign * (w.width + 6))
    c.scale(1, sign)
    c.lineWidth = 1.35
    for (let j = 0; j < (Math.abs(o.spin) > 0.23 ? 2 : 1); j++) {
      c.beginPath()
      c.moveTo(-3.4, 0)
      c.lineTo(0, 3)
      c.lineTo(3.4, 0)
      c.strokeStyle = j ? '#ff9c7277' : '#ffb087'
      c.stroke()
      c.translate(0, 4)
    }
    c.restore()
  }
}
function gem(c, t, r) {
  c.translate(r, 0)
  c.rotate(Math.PI / 4)
  c.globalCompositeOperation = 'lighter'
  glow(c, 0, 0, 20, 0, 0.65 + 0.22 * Math.sin(t * 6))
  c.fillStyle = '#ffe496'
  c.fillRect(-3, -3, 6, 6)
  c.lineWidth = 0.84
  c.strokeStyle = '#ffd67fbd'
  c.strokeRect(-5.4, -5.4, 10.8, 10.8)
}
export function hazards(c, g, age) {
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (const o of g.items) {
    const elapsed = g.time - o.born
    const progress = clamp(elapsed / C.preview)
    c.save()
    c.rotate(C.startAngle + o.at)
    c.globalAlpha = clamp(1 - (o.d - o.sweep - 0.28) / 0.38)
    if (!o.live) {
      c.globalAlpha = progress * 0.8
      c.setLineDash([3, 4])
      c.strokeStyle = '#ff9878'
      c.lineWidth = 1.18
      for (const w of o.walls) {
        const s = o.scale || 1
        if (o.kind === 'orb') {
          c.beginPath()
          c.arc(w.pts[0].x, 0, w.width, 0, TAU)
        } else {
          c.beginPath()
          for (const p of w.pts) c.lineTo(p.x * s, p.y * s)
        }
        c.stroke()
        for (const p of w.pts)
          if (p === w.pts[0] || p === w.pts.at(-1)) disk(c, p.x * s, p.y * s, 2, '#ff9b81')
      }
      c.setLineDash([])
      c.globalAlpha = progress ** 3
    }
    c.globalAlpha *= 1 - 0.62 * clamp(age / 0.37)
    for (const w of o.walls) wall(c, o, w)
    if (o.spin) motion(c, o)
    if (!o.paid && o.d <= o.sweep * 0.5 + 0.2) {
      c.rotate(o.sweep * 0.5)
      c.globalAlpha = progress * (1 - clamp(age / 0.37))
      gem(c, g.time, o.aim ?? (o.goal + o.end) / 2)
    }
    c.restore()
  }
  c.restore()
  if (g.prize) {
    const { r, a, time } = g.prize
    const q = clamp((g.time - time + age) / 0.54)
    if (q < 1) {
      c.save()
      c.translate(r * Math.cos(a), r * Math.sin(a))
      c.globalAlpha = 1 - q
      circle(c, 7 + 11 * Math.sqrt(q), '#ffde86', 1)
      c.fillStyle = '#ffefad'
      c.font = '600 12px Space,sans-serif'
      c.textAlign = 'center'
      c.fillText('+' + C.prize, 0, -13 - 15 * q)
      c.restore()
    }
  }
}
