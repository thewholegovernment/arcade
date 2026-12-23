import { clamp, TAU } from './physics.js'
const rim = '#f77d66'
const cuts = '#ff286d'
const gold = '#ffd281'

export function mechanisms(c, g, ring, halo, bounds) {
  const { time: t } = g
  for (const o of g.objects) {
    if (
      o.hidden ||
      o.x < bounds.left ||
      o.x > bounds.right ||
      o.y < bounds.bottom ||
      o.y > bounds.top
    )
      continue
    const { x, y, r, type } = o
    c.save()
    c.translate(x, y)
    if (type === 'node') {
      const size = 7 + Math.sin(t * 3.6) * 0.55
      c.globalCompositeOperation = 'lighter'
      halo(0, 0, 39, 3, 0.56)
      c.rotate(Math.PI / 4)
      c.strokeStyle = gold
      c.lineWidth = 1.1
      c.strokeRect(-size, -size, 2 * size, 2 * size)
      c.fillStyle = '#fff5bd'
      c.fillRect(-3, -3, 6, 6)
      if (o.value > 4) {
        c.globalAlpha = 0.55
        c.strokeRect(-10, -10, 20, 20)
      }
      c.restore()
      continue
    }
    if (type === 'cut') {
      halo(0, 0, r * 3, 1, 0.54)
      c.rotate(t * 1.62)
      c.lineWidth = 1.4
      c.strokeStyle = cuts
      c.fillStyle = '#410e26'
      c.beginPath()
      for (let j = 0; j < 24; j++) {
        const a = (j * TAU) / 24,
          d = j % 2 ? r * 0.65 : r
        c.lineTo(Math.cos(a) * d, Math.sin(a) * d)
      }
      c.closePath()
      c.fill()
      c.stroke()
      ring(0, 0, 9, '#100713')
      c.beginPath()
      c.moveTo(-4, -4)
      c.lineTo(4, 4)
      c.moveTo(-4, 4)
      c.lineTo(4, -4)
      c.strokeStyle = '#ff9dad'
      c.stroke()
      c.restore()
      continue
    }
    if (type === 'rotor') {
      const l = o.length
      ring(0, 0, l, '#ffc9a73b', 0.6)
      c.rotate(Math.atan2(o.dy, o.dx))
      c.beginPath()
      c.roundRect(-l - r, -r, 2 * (l + r), 2 * r, r)
      c.fillStyle = '#201d27'
      c.fill()
      c.strokeStyle = rim
      c.lineWidth = 1.35
      c.stroke()
      for (let i = -1; i <= 1; i += 2) {
        ring(i * l, 0, 3, rim)
        for (let j = 0; j < 6; j++) {
          c.fillStyle = 'rgba(255,151,107,' + (0.21 + (0.44 * j) / 6) + ')'
          c.fillRect(i * (26 + j * 6), -2, 1.2, 4)
        }
      }
      ring(0, 0, 9, '#101019')
      ring(0, 0, 7, '#f9b89999', 1)
      ring(0, 0, 2, rim)
      c.restore()
      continue
    }
    if (type === 'slide') {
      const left = o.origin - x - o.travel
      c.fillStyle = '#ffaa8052'
      c.fillRect(left, 0, 2 * o.travel, 1)
      for (let i = 0; i <= 12; i++) c.fillRect(left + 10 * i, -2, 0.8, 5)
      for (let i = 0; i <= 1; i++) ring(left + i * 2 * o.travel, 0, 3, rim, 0.8)
    }
    const g1 = c.createLinearGradient(0, r, 0, -r)
    g1.addColorStop(0, '#353038')
    g1.addColorStop(0.4, '#1c1b25')
    g1.addColorStop(1, '#0a0d14')
    ring(0, 0, r + 2, '#ff674924', 4)
    ring(0, 0, r, g1)
    ring(0, 0, r, rim, 1.25)
    ring(0, 0, r - 4, '#ff967844', 0.62)
    const a = o.phase + t * (type === 'slide' ? 0.85 : 0.29)
    for (let i = 0; i < 3; i++) {
      const angle = a + (i * TAU) / 3
      ring(0, 0, r - 4, '#ffad8e', 1, angle, angle + 0.34)
      ring(0, 0, r - 7, '#ffa88455', 1.4, angle, angle + 0.08)
    }
    if (type === 'slide') {
      for (let d = -1; d <= 1; d += 2) {
        c.beginPath()
        c.moveTo(4 * d, 5)
        c.lineTo(9 * d, 0)
        c.lineTo(4 * d, -5)
        c.lineWidth = 1.35
        c.strokeStyle = rim
        c.stroke()
      }
    } else {
      ring(0, 0, 2, '#ffc9b188')
    }
    c.restore()
  }
  if (g.prize && t - g.prize.t < 0.77) {
    const { x, y, value } = g.prize,
      q = (t - g.prize.t) / 0.77
    c.save()
    c.globalAlpha = 1 - q * q
    ring(x, y, 11 + 26 * Math.sqrt(q), gold, 1 - q)
    c.translate(x, y + q * 39 + 13)
    c.scale(1, -1)
    c.fillStyle = gold
    c.font = 'bold 15px Space,sans-serif'
    c.textAlign = 'center'
    c.fillText('+' + value, 0, 0)
    c.restore()
  }
}

export function impact(c, point, age, ring, halo) {
  const { x, y } = point
  const p = clamp(age / 0.55)
  const color = point.type === 'cut' ? cuts : rim
  c.save()
  c.translate(x, y)
  c.globalCompositeOperation = 'lighter'
  halo(0, 0, 67, 1, 1 - p)
  c.globalAlpha = 1 - p
  ring(0, 0, 11 + 35 * p, color, 1.6)
  for (let i = 0; i < 32; i++) {
    c.rotate(2.4)
    c.fillStyle = i % 2 ? color : '#fff'
    c.fillRect(4 + (1 - (1 - p) ** 3) * (14 + ((i * 5) % 43)), 0, 8 - 7 * p, 1.2)
  }
  c.restore()
}
