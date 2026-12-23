import { clamp, TAU } from './physics.js'
const rim = '#f77d66'
const cuts = '#ff286d'
const gold = '#ffd281'

// Draw the bevels and reflected light once, then move the pieces as sprites.
// The warm contour is always on the physical boundary. World y points up.
function finish(gradient, colors) {
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
  return gradient
}
function linear(c, x, y, u, v, ...colors) {
  return finish(c.createLinearGradient(x, y, u, v), colors)
}
function disk(r) {
  const p = new Path2D()
  p.arc(0, 0, r, 0, TAU)
  return p
}
function fill(c, path, paint) {
  c.fillStyle = paint
  c.fill(path)
}
function line(c, path, paint, width) {
  c.lineWidth = width
  c.strokeStyle = paint
  c.stroke(path)
}
function hotEdge(c, path, width, paint, glow = '#ff4518') {
  c.save()
  c.shadowColor = glow
  c.shadowBlur = width * 16
  line(c, path, glow + '66', width * 1.5)
  c.shadowBlur = width * 5
  line(c, path, paint, width)
  c.restore()
}

const obsidian = ['#bbd0e1', '#535d74', '#242839', '#131722', '#080912', '#060611', '#47232c']
const ember = ['#ff6538', '#ffc3a1', '#ff693a', '#ff3f23', '#ff9672', '#fff2c5']

function lens(c, sliding) {
  const shell = disk(50)
  const bevel = linear(c, -36, 36, 32, -32, ...obsidian)
  fill(c, shell, bevel)
  c.save()
  c.clip(shell)
  fill(
    c,
    disk(47),
    linear(c, -16, 45, 16, -45, '#525c71', '#232834', '#0c101d', '#090a11', '#030409'),
  )
  if (sliding) {
    // A channel through both halves lines up with the path of travel.
    for (let side = 0; side < 2; side++) {
      fill(
        c,
        new Path2D('M-50 3 L-28 14 L28 14 L50 3Z'),
        linear(c, 0, 14, 0, 3, '#191d29', '#71748a', '#16131b'),
      )
      c.rotate(Math.PI)
    }
    c.fillStyle = '#06050a'
    c.fillRect(-50, -4, 100, 8)
    hotEdge(c, new Path2D('M-49 0 H49'), 2.5, linear(c, -46, 0, 46, 0, ...ember))
  } else {
    // The face sits behind a raised lip. Light comes from the upper left.
    const faces = [
      ['M-53 -13 L-19 15 L-10 51 L-52 35Z', '#232f43', '#0a101c'],
      ['M-19 15 L-10 51 L31 46 L17 29Z', '#69768d', '#1f2531'],
      ['M17 29 L31 46 L57 4 L37 -11Z', '#2d3141', '#0a0d18'],
      ['M-19 15 L17 29 L37 -11 L-8 -27Z', '#273040', '#080810'],
      ['M-53 -13 L-19 15 L-8 -27 L-31 -46Z', '#191f2f', '#050714'],
      ['M-31 -46 L-8 -27 L37 -11 L18 -55Z', '#0a101e', '#28131a'],
      ['M37 -11 L57 4 L40 -53 L18 -55Z', '#361827', '#dd5127'],
    ]
    for (const [path, light, dark] of faces) {
      const face = new Path2D(path)
      const paint = linear(c, -25, 39, 13, -32, light, dark)
      fill(c, face, paint)
      line(c, face, paint, 0.8)
    }
    const crest = new Path2D('M-52 -13 L-19 15 L17 29 L34 49')
    line(c, crest, linear(c, -40, 0, 22, 34, '#12192b', '#98aebe', '#111624'), 1)
    line(
      c,
      new Path2D('M-39 -52 L-8 -27 L37 -11 L53 1'),
      linear(c, -31, -48, 40, -11, '#210d16', '#fc6b40', '#2c1826', '#bd492e'),
      0.9,
    )
    fill(
      c,
      new Path2D('M-19 15 L17 29 L-8 -27Z'),
      linear(c, -14, 14, 3, -12, '#6f96bf21', '#02020d36'),
    )
    line(c, disk(46), linear(c, -25, 40, 11, -42, '#8a95ab', '#11111a', '#110913', '#ff6632'), 3)
  }
  fill(
    c,
    shell,
    finish(c.createRadialGradient(-6, 8, 31, 0, 0, 50), [
      '#070c1800',
      '#080a1400',
      '#05050a80',
      '#06060ae0',
    ]),
  )
  c.restore()
  hotEdge(c, shell, 1.85, linear(c, -31, 39, 31, -39, ...ember))
}
function blade(c) {
  fill(c, disk(50), '#5909204d')
  line(c, disk(50), '#ff286d91', 1.75)
  for (let j = 0; j < 5; j++) {
    const wing = new Path2D('M0 50 L-29 28 L-21 16 L-24 6 L-14 -9 L8 15 L-8 28 Z')
    fill(c, wing, linear(c, -24, 33, 3, 7, '#fc2067', '#770525', '#25091c'))
    fill(c, new Path2D('M0 50 L-29 28 L-10 28 Z'), '#ff5384')
    hotEdge(c, new Path2D('M-27 28 L0 50 L-8 28'), 3.1, '#ff7da1', cuts)
    c.rotate(TAU / 5)
  }
  fill(c, disk(17), '#130315')
  line(c, disk(15), '#eb1f5a', 2)
}
function arm(c) {
  const shape = new Path2D()
  shape.roundRect(-86, -9, 172, 18, 9)
  fill(
    c,
    shape,
    linear(c, 0, 9, 0, -9, '#c7c9da', '#51576a', '#242539', '#111520', '#080812', '#472334'),
  )
  for (let i = 0; i < 2; i++) {
    const flank = new Path2D('M6 5 L76 1 L68 -8 L14 -8Z')
    fill(c, flank, linear(c, 10, 7, 58, -10, '#626379', '#141728', '#050811'))
    line(c, new Path2D('M7 5 L75 1'), linear(c, 9, 0, 75, 0, '#bad0ea', '#333a4b', '#ff7950'), 0.7)
    hotEdge(c, new Path2D('M68 0 H82'), 1.5, '#ffc09e')
    c.rotate(Math.PI)
  }
  hotEdge(c, shape, 1.15, linear(c, -86, 0, 86, 0, ...ember))
  fill(c, disk(9), linear(c, -6, 6, 6, -6, ...obsidian))
  fill(c, disk(6), '#080811')
  line(c, disk(7), '#778091', 0.62)
}
function sprite(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width * 3
  canvas.height = height * 3
  const c = canvas.getContext('2d')
  c.setTransform(3, 0, 0, 3, canvas.width / 2, canvas.height / 2)
  c.lineCap = c.lineJoin = 'round'
  draw(c)
  return (ctx, scale = 1) =>
    ctx.drawImage(
      canvas,
      (-width * scale) / 2,
      (-height * scale) / 2,
      width * scale,
      height * scale,
    )
}
const coreImage = sprite(144, 144, (c) => lens(c, false))
const sliderImage = sprite(144, 144, (c) => lens(c, true))
const armImage = sprite(196, 42, arm)
const bladeImage = sprite(150, 150, blade)

