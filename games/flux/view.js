import { C, bound, radius } from './tuning.js'
import { mass } from './physics.js'
import { mercury } from './metal.js'
import { background, drawBeam, gradient, disc, ring, glow, line, track } from './machine.js'
import { sample } from './demo.js'

const canvas = document.querySelector('#world')
const c = canvas.getContext('2d')
const metal = mercury(),
  demo = sample()
const effects = [],
  trail = []
const dust = Array.from({ length: 138 }, () => ({
  u: Math.random(),
  v: Math.random(),
  r: Math.random() ** 3 * 1.4 + 0.24,
  s: Math.random() * 0.76 + 0.18,
}))
let scale,
  height,
  width,
  bg,
  isTitle,
  time = 0,
  shock = 0,
  cam = 0,
  pulse = 1,
  heat = 0,
  tilt = 0

function resize() {
  const ratio = Math.min(2.25, devicePixelRatio, Math.sqrt(2600000 / (innerWidth * innerHeight)))
  canvas.width = Math.round(innerWidth * ratio)
  canvas.height = Math.round(innerHeight * ratio)
  scale = Math.min(canvas.width / C.width, canvas.height / 669)
  width = canvas.width / scale
  height = canvas.height / scale
  bg = null
}
new ResizeObserver(resize).observe(canvas)
resize()
function effect(p) {
  if (effects.length < C.maxEffects) effects.push({ ...p, t: 0 })
}
export function reset() {
  effects.length = 0
  trail.length = 0
  pulse = 1
  shock = 0
  cam = 0
  heat = 0
  tilt = 0
}

export function record(g) {
  trail.unshift({ x: g.x, y: g.y })
  if (trail.length > 20) trail.pop()
  for (const e of g.events) {
    const { x, y, power, kind } = e
    if (kind === 'flow' || kind === 'lock') pulse = 0
    if (kind === 'damage') heat = 1
    if (kind === 'points') {
      effect({ x, y, vy: -38, life: 0.56, value: power })
      continue
    }
    if (kind === 'merge') effect({ x, y, life: 0.34, ring: true })
    if (kind === 'shatter') {
      shock = 3
      const m = power
      for (let j = -m.h; j < m.h; j += 5.5) {
        effect({
          x: m.x + j * m.c,
          y: m.y + j * m.s,
          vx: (Math.random() - 0.5) * 245,
          vy: Math.random() * 235 - 107,
          life: Math.random() * 0.57 + 0.34,
          r: 3 + Math.random() * 6,
          shard: true,
          color: j % 2 > 0 ? '#e0d0ff' : '#b78cff',
        })
      }
    }
    const count = { bounce: 11, splash: 5, damage: 7, end: 52 }[kind]
    if (kind === 'bounce') shock = Math.max(shock, 2.6 * power)
    for (let j = 0; j < count; j++) {
      const a = Math.random() * Math.PI * 2,
        v = Math.random() * 154 + 44
      effect({
        x,
        y,
        vx: v * Math.cos(a),
        vy: Math.sin(a) * v - 46,
        life: Math.random() * 0.36 + 0.19,
        r: Math.random() * (kind === 'end' ? 4 : 1.7) + 0.5,
        color: kind === 'damage' ? '#ff8141' : '#f3f0ff',
        drop: kind === 'splash' || kind === 'end',
      })
    }
  }
}

