import { tune as C, TAU, clamp } from './motion.js'
import { brush, paintFor, head, glow, white, gold, circle, dot } from './ink.js'
import { dance } from './demo.js'

const p = {},
  q = {},
  sample = {},
  ribbon = brush()
function warning(c, g, t) {
  const k = 1 - (g.next.delay - t) / (C.warning * C.hz)
  if (k < 0 || g.options.empty || g.dead) return
  const color = paintFor(g.next.index)
  g.tape.read(0, q)
  c.save()
  c.globalAlpha = 0.2 + 0.8 * k
  glow(c, q.x, q.y, 34, color, 0.48)
  circle(c, q.x, q.y, 24 - 16 * k, color.color, 1, -Math.PI / 2, TAU * k - Math.PI / 2)
  circle(c, q.x, q.y, 5.2, color.color, 1)
  c.restore()
}
function foresight(c, tape, t, ink, d) {
  if (d > C.previewRange) return
  c.save()
  c.globalAlpha = clamp((C.previewRange - d) / 38) * 0.82
  c.strokeStyle = ink.color
  c.setLineDash([2, 4])
  c.lineCap = 'round'
  c.lineWidth = 1.45
  c.beginPath()
  for (let k = 0; k <= C.preview * C.hz; k += 2) {
    tape.read(t + k, sample)
    c.lineTo(sample.x, sample.y)
  }
  c.stroke()
  c.restore()
}
function prize(c, g, t, wide) {
  if (g.pickup) {
    const { x, y, born } = g.pickup
    c.save()
    c.translate(x, y)
    c.globalAlpha = clamp((t - born) / 24)
    const pulse = 1 + 0.12 * Math.sin(t * 0.044)
    c.scale(pulse, pulse)
    glow(c, 0, 0, 23, gold, 0.73)
    c.beginPath()
    c.moveTo(0, -8)
    for (let j = 0; j < 4; j++) {
      c.quadraticCurveTo(0.8, -0.8, 8, 0)
      c.rotate(Math.PI / 2)
    }
    c.fillStyle = '#ffe198'
    c.fill()
    dot(c, 0, 0, 1.88, '#fff')
    c.restore()
  }
  const k = (t - g.collected) / 68
  if (k >= 0 && k < 1) {
    const { x, y } = g.lastPickup
    c.save()
    c.globalAlpha = 1 - k
    glow(c, x, y, 27, gold, 0.6)
    circle(c, x, y, 6 + 16 * Math.sqrt(k), '#ffe189', 1)
    c.fillStyle = '#fff2c8'
    c.font = '600 12px Space,sans-serif'
    c.textAlign = 'center'
    c.translate(x, y)
    if (wide) c.rotate(Math.PI / 2)
    c.fillText('+1', 0, -10 - 12 * k)
    c.restore()
  }
}

