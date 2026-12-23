import { TAU, clamp, tune as C } from './physics.js'

export function disk(c, x, y, r, ink) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = ink
  c.fill()
}
export function circle(c, r, ink, width = 1, from = 0, to = TAU) {
  c.beginPath()
  c.arc(0, 0, r, from, to)
  c.strokeStyle = ink
  c.lineWidth = width
  c.stroke()
}
export function gradient(c, stops, r0 = 0, r = 180) {
  const g = c.createRadialGradient(0, 0, r0, 0, 0, r)
  for (const [t, color] of stops) g.addColorStop(t, color)
  return g
}
export function sheet(size, paint) {
  const bitmap = document.createElement('canvas')
  bitmap.width = bitmap.height = size
  const c = bitmap.getContext('2d')
  c.translate(size / 2, size / 2)
  paint(c)
  return bitmap
}
const glows = [
  '255,185,85',
  '57,255,219',
  '72,173,255',
  '126,100,255',
  '213,242,255',
  '255,61,46',
].map((rgb) =>
  sheet(128, (c) => {
    const g = gradient(
      c,
      [
        [0, 1],
        [0.08, 0.85],
        [0.16, 0.49],
        [0.29, 0.245],
        [0.5, 0.09],
        [0.73, 0.026],
        [1, 0],
      ].map(([k, a]) => [k, 'rgba(' + rgb + ',' + a + ')']),
      0,
      64,
    )
    disk(c, 0, 0, 64, g)
  }),
)
export const hue = (r) => (r < 75 ? 0 : r < 115 ? 1 : r < 144 ? 2 : 3)
export function glow(c, x, y, r, index, opacity = 1) {
  const alpha = c.globalAlpha
  c.globalAlpha = clamp(alpha * opacity)
  c.drawImage(glows[index], x - r, y - r, 2 * r, 2 * r)
  c.globalAlpha = alpha
}
export function spectrum(c) {
  return gradient(
    c,
    [
      [0, '#ffc36f'],
      [0.14, '#ffe4a1'],
      [0.32, '#63ffcd'],
      [0.5, '#2ceaff'],
      [0.78, '#4898ff'],
      [1, '#9f86ff'],
    ],
    C.inner,
    C.outer,
  )
}
export function particle(c, p) {
  const x = p.r * Math.cos(p.a),
    y = p.r * Math.sin(p.a),
    index = hue(p.r)
  c.save()
  c.globalCompositeOperation = 'lighter'
  glow(c, x, y, 40, index, 0.84)
  glow(c, x, y, 22, index, 0.93)
  glow(c, x, y, 17, 4, 0.93)
  disk(c, x, y, C.particle, '#fff')
  c.restore()
}

// Store exact simulation samples for three layers of ink. Draw long
// swathes in one stroke using a single continuous radial colour ramp.
export function ribbon() {
  const T = C.trail
  const size = Math.ceil(T.duration / (C.dt * T.spacing)) + 3
  const pts = Array.from({ length: size }, () => ({}))
  let head = size - 1,
    n = 0
  function add(p, t) {
    head = (head + 1) % size
    const v = pts[head]
    v.x = p.r * Math.cos(p.a)
    v.y = p.r * Math.sin(p.a)
    v.t = t
    v.color = hue(p.r)
    v.ux = Math.cos(p.a)
    v.uy = Math.sin(p.a)
    n = Math.min(size, n + 1)
  }
  const get = (i) => pts[(head + size - i) % size]
  function draw(c, t, p, reveal) {
    if (n < 2) return
    c.save()
    c.globalCompositeOperation = 'lighter'
    const ink = spectrum(c)
    c.lineCap = 'butt'
    c.lineJoin = 'round'
    for (let i = 0; i < n; i += 2) {
      const v = get(i),
        age = t - v.t
      if (age > 2.6) break
      glow(c, v.x, v.y, 22, v.color, T.weight * 0.21 * Math.exp(-age * 1.6))
    }
    for (let i = 0; i < n - 1;) {
      const h = get(i),
        age = t - h.t
      const end = Math.min(n - 1, i + (age < T.bright ? 7 : age < 4 ? 19 : 44))
      const light = Math.exp(-age / T.bright)
      const opacity = clamp(1 - age / T.duration)
      c.beginPath()
      if (i === 0) c.moveTo(p.r * Math.cos(p.a), p.r * Math.sin(p.a))
      for (let j = i; j <= end; j++) {
        const a = get(j)
        c.lineTo(a.x, a.y)
      }
      c.strokeStyle = ink
      c.lineWidth = 1.18 + light * 2.9
      c.globalAlpha = clamp(T.weight * ((0.48 + 0.28 * reveal) * opacity ** 1.17 + 0.55 * light))
      c.stroke()
      if (age < 3.7) {
        c.globalAlpha = 0.18 * light
        c.lineWidth = 5 + light * 3.8
        c.stroke()
        c.lineWidth = 0.68 + light * 1.25
        c.strokeStyle = '#fcfffa'
        c.globalAlpha = 0.89 * light ** 1.65
        c.stroke()
      }
      // A pair of very fine radial offsets fade into earlier revolutions.
      c.lineWidth = 0.61
      c.globalAlpha = (0.31 + 0.15 * reveal) * opacity ** 1.65
      c.strokeStyle = ink
      for (const k of [-1, 1]) {
        c.beginPath()
        for (let j = i; j <= end; j++) {
          const a = get(j),
            d = k * (2.9 + 1.75 * Math.cos(a.t * 5 + k)) * (1 - Math.exp(-(t - a.t) * 2))
          c.lineTo(a.x + a.ux * d, a.y + a.uy * d)
        }
        c.stroke()
      }
      i = end
    }
    c.restore()
  }
  return { add, draw }
}
