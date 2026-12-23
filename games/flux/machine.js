// Graphite panels and the distant shaft are painted once per size.
const TAU = 2 * Math.PI
export function line(c, x, y, X, Y, color, w = 1) {
  c.strokeStyle = color
  c.lineWidth = w
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(X, Y)
  c.stroke()
}
export function disc(c, x, y, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}
export function ring(c, x, y, r, color, w = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke()
}
export function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  disc(c, x, y, r, g)
}
export function gradient(c, x, y, u, v, ...colors) {
  const g = c.createLinearGradient(x, y, u, v)
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
  return g
}
function polygon(c, points, fill) {
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  c.closePath()
  c.fillStyle = fill
  c.fill()
}
function rib(c, x, y, w, h, t, lit) {
  const left = x - w
  const beam = (dx, dy, color, l) => {
    c.beginPath()
    c.moveTo(x + dx, y + dy)
    c.lineTo(x + dx, y + h + dy)
    c.lineTo(left + dx, y + h + t + dy)
    c.lineWidth = l
    c.strokeStyle = color
    c.stroke()
  }
  if (lit) glow(c, x, y + 0.75 * h, 115, '#a476ff42')
  polygon(
    c,
    [
      [left, y],
      [x, y],
      [x, y + h],
      [left, y + h + t],
    ],
    gradient(c, left, y, x, y, '#07070d', '#191a2b', '#3e4057'),
  )
  beam(-2, 0, lit ? '#e1d8ff' : '#7a7b8d', 1)
  beam(-5, -1, '#06070e', 4)
  beam(-11, -2, '#07070d', 6)
  if (lit) {
    beam(-10, -2, '#ad8cfb', 2.2)
    beam(-10, -2, '#f0dbff', 1)
    beam(0, 0, '#b298ee66', 3)
  }
  beam(-16, -7, '#101019', 1)
  for (let j = 0; j < 3; j++)
    line(c, x - 23, y + h - 39 + j * 4, x - 20, y + h - 41 + j * 4, '#89899c', 1)
}

export function background(width, height, scale, home) {
  const bmp = document.createElement('canvas')
  bmp.width = width
  bmp.height = height
  const c = bmp.getContext('2d')
  const w = width / scale,
    h = height / scale,
    center = h * 0.442
  c.scale(scale, scale)
  c.fillStyle = gradient(c, 0, 0, 0, h, '#08080e', '#18182b', '#090910')
  c.fillRect(0, 0, w, h)
  c.translate(w / 2, center)
  glow(c, 0, 0, home ? 365 : 270, home ? '#7255b171' : '#58538142')
  if (home) {
    glow(c, -60, 0, 200, '#455fe84a')
    glow(c, 60, 20, 195, '#a968ff5a')
  }
  for (const k of [-1, 1]) {
    c.save()
    c.scale(k, 1)
    const margin = home ? 104 : 165
    // Distant parallel faces, recessed guide rails and suspended buttresses.
    for (let i = 0; i < 10; i++) {
      const x = margin - 84 + 21 * i
      c.fillStyle = gradient(c, x, 0, x + 16, 0, '#03030d00', '#10122320', '#969ad412')
      c.fillRect(x, -center, 16, h)
    }
    c.fillStyle = gradient(c, margin, 0, margin + 230, 0, '#090a1100', '#04050bbb', '#05050b')
    c.fillRect(margin, -center, w / 2, h)
    c.scale(-1, 1)
    if (home) {
      rib(c, -104, -center, 65, center - 48, 88, false)
      rib(c, -128, -center, 92, center + 31, 116, true)
      rib(c, -165, -center, 145, center + 110, 148, false)
      rib(c, -232, -center, 170, center + 54, 242, true)
      c.scale(1, -1)
      rib(c, -104, -h + center, 80, h - center - 148, 60, false)
      rib(c, -151, -h + center, 105, h - center - 197, 105, true)
      rib(c, -199, -h + center, 120, h - center - 239, 132, false)
    } else {
      rib(c, -205, -center, 78, center + 44, 91, false)
      rib(c, -251, -center, 126, center + 100, 154, true)
    }
    c.restore()
  }
  c.translate(0, -center)
  c.fillStyle = gradient(
    c,
    0,
    0,
    0,
    h,
    '#06070df9',
    '#0c0d1737',
    '#17142700',
    '#0b0b159d',
    '#070710f9',
  )
  c.fillRect(-w / 2, 0, w, h)
  for (const d of [-1, 1]) {
    c.save()
    c.scale(d, 1)
    const start = home ? 180 : 178
    c.fillStyle = gradient(c, start, 0, start + 220, 0, '#05060e00', '#05060e55', '#05060eec')
    c.fillRect(start, 0, w / 2, h)
    c.restore()
  }
  return bmp
}

