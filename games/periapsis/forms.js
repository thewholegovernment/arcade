import { TAU, clamp } from './flight.js'
import { dot, light } from './ribbon.js'

// Bake the illuminated folded surface once. The rim sits at r = 100.
function makeCore() {
  const plate = document.createElement('canvas')
  plate.width = plate.height = 480
  const c = plate.getContext('2d')
  c.setTransform(2, 0, 0, 2, 240, 240)
  const face = c.createLinearGradient(-62, 88, 35, -91)
  face.addColorStop(0, '#643048')
  face.addColorStop(0.4, '#21152b')
  face.addColorStop(1, '#0a0715')
  dot(c, 0, 0, 100, face)
  c.save()
  c.clip()
  for (let i = 33; i >= 0; i--) {
    const a = i / 33
    c.beginPath()
    c.moveTo(-123, -50 + a * 170)
    c.bezierCurveTo(-53, 21 + a * 123, 45, -167 + a * 271, 130, -2 + a * 135)
    c.lineTo(130, -140)
    c.lineTo(-123, -140)
    c.fillStyle = '#0e0a1c46'
    c.fill()
    c.lineWidth = 1.25
    c.strokeStyle = 'rgba(255,124,141,' + (0.05 + 0.46 * (1 - a) ** 3) + ')'
    c.stroke()
  }
  const inset = c.createRadialGradient(0, 0, 59, 0, 0, 100)
  inset.addColorStop(0, '#130c2000')
  inset.addColorStop(0.82, '#14061764')
  inset.addColorStop(1, '#ff574576')
  dot(c, 0, 0, 100, inset)
  c.restore()
  c.beginPath()
  c.arc(0, 0, 100, 0, TAU)
  const rim = c.createLinearGradient(-67, 73, 64, -73)
  rim.addColorStop(0, '#ffb2a5')
  rim.addColorStop(0.32, '#ed4f75')
  rim.addColorStop(0.64, '#ba3252')
  rim.addColorStop(1, '#ff704c')
  c.lineWidth = 2.7
  c.strokeStyle = rim
  c.shadowBlur = 17
  c.shadowColor = '#ff4343'
  c.stroke()
  return plate
}
const plate = makeCore()
function core(c, o, t) {
  c.save()
  const r = o.r
  c.translate(o.x, o.y)
  if (o.travel) {
    const x = o.origin - o.x
    c.strokeStyle = '#ff9d8c48'
    c.lineWidth = 0.9
    c.beginPath()
    c.moveTo(x - o.travel, 0)
    c.lineTo(x + o.travel, 0)
    c.stroke()
    for (let i = -1; i <= 1; i += 2) dot(c, x + i * o.travel, 0, 1.7, '#ff9d8c99')
  }
  c.rotate(o.travel ? 0 : 0.67 * Math.sin(o.phase))
  c.drawImage(plate, -1.2 * r, -1.2 * r, 2.4 * r, 2.4 * r)
  if (o.travel) {
    const dx = Math.cos(o.phase + o.rate * t)
    c.strokeStyle = '#ff9476'
    c.lineWidth = 1.3
    c.beginPath()
    c.moveTo(-r * 0.7, 0)
    c.lineTo(r * 0.7, 0)
    c.stroke()
    light(c, r * 0.68 * dx, 0, 18, 4, 0.92)
    dot(c, r * 0.68 * dx, 0, 2, '#fff0c7')
  }
  c.restore()
}

function wall(c, o) {
  c.beginPath()
  if (o.pts) {
    for (const p of o.pts) c.lineTo(p.x, p.y)
  } else c.arc(o.x, o.y, o.radius, o.angle - o.half, o.angle + o.half)
  c.strokeStyle = '#ff45581f'
  c.lineWidth = o.r * 2 + 5
  c.stroke()
  c.strokeStyle = '#ff726e'
  c.lineWidth = o.r * 2
  c.stroke()
  c.strokeStyle = '#722535'
  c.lineWidth = o.r * 2 - 2.1
  c.stroke()
  c.strokeStyle = '#2a1124'
  c.lineWidth = o.r * 2 - 4
  c.stroke()
  const dir = Math.sign(o.rate)
  for (const side of [-1, 1]) {
    const a = o.angle + side * o.half
    const p = o.pts ? o.pts.at(side === 1 ? -1 : 0) : null
    const x = p ? p.x : o.x + o.radius * Math.cos(a),
      y = p ? p.y : o.y + o.radius * Math.sin(a)
    const leading = dir === side
    light(c, x, y, leading ? 24 : 14, 4, leading ? 0.76 : 0.45)
    dot(c, x, y, leading ? 3.8 : 2.6, leading ? '#ffebd6' : '#ff8a76')
    if (leading) {
      const end = a + dir * 0.33
      c.strokeStyle = '#ff9c8e88'
      c.lineWidth = 1
      c.beginPath()
      c.arc(o.x, o.y, o.radius, a + dir * 0.12, end, dir < 0)
      c.stroke()
      c.save()
      c.translate(o.x, o.y)
      c.rotate(end)
      c.fillStyle = '#ffae9b'
      c.beginPath()
      c.moveTo(o.radius - 3, 0)
      c.lineTo(o.radius, dir * 6)
      c.lineTo(o.radius + 3, 0)
      c.fill()
      c.restore()
    }
  }
}
function mote(c, o, t) {
  const beat = 0.5 + 0.5 * Math.sin(4 * t - 0.06 * o.y)
  c.save()
  c.globalCompositeOperation = 'lighter'
  light(c, o.x, o.y, 26, 3, 0.53 + beat * 0.23)
  c.fillStyle = '#ffe396'
  c.beginPath()
  c.ellipse(o.x, o.y, 2.7 + beat * 0.5, 4.5 + beat * 0.5, 0.55, 0, TAU)
  c.fill()
  dot(c, o.x, o.y, 2, '#fff')
  c.restore()
}

export function drawCourse(c, g, rect) {
  for (const b of g.bands) {
    if (
      b.cy < rect.bottom - 200 ||
      b.cy > rect.top + 200 ||
      b.cx < rect.left - 230 ||
      b.cx > rect.right + 230
    )
      continue
    for (const o of b.objects) {
      if (o.type === 'mote') {
        if (!o.spent) mote(c, o, g.time)
      } else if (o.type === 'core') core(c, o, g.time)
      else wall(c, o)
    }
  }
  if (g.prize) {
    const { x, y, time } = g.prize
    const r = clamp((g.time - time) / 0.55)
    if (r >= 1) return
    c.save()
    c.translate(x, y)
    c.scale(1, -1)
    c.globalAlpha = 1 - r
    c.strokeStyle = '#ffdb7b'
    c.lineWidth = 1
    c.beginPath()
    c.arc(0, 0, 6 + 17 * Math.sqrt(r), 0, TAU)
    c.stroke()
    c.font = '600 13px Space,sans-serif'
    c.fillStyle = '#fff0cd'
    c.fillText('+2', 10, -8 - r * 18)
    c.restore()
  }
}