function play(c, g, t, age, wide) {
  const { tape, copies, dead } = g
  const density = clamp((copies.length - 3) / 27)
  const focus = clamp(age / 0.23)
  tape.read(t, p)
  c.save()
  warning(c, g, t)
  if (g.bounce) {
    const { x, y, tick } = g.bounce
    const k = (t - tick) / 46
    if (k >= 0 && k < 1) glow(c, x, y, 38, white, (1 - k) ** 2 * 0.68)
  }
  // Paint all the harmless ink first. Heads always sit above it.
  for (const echo of copies) {
    const at = t - echo.delay
    if (at < 0) continue
    const ink = paintFor(echo.index)
    const guilty = dead === echo
    c.globalAlpha = (guilty ? 1 : 1 - focus * 0.88) * (t <= echo.live ? 0.42 : 1)
    const duration = guilty ? C.trail + focus * 1.8 : C.trail * (1 - 0.56 * density)
    ribbon(
      c,
      tape,
      at,
      duration * C.hz,
      ink,
      guilty ? 1 : C.opacity - 0.24 * density,
      4.15,
      guilty ? 2 : 2 + Math.round(density * 2),
    )
  }
  c.globalAlpha = 1
  ribbon(c, tape, t, C.playerTrail * C.hz, white, 0.97, 4.8, 2)
  if (!dead) prize(c, g, t, wide)
  for (const echo of copies) {
    const at = t - echo.delay
    if (at < 0) continue
    const ink = paintFor(echo.index)
    tape.read(at, q)
    const life = clamp(at / (echo.live - echo.delay))
    c.globalAlpha = echo === dead ? 1 : 1 - focus * 0.83
    if (life < 1) {
      c.globalAlpha *= 0.48 + 0.45 * life
      circle(c, q.x, q.y, 10 + 9 * (1 - life), ink.color, 0.7)
      if (Math.hypot(p.x - q.x, p.y - q.y) < C.near) {
        // A copy tracing the player's exact loop can hide underneath the
        // white core. Keep the grace countdown outside both heads.
        const pulse = 0.5 + 0.5 * Math.cos((echo.live - t) * 0.29)
        c.globalAlpha = 0.72 + 0.28 * pulse
        circle(
          c,
          q.x,
          q.y,
          22 + 4 * pulse,
          ink.color,
          1.75,
          -Math.PI / 2,
          TAU * (1 - life) - Math.PI / 2,
        )
        circle(c, q.x, q.y, 17 + 2 * pulse, ink.color, 1.4)
      }
    } else if (!dead && g.options.preview !== false) {
      foresight(c, tape, at, ink, Math.hypot(p.x - q.x, p.y - q.y))
    }
    head(c, q, ink, false, life)
  }
  c.globalAlpha = 1
  c.restore()
  head(c, p, white, true)
  if (dead) {
    const ink = paintFor(dead.index)
    const k = clamp(age / 0.43)
    tape.read(t - dead.delay, q)
    c.save()
    c.globalAlpha = 1 - k
    circle(c, p.x, p.y, 10 + Math.sqrt(k) * 44, ink.color, 1.5)
    c.restore()
    circle(c, q.x, q.y, 18 + 6 * k, ink.color, 1.3)
    glow(c, q.x, q.y, 48, ink, 0.64)
    head(c, q, ink, false)
    dot(c, p.x, p.y, C.player, 'white')
  }
}

export function renderer(canvas) {
  const c = canvas.getContext('2d')
  const root = document.body.style
  const box = document.querySelector('#arena')
  let w, h, dpr, s, x, y, wide
  function resize(board) {
    w = Math.max(1, canvas.clientWidth)
    h = Math.max(1, canvas.clientHeight)
    dpr = Math.min(1.6, window.devicePixelRatio || 1, Math.sqrt(2200000 / (w * h)))
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    if (!board) return
    // Present the same board sideways in landscape. Only the viewport
    // mapping changes. World coordinates and the recording stay intact.
    wide = w > h * 1.13
    const width = wide ? board.height : board.width,
      height = wide ? board.width : board.height
    const bar = document.querySelector('header')
    const top = Math.max(parseFloat(getComputedStyle(bar).top) + 56, h < 501 ? 59 : 78)
    const rest = wide ? (h < 501 ? 22 : 46) : Math.min(h * 0.126, 112)
    s = Math.min((w - 28) / width, (h - top - rest) / height)
    s = Math.max(0.1, s)
    x = (w - s * width) / 2
    y = top + (h - top - rest - height * s) * 0.5
    Object.assign(box.style, {
      width: width * s + 'px',
      height: height * s + 'px',
      left: x + 'px',
      top: y + 'px',
      borderRadius: board.corner * s + 'px',
    })
    root.setProperty('--pad', Math.max(15, x) + 'px')
    root.setProperty('--below', y + s * height + 'px')
  }
  function aim(board, cx, cy) {
    const a = (cx - x) / s,
      b = (cy - y) / s
    return wide ? { x: board.width - b, y: a } : { x: a, y: b }
  }
  function clear() {
    c.resetTransform()
    c.clearRect(0, 0, canvas.width, canvas.height)
  }
  function title(t) {
    clear()
    const k = Math.min(w / 409, h / 630, 1.98) * dpr
    c.setTransform(k, 0, 0, k, w * dpr * 0.5, h * dpr * 0.47)
    dance(c, t)
  }
  function draw(g, fraction = 0, age = 0) {
    clear()
    const t = g.dead ? g.frame : Math.max(0, g.tick - 1 + fraction)
    if (wide) c.setTransform(0, -s * dpr, s * dpr, 0, x * dpr, (y + s * g.board.width) * dpr)
    else c.setTransform(s * dpr, 0, 0, s * dpr, x * dpr, y * dpr)
    play(c, g, t, age, wide)
  }
  resize()
  function low(g) {
    return wide ? g.p.x < g.board.width / 2 : g.p.y > g.board.height / 2
  }
  return { resize, draw, title, aim, low }
}