export function track(c, camera, height) {
  for (const d of [-1, 1]) {
    c.save()
    c.translate(d < 0 ? 360 : 0, 0)
    c.scale(d, 1)
    for (let y = -((camera * 0.38) % 184) - 184; y < height; y += 184) {
      c.fillStyle = '#55587213'
      c.fillRect(28, y, 4, 157)
      c.fillRect(106, y + 41, 0.75, 94)
      line(c, 50, y + 32, 50, y + 64, '#969ac51c', 2)
      line(c, 12, y + 5, 84, y + 5, '#a9c1ff0b')
    }
    c.fillStyle = gradient(c, -52, 0, 13, 0, '#0a0c12', '#292a38', '#14151e', '#505261', '#151521')
    c.fillRect(-52, -1, 64, height + 2)
    line(c, 12, 0, 12, height, '#666777')
    line(c, 6, 0, 6, height, '#02040c', 3)
    for (let y = Math.floor(camera / 90) * 90 - camera; y < height; y += 90) {
      line(c, -50, y, 12, y, '#03040a', 2)
      line(c, -50, y + 2, 12, y + 2, '#747889', 0.6)
      line(c, 6, y + 32, 6, y + 56, '#9699ae', 1)
      line(c, 12, y + 18, 12, y + 22, '#dad4ff', 1.7)
      for (let i = 0; i < 4; i++) line(c, 12, y + 7 + i * 6, 16, y + 7 + i * 6, '#9796b642', 0.8)
    }
    c.restore()
  }
}

