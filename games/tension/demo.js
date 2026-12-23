import { clamp } from './physics.js'

// Two counter-rotating loops, with alternate rests at the ends of each
// phrase. Sample the same curve for the trailing strands on the title.
export function demoPose(time) {
  const beat = time / 1.63
  const phase = beat * Math.PI
  const points = []
  for (let i = 0; i < 2; i++) {
    const side = i ? -1 : 1
    const turn = phase + side * 0.87 * Math.cos(phase)
    const angle = side * turn + 0.44 + 0.16 * Math.cos(time * 1.4)
    const tilt = 0.28 + 0.14 * Math.cos(0.74 * time + i)
    const x = side * 49 + (51 + 8 * Math.sin(time * 1.56 + i)) * Math.cos(angle)
    const y = (36 + 6 * Math.cos(time * 2.1 + i)) * Math.sin(angle) + 9 * Math.sin(time * 0.82 + i)
    points.push({
      x: x * Math.cos(tilt) - y * Math.sin(tilt),
      y: x * Math.sin(tilt) + y * Math.cos(tilt),
    })
  }
  const [a, b] = points
  return {
    points,
    elapsed: (((beat % 1) + 1) % 1) * 1.63,
    anchor: Math.floor(beat) & 1,
    r: clamp(Math.hypot(a.x - b.x, a.y - b.y), 42, 99),
  }
}

export function filigree(c, t, colors) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 2; i++) {
    c.strokeStyle = c.fillStyle = colors[i]
    const side = i ? -1 : 1
    for (let j = 0; j < 18; j++) {
      const q = (j - 9) / 10
      const theta = t * 0.23 + q
      c.globalAlpha = 0.087 + 0.045 * Math.cos(j * 74)
      c.lineWidth = j % 4 === 0 ? 0.53 : 0.21
      c.beginPath()
      c.ellipse(
        side * 49,
        side * 14,
        57 + 8 * Math.cos(theta * 3),
        30 + 7 * Math.sin(theta * 4),
        0.27 + q * 0.36,
        theta + j,
        theta + j + 4.67,
      )
      c.stroke()
    }
    for (let j = 0; j < 330; j++) {
      const a = j * 93.7 + side * t * (0.3 + 0.23 * Math.sin(j * 56))
      const r = Math.cos(j * 42) * Math.sin(j * 28.7) * 15
      const x = side * 49 + Math.cos(a) * (55 + r)
      const y = 0.28 * x + Math.sin(a) * (34 + r) + 5 * Math.sin(a * 3 + t)
      c.globalAlpha = 0.36 + 0.3 * Math.sin(a * 2 + t)
      const size = 0.18 + 0.51 * Math.pow(Math.cos(j * 9), 8)
      c.fillRect(x, y, size, size)
    }
  }
  c.restore()
}