function sparks(dt) {
  for (let j = effects.length - 1; j >= 0; j--) {
    const p = effects[j]
    p.t += dt
    if (p.t >= p.life) {
      effects.splice(j, 1)
      continue
    }
    c.save()
    c.globalAlpha = 1 - p.t / p.life
    c.translate(p.x + (p.vx || 0) * p.t, p.y + (p.vy || 0) * p.t)
    if (p.ring) ring(c, 0, 0, 7 + p.t * 75, '#cedcff', 1.4)
    else if (p.value) {
      c.font = 'bold 12px Space, sans-serif'
      c.fillStyle = '#f5f2ff'
      c.fillText('+' + p.value, 0, 0)
    } else {
      c.translate(0, p.t * p.t * 198)
      if (p.shard) {
        c.rotate(p.x + p.t * 8)
        c.beginPath()
        c.moveTo(-p.r, 0)
        c.lineTo(p.r * 0.6, -p.r * 0.6)
        c.lineTo(p.r, 1)
        c.closePath()
        c.fillStyle = p.color
        c.fill()
      } else if (p.drop) metal.bead(c, 0, 0, p.r)
      else disc(c, 0, 0, p.r, p.color)
    }
    c.restore()
  }
}
function shaft(g, dt) {
  const target = g.y - height * 0.34 + bound(g.vy * 0.13, -15, 57)
  if (!cam) cam = target
  cam += (target - cam) * (1 - Math.exp(-C.cameraResponse * dt))
  track(c, cam, height)
  c.save()
  c.translate(Math.sin(time * 134) * shock, -cam + shock * Math.cos(time * 160))
  shock *= Math.exp(-18 * dt)
  for (const s of g.sections) {
    if (s.end < cam - 60 || s.y > cam + height + 65) continue
    for (const m of s.parts) drawBeam(c, m, time)
    for (const d of s.drops)
      if (!d.taken) {
        glow(c, d.x, d.y, 24, '#bdb0ff4d')
        ring(c, d.x, d.y, 10 + Math.sin(time * 4 + d.x), '#cdbdff88', 0.8)
        metal.bead(c, d.x, d.y, 6.4)
      }
  }
  for (const p of g.loose) metal.bead(c, p.x, p.y, 4)
  if (!g.dead) {
    const r = radius(mass(g))
    for (let i = trail.length - 1; i > 0; i--) {
      const q = trail[i]
      const a = (20 - i) / 20
      disc(c, q.x, q.y, r * a * 0.93, g.solid ? '#c3afff0d' : '#92deff08')
    }
    pulse += dt
    glow(c, g.x, g.y, r * 2.4, g.solid ? '#a177ff4c' : '#bce4ff34')
    if (pulse < 0.29) {
      c.save()
      c.globalAlpha = 1 - pulse / 0.29
      ring(
        c,
        g.x,
        g.y,
        r * (g.solid ? 2.15 - 4.16 * pulse : 1 + pulse * 4.2),
        g.solid ? '#efdcff' : '#c3faff',
        1.3,
      )
      c.restore()
    }
    if (g.solid) {
      tilt += (g.vx * 0.00088 - tilt) * (1 - Math.exp(-10 * dt))
      c.save()
      c.translate(g.x, g.y)
      c.rotate(tilt + Math.sin(g.y * 0.018) * 0.08)
      metal.bead(c, 0, 0, r)
      ring(c, 0, 0, r + 0.5, '#eee2ff', 1.25)
      // Glints move over the rigid surface as it passes lit panels.
      const a = g.y * 0.031 + time
      glow(c, Math.cos(a) * r * 0.81, Math.sin(a) * r * 0.81, r * 0.4, '#ffffffbb')
      c.restore()
    } else metal.paint(c, g.fluid, C.unit, time, Math.min(2.7, scale * 1.25), Math.exp(-pulse * 7))
  }
  if (heat > 0.015 && !g.dead) {
    heat *= Math.exp(-13 * dt)
    c.save()
    c.globalAlpha = heat
    ring(c, g.x, g.y, 24 + (1 - heat) * 9, '#ff9044', 1.4)
    c.restore()
  }
  sparks(dt)
  c.restore()
  c.fillStyle = gradient(c, 0, 0, 0, height * 0.17, '#060810fa', '#060810ac', '#06081000')
  c.fillRect(-40, 0, 440, height * 0.17)
}

export function render(g, dt, down, overlay) {
  time += dt
  if (!bg || isTitle !== !g) {
    isTitle = !g
    bg = background(canvas.width, canvas.height, scale, isTitle)
  }
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.drawImage(bg, 0, 0)
  c.setTransform(scale, 0, 0, scale, (canvas.width - 360 * scale) / 2, 0)
  for (const p of dust) {
    const y = (((p.v * height - (cam * 0.18 + time * 19) * p.s) % height) + height) % height
    const x = 180 + (p.u - 0.5) * Math.min(width, 640)
    disc(c, x, y, p.r * p.s, p.r > 1 ? '#e2dbff82' : '#c2d6ff59')
  }
  if (g) shaft(g, dt)
  else demo(c, metal, dt, down, height)
  if (overlay) {
    c.fillStyle = '#06060edc'
    c.fillRect(180 - width / 2, 0, width, height)
  }
}