const accent = {
  bank: '#e2e3ff',
  mill: '#ff6366',
  glass: '#d7bbff',
  drain: '#80edff',
  grate: '#80edff',
  rail: '#c3c8dd',
  heat: '#ffac58',
  piston: '#ff655f',
  rotor: '#cdacff',
}
function bolt(c, x, r) {
  disc(c, x, 0, r, '#080910')
  ring(c, x, 0, r, '#7e8195', 0.65)
  disc(c, x, 0, r * 0.57, '#45495e')
  line(c, x - r * 0.32, r * 0.21, x + r * 0.32, -r * 0.21, '#0d0f1b', 1)
}
function pane(c, h, r) {
  c.fillStyle = gradient(c, 0, -r, 0, r, '#efeaff', '#7f6dac80', '#9884c93d', '#c3a7f9')
  c.fillRect(-h, -r, h * 2, 2 * r)
  for (let x = -h + 3, i = 1; x < h - 6; x += 21, i++) {
    const t = Math.sin(i * 4.3) * 7
    const z = i % 2 === 0 ? 1 : -1
    polygon(
      c,
      [
        [x, -r],
        [x + t, z],
        [x + 14, r],
        [x + 10, -r],
      ],
      i % 3 === 0 ? '#efdcff65' : '#7359a451',
    )
    line(c, x, -r, x + t, z, '#f8ecff', 1.15)
    line(c, x + t, z, x - 1.2 * t, r, '#ece6ff', 1)
    line(c, x + t, z, x + 10, 3 * z, '#ffffff9d', 0.8)
    line(c, x + 10, 3 * z, x + 14, -r * z, '#edeaffb3', 0.7)
  }
  line(c, -h, -r, h, -r, '#f6eaff', 1.4)
  line(c, -h, r, h, r, '#b094ef', 1)
  glow(c, 0, 0, 39, '#b471ff4c')
}
export function drawBeam(c, m, time) {
  if (m.broken) return
  const { x, y, a, h, r, type } = m,
    color = accent[type]
  c.save()
  c.translate(x, y)
  if (m.motion) {
    if (type === 'rotor') {
      c.setLineDash([1, 6])
      ring(c, 0, 0, h + r, '#bacaea5e')
      c.setLineDash([])
      glow(c, 0, 0, 80, '#0a0818')
    }
  }
  c.rotate(a)
  if (type === 'glass') {
    pane(c, h, r)
    c.restore()
    return
  }
  if (type === 'mill') {
    glow(c, 0, 0, h, '#f723431d')
    line(c, -h, -r, h, -r, '#ff5253', 1)
    line(c, -h, r, h, r, '#ff5253', 1)
    for (let i = 0; i < h / 10; i++) {
      const u = -h + 10 + i * 20
      c.save()
      c.translate(u, 0)
      c.rotate(Math.sin(i * 2) + time * (i % 2 ? 2.6 : -2.6))
      for (let n = 0; n < 7; n++) {
        c.rotate(TAU / 7)
        polygon(
          c,
          [
            [-3, -5],
            [0, -10],
            [4, -5],
          ],
          '#ff6a6b',
        )
      }
      disc(c, 0, 0, 6, '#5f2233')
      ring(c, 0, 0, 5, '#f79d8b')
      disc(c, 1, 0, 2.6, '#160d1a')
      c.restore()
    }
    for (let i = -h + 47; i < h; i += 91) {
      for (let j of [-32, -25]) {
        line(c, i - 5, j, i, j + 4, '#92edff', 1.7)
        line(c, i + 5, j, i, j + 4, '#92edff', 1.7)
      }
    }
    c.restore()
    return
  }
  if (type === 'grate') {
    for (let i = -h + 6; i < h - 1; i += 10) {
      line(c, i, -r, i, r, '#0a1624', 5)
      line(c, i - 1, -r, i - 1, r, color, 1.7)
    }
    line(c, -h, -r, h, -r, '#91dbffaa')
    line(c, -h, r, h, r, '#507b90', 1.4)
    bolt(c, h, 6)
    bolt(c, -h, 6)
    c.restore()
    return
  }
  const strip = (dy, width, shade) => line(c, -h, dy, h, dy, shade, width)
  c.lineCap = 'round'
  strip(4, 2 * r + 5, '#0607118c')
  strip(2, 2 * r + 1, '#01030b')
  strip(
    0,
    r * 2,
    gradient(c, 0, -r, 0, r, '#adafc0', '#4a4d5f', '#313341', '#242631', '#141525', '#545569'),
  )
  strip(-r + 2, 1.15, '#e1e3f788')
  strip(r - 2, 0.6, '#080915')
  if (type === 'heat' || type === 'piston') {
    strip(0, r, '#211722')
    for (let i = -h + 7; i < h - 6; i += 8) {
      line(c, i - 2, 3, i + 2, -3, color, 2.7)
    }
    strip(-r + 1, 2, color)
    glow(c, 0, 0, h * 0.92, color + '16')
    if (type === 'piston') {
      for (const d of [-1, 1]) {
        disc(c, h * d, 0, 11, '#1e1520')
        ring(c, h * d, 0, 10, color, 1.8)
        glow(c, h * d, 0, 26, color + '66')
      }
    }
  } else {
    strip(0, r * 0.8, '#0a0d19')
    strip(-1, 0.8, '#4b4b5e')
    for (let i = -h + 10; i < h - 9; i += 15) line(c, i, 1, i + 1, -1, '#626377')
    if (type === 'drain') {
      strip(0, 2, color)
      strip(-r + 1, 1.6, color)
    }
  }
  for (const d of [-1, 1]) {
    const u = d * h
    bolt(c, u, r * 0.78)
    if (type !== 'rail' && type !== 'bank') {
      glow(c, u, 0, 20, color + '4d')
      disc(c, u, 0, 2.55, color)
    }
  }
  if (type === 'rotor') {
    bolt(c, 0, 15)
    ring(c, 0, 0, 10, color, 1.45)
    line(c, -6, 0, 6, 0, color, 2)
  }
  if (type === 'heat') strip(-r, 1 + Math.sin(time * 5) * 0.55, '#fff4bb')
  c.restore()
}
