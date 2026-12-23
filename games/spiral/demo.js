import { TAU } from './physics.js'
import { particle, sheet, hue, spectrum, glow } from './light.js'

// Seven radial pulses over two revolutions. The filaments are offset in
// phase, then pinched together at each petal's root.
function point(t, k = 0) {
  const q = 7 * t
  const a = t * 2 - 0.048 * Math.sin(q) + k * (0.056 + 0.046 * Math.cos(q))
  const r = 107 + 53 * Math.cos(q) + k * (5 + Math.sin(q) * 3)
  return { a, r, x: r * Math.cos(a), y: r * Math.sin(a) }
}
function stroke(c, path, width, alpha, color) {
  c.globalAlpha = alpha
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke(path)
}
function thread(k) {
  const path = new Path2D()
  for (let j = 0; j <= 1800; j++) {
    const p = point((TAU * j) / 1800, k)
    path.lineTo(p.x, p.y)
  }
  path.closePath()
  return path
}
// Cache the many hairlines and bloom layers, keeping only the brush
// and the slow counter-rotation of the two plates live.
const flower = sheet(900, (c) => {
  c.scale(2.25, 2.25)
  c.globalCompositeOperation = 'lighter'
  const ink = spectrum(c)
  const path = thread(0)
  for (const [width, a] of [
    [30, 0.024],
    [20, 0.036],
    [12, 0.057],
    [7, 0.095],
    [3, 0.16],
    [1.35, 0.58],
    [0.54, 0.26],
  ])
    stroke(c, path, width, a, ink)
  for (let i = -9; i <= 9; i++)
    if (i) stroke(c, thread(i / 9), 0.49, 0.25 - 0.011 * Math.abs(i), ink)
  for (let j = 0; j < 490; j++) {
    const p = point(2.487 * j, 0.97 * Math.cos(51 * j))
    c.fillStyle = j % 3 ? '#ddeeff' : '#aefef4'
    c.globalAlpha = 0.31
    c.fillRect(p.x, p.y, 0.39 + (j % 2) * 0.33, 0.61)
  }
})
export function demo(c, t) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.rotate(-0.39 + t * 0.047)
  c.drawImage(flower, -200, -200, 400, 400)
  c.save()
  c.rotate(Math.sin(t * 0.29) * 0.19 - 0.27)
  c.scale(0.987, 0.987)
  c.globalAlpha = 0.19
  c.drawImage(flower, -200, -200, 400, 400)
  c.restore()
  const ink = spectrum(c)
  const end = t * 0.79 + 0.12
  for (let j = 0; j < 32; j++) {
    const alpha = (1 - j / 32) ** 1.6
    c.beginPath()
    for (let i = 0; i <= 7; i++) {
      const p = point(end - (j * 7 + i) * 0.0057)
      c.lineTo(p.x, p.y)
    }
    c.strokeStyle = ink
    c.globalAlpha = alpha * 0.22
    c.lineWidth = 7
    c.stroke()
    c.globalAlpha = alpha
    c.lineWidth = 1.4 + 2.6 * alpha
    c.stroke()
    c.strokeStyle = '#fff'
    c.globalAlpha = alpha * 0.92
    c.lineWidth = 1.7
    c.stroke()
  }
  c.globalAlpha = 1
  const p = point(end)
  glow(c, p.x, p.y, 51, hue(p.r), 0.75)
  particle(c, p)
  c.restore()
}
