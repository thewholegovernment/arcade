import { tune, clamp, TAU, tension } from './physics.js'

import { demoPose, filigree } from './demo.js'
import { mechanisms, impact } from './obstacles.js'

const TA = ['#31f6f1', '#ff7658']
const FIRE = ['#adfcff', '#ffd2a0']
const fade = (v, target, k, dt) => v + (target - v) * (1 - Math.exp(-dt * k))
const camera = { follow: 4.7, drift: 2, look: 0.21, zoom: 2.6, lead: 0.62, width: 370, height: 620 }

function light(rgb) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [d, a] of [
    [0, 1],
    [0.07, 0.87],
    [0.15, 0.51],
    [0.29, 0.21],
    [0.54, 0.064],
    [1, 0],
  ])
    g.addColorStop(d, 'rgba(' + rgb + ',' + a + ')')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return canvas
}
const lights = ['16,219,237', '255,70,34', '242,255,255', '255,189,61'].map(light)

export function renderer(canvas) {
  const c = canvas.getContext('2d')
  let w, h, dpr, scale, cx, cy, zoom, dx, dy, clock
  let trails
  function resize() {
    w = canvas.clientWidth
    h = canvas.clientHeight
    dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(3100000 / (w * h)))
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }
  function reset() {
    cx = dx = dy = clock = 0
    cy = -35
    zoom = 1
    trails = [[], []]
  }
  function project(m, dt, density) {
    const [a, b] = m.points
    const pivot = m.points[m.anchor]
    const bias = 0.26 + 0.61 * clamp(m.elapsed - 0.55)
    const mx = (a.x + b.x) * 0.5 * (1 - bias) + pivot.x * bias,
      my = (a.y + b.y) * 0.5 * (1 - bias) + pivot.y * bias
    // A separate low-pass estimate of travel filters out the orbital velocity.
    dx = fade(dx, mx, camera.drift, dt)
    dy = fade(dy, my, camera.drift, dt)
    cx = fade(cx, mx + clamp((mx - dx) * camera.look * camera.drift, -32, 32), camera.follow, dt)
    cy = fade(cy, my + clamp((my - dy) * camera.look * camera.drift, -38, 38), camera.follow, dt)
    const speed = Math.hypot(m.vr, m.omega * m.r) / tune.maxSpeed
    zoom = fade(
      zoom,
      1.06 - 0.093 * tension(m) - 0.09 * speed - 0.009 * Math.min(5, density),
      camera.zoom,
      dt,
    )
  }
  function stage(x, y, s) {
    c.setTransform(s * dpr, 0, 0, -s * dpr, x * dpr, y * dpr)
    c.lineCap = c.lineJoin = 'round'
  }
  function ring(x, y, r, color, weight, first = 0, last = TAU) {
    c.beginPath()
    c.arc(x, y, r, first, last)
    if (weight) {
      c.lineWidth = weight
      c.strokeStyle = color
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  function halo(x, y, r, i, a) {
    c.globalAlpha = a
    c.drawImage(lights[i], x - r, y - r, r * 2, r * 2)
    c.globalAlpha = 1
  }
  function dust(t, x, y) {
    const s = Math.min(w / 390, h / 700)
    stage(w / 2, h / 2, s)
    const cols = Math.ceil(w / (2 * s * 56)) + 1
    const rows = Math.ceil(h / (2 * s * 56)) + 1
    c.fillStyle = '#ade2e9'
    for (let layer = 1; layer <= 2; layer++) {
      const u = x * 0.18 * layer,
        v = y * 0.18 * layer
      for (let i = -cols; i <= cols; i++)
        for (let j = -rows; j <= rows; j++) {
          const X = i + Math.floor(u / 56),
            Y = j + Math.floor(v / 56)
          const hash =
            Math.imul(X + 2393, 92837111) ^
            Math.imul(Y - 423, 689287499) ^
            Math.imul(layer, 295818467)
          const k = Math.imul(hash ^ (hash >>> 15), 2246822519) >>> 0
          const px = X * 56 + (k % 55) - u,
            py = Y * 56 + ((k >>> 10) % 55) - v
          if (k % 23 === 0) {
            c.globalAlpha = 0.18
            c.fillRect(px - 2, py, 4, 0.55)
            c.fillRect(px, py - 2, 0.55, 4)
          } else {
            c.globalAlpha = 0.12 + 0.08 * layer + 0.1 * Math.cos(t + (k % 51))
            c.fillRect(px, py, layer * 0.69, layer * 0.69)
          }
        }
    }
    c.globalAlpha = 1
  }

  function trace(m, t, life) {
    for (let i = 0; i < 2; i++) {
      const a = trails[i],
        p = m.points[i],
        q = a.at(-1)
      while (a.length && a[0].t < t - life) a.shift()
      if (!q || q.x !== p.x || q.y !== p.y) a.push({ x: p.x, y: p.y, t })
    }
  }
  function ribbon(a, i, t, life, demo) {
    if (a.length < 2) return
    const span = demo ? 2.1 : 1.15
    c.lineCap = 'butt'
    const inc = demo ? 9 : 8
    for (let j = 0; j < a.length - 1; j += inc) {
      const end = Math.min(j + inc, a.length - 1)
      const alpha = Math.pow(clamp(1 - (t - a[end].t) / life), 1.68)
      c.beginPath()
      c.moveTo(a[j].x, a[j].y)
      for (let k = j + 1; k <= end; k++) c.lineTo(a[k].x, a[k].y)
      c.strokeStyle = TA[i]
      for (let band = 0; band < 3; band++) {
        c.globalAlpha = alpha * [0.041, 0.14, 0.78][band]
        c.lineWidth = (0.4 + alpha) * [10, 4, 1.18][band] * Math.sqrt(span)
        c.stroke()
      }
      c.strokeStyle = FIRE[i]
      c.globalAlpha = alpha * 0.63
      c.lineWidth = 0.49 * span
      c.stroke()
    }
    c.lineCap = 'round'
    // Fine sparks on the outer edges of the two wakes.
    c.fillStyle = TA[i]
    for (let j = 1; j < a.length; j += 3) {
      const point = a[j],
        q = t - point.t
      const angle = point.t * 9218
      const d = Math.sin(angle * 4) * Math.min(q * 22, 9)
      c.globalAlpha = 0.48 * clamp(1 - q / life)
      const size = 0.65 + 0.4 * Math.cos(angle * 2)
      c.fillRect(point.x + Math.cos(angle) * d, point.y + Math.sin(angle) * d, size, size)
    }
    c.globalAlpha = 1
  }

  function tether(m, t, stretch, cut) {
    const a = m.points[m.anchor],
      b = m.points[1 - m.anchor]
    const r = Math.hypot(b.x - a.x, b.y - a.y)
    const wave = clamp(m.elapsed / 0.26),
      pulse = 1 - wave
    c.save()
    c.translate(a.x, a.y)
    c.rotate(Math.atan2(b.y - a.y, b.x - a.x))
    // Open a gap exactly at the blade, then let both halves recoil.
    if (cut) {
      const gap = clamp(cut.age / 0.24) ** 0.65
      const at = clamp(((cut.x - a.x) * (b.x - a.x) + (cut.y - a.y) * (b.y - a.y)) / (r * r)) * r
      c.beginPath()
      c.rect(0, -10, at * (1 - gap), 20)
      c.rect(r, -10, (at - r) * (1 - gap), 20)
      c.clip()
    }
    const g = c.createLinearGradient(0, 0, r, 0)
    g.addColorStop(0, TA[m.anchor])
    g.addColorStop(0.4, TA[m.anchor])
    g.addColorStop(0.5, '#f6fbff')
    g.addColorStop(0.6, TA[1 - m.anchor])
    g.addColorStop(1, TA[1 - m.anchor])
    c.strokeStyle = g
    for (let i = -1; i <= 1; i++) {
      c.beginPath()
      for (let j = 0; j <= 36; j++) {
        const u = j / 36
        const d = (u - wave) * 7
        const w =
          (0.47 + 0.7 * (1 - stretch)) * Math.sin(2 * TAU * u - t * 10) +
          7 * pulse * d * Math.exp(-d * d)
        const offset = i * (3 - stretch * 1.8) * Math.sin(TAU * u + t * 6)
        c.lineTo(u * r, (offset + w) * Math.sin(Math.PI * u))
      }
      if (!i) {
        c.globalAlpha = 0.084 + 0.08 * stretch
        c.lineWidth = 5
        c.stroke()
        c.lineWidth = 1.18 + stretch * 0.74
        c.globalAlpha = 0.71 + 0.29 * stretch
      } else {
        c.lineWidth = 0.48
        c.globalAlpha = 0.65
      }
      c.stroke()
    }
    c.globalAlpha = 1
    if (pulse > 0) halo(wave * r, 0, 14, 2, Math.sin(Math.PI * wave) * 0.65)
    c.restore()
  }

  function drawPair(m, t, life, demo = false, cut = null) {
    c.globalCompositeOperation = 'lighter'
    const strength = tension(m)
    for (let i = 0; i < 2; i++) ribbon(trails[i], i, t, life, demo)
    tether(m, t, strength, cut)
    for (let i = 0; i < 2; i++) {
      const { x, y } = m.points[i]
      const locked = i === m.anchor
      const r = tune.radius
      const pulse = clamp(1 - m.elapsed / 0.42)
      halo(x, y, 97, i, 0.3)
      halo(x, y, 36, i, 0.95)
      halo(x, y, 22, i, 0.75)
      if (locked) {
        c.globalAlpha = pulse
        ring(x, y, 17 + 28 * (1 - pulse), TA[i], 0.87)
        c.globalAlpha = 0.4
        ring(x, y, 16 + 0.9 * Math.cos(t * 4), TA[i], 0.66)
        c.globalAlpha = 0.9
        for (let j = 0; j < 4; j++) {
          const angle = (Math.PI / 2) * j + t * 0.5
          ring(x, y, 19, TA[i], 1, angle, angle + 0.4)
        }
      }
      if (!locked && !demo) {
        const top = clamp((y - m.points[m.anchor].y) / m.r) ** 8
        c.globalAlpha = top * 0.58
        ring(x, y, 14 + 3 * top, TA[i], 0.76, 0.3, Math.PI - 0.3)
      }
      c.globalAlpha = locked ? 0.83 : 0.5
      ring(x, y, r + 3 + (locked ? 2 : 0), TA[i], 0.7)
      c.globalAlpha = 1
      ring(x, y, r + 1, TA[i])
      ring(x, y, r, '#ffffff')
    }
    c.globalCompositeOperation = 'source-over'
  }

  function sample(g) {
    clock = g.time
    project(g.m, tune.dt, g.density)
    trace(g.m, clock, 3.5)
  }
  function clear() {
    c.resetTransform()
    c.clearRect(0, 0, canvas.width, canvas.height)
  }
  function play(g, age = 0) {
    scale = Math.min(w / camera.width, h / camera.height) * zoom
    clear()
    dust(clock, cx, cy)
    stage(w / 2 - cx * scale, h * camera.lead + cy * scale, scale)
    const edge = w / scale / 2
    const bottom = cy - ((1 - camera.lead) * h) / scale
    const top = cy + (camera.lead * h) / scale
    guides(edge, bottom, top)
    mechanisms(c, g, ring, halo, {
      left: cx - edge - 92,
      right: cx + edge + 92,
      bottom: bottom - 92,
      top: top + 92,
    })
    drawPair(g.m, clock, 3.5, false, g.dead?.type === 'cut' ? { ...g.dead, age } : null)
    if (g.dead) impact(c, g.dead, age, ring, halo)
  }
  function guides(edge, bottom, top) {
    // The outer scale stays at the edge while the shaft moves behind it.
    c.save()
    c.fillStyle = '#bde9f4'
    c.font = '500 9px Space, sans-serif'
    for (let i = Math.ceil(bottom / 20); i < top / 20; i++) {
      const big = i % 10 === 0
      c.globalAlpha = big ? 0.46 : 0.18
      c.fillRect(cx - edge + 6, i * 20, big ? 10 : 4, 0.72)
      c.fillRect(cx + edge - 6, i * 20, big ? -10 : -4, 0.72)
      if (big && i !== 0) {
        c.save()
        c.translate(cx - edge + 21, i * 20 - 3)
        c.scale(1, -1)
        c.fillText((i * 20) / tune.metres + ' m', 0, 0)
        c.restore()
      }
    }
    c.globalAlpha = 0.28
    c.strokeStyle = '#d3fcff'
    c.lineWidth = 1
    for (let y = Math.min(200, Math.floor(top / 200) * 200); y >= bottom; y -= 200) {
      const x = Math.round(cx / 150) * 150
      c.beginPath()
      c.moveTo(x - 5, y + 95)
      c.lineTo(x, y + 100)
      c.lineTo(x + 5, y + 95)
      c.stroke()
    }
    c.restore()
  }
  function demo(t) {
    clear()
    dust(t, t * 8, t * 5)
    const s = Math.min(w / 261, h / 326, 3.4)
    stage(w / 2, h * 0.504, s)
    const life = 4.7
    if (!clock || t - clock > life) clock = t - life
    while (clock < t) {
      clock += 1 / 75
      trace(demoPose(clock), clock, life)
    }
    filigree(c, t, TA)
    drawPair(demoPose(t), t, life, true)
  }
  reset()
  resize()
  return { play, demo, reset, resize, sample }
}