function rotor(c, o, ring) {
  c.rotate(Math.atan2(o.dy, o.dx))
  for (let side = 0; side < 2; side++) {
    c.rotate(Math.PI)
    for (let i = 0; i < 7; i++) {
      const a = (o.rate > 0 ? -1 : 1) * (0.16 + i * 0.13)
      c.globalAlpha = (7 - i) * 0.045
      ring(0, 0, o.length, '#ff9b76', 0.95, a - 0.066, a + 0.066)
    }
    c.globalAlpha = 1
  }
  c.scale((o.length + o.r) / 86, o.r / 9)
  armImage(c)
}

function slider(c, o, t) {
  const left = o.origin - o.x - o.travel
  const right = left + 2 * o.travel
  const guide = linear(c, left, 0, right, 0, '#ff8e6266', '#ff8e6224', '#ff8e6266')
  c.fillStyle = guide
  c.fillRect(left, -0.6, right - left, 1.2)
  c.fillRect(left, -3, 1, 6)
  c.fillRect(right, -3, 1, 6)
  sliderImage(c, o.r / 50)
  const dir = Math.cos(o.phase + t * o.rate)
  const light = c.createRadialGradient(dir * 20, 0, 0, dir * 20, 0, 11)
  fill(c, disk(o.r), finish(light, ['#ffcca8', '#ff52253a', '#ff522500']))
}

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
      c.rotate(t * 1.86 + o.phase)
      bladeImage(c, r / 50)
    } else if (type === 'rotor') rotor(c, o, ring)
    else {
      if (type === 'slide') slider(c, o, t)
      else {
        c.save()
        c.rotate(0.56 * Math.cos(o.phase + o.x * 0.007))
        coreImage(c, r / 50)
        c.restore()
      }
      // A grazing reflection picks up each particle's own color on close passes.
      for (const [i, p] of g.m.points.entries()) {
        const dx = p.x - x,
          dy = p.y - y
        const d = Math.hypot(dx, dy)
        if (d > r + 84) continue
        const near = 1 - clamp((d - r) / 84)
        c.save()
        c.clip(disk(r - 1))
        c.globalCompositeOperation = 'lighter'
        const u = (r + 2) / d
        halo(dx * u, dy * u, r * 0.95, i, near * near * 0.76)
        c.restore()
      }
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
