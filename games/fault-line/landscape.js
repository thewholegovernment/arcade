// World-space orthographic scenery. The terrain profile is the physics cut
// at z=0. Distant ridges and foreground trees are outside the cutting plane.
export function paint(c) {
  function poly(color, ...p) {
    c.fillStyle = color
    c.beginPath()
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
    c.closePath()
    c.fill()
  }
  function box(color, x, y, w, h) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function line(color, width, ...p) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
    c.stroke()
  }
  function gradient(lo, hi, ...colors) {
    const g = c.createLinearGradient(0, lo, 0, hi)
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
    return g
  }
  function oval(color, x, y, w, h) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.fill()
  }
  return { poly, box, line, gradient, oval }
}
export function landscape(c, level) {
  const { poly, box, line, gradient, oval } = paint(c)
  const mountain = level.environment === 'alpine',
    farm = level.environment === 'farm'
  const horizon = mountain ? 32 : farm ? 12 : 14,
    unit = mountain ? 2 : 1
  let seed = 47232
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (a) => a[Math.floor(random() * a.length)]
  function rock(x, y, w, h, palette) {
    const ring = []
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        r = 0.8 + 0.3 * random()
      ring.push([x + w * r * Math.cos(a), y + h * r * Math.sin(a)])
    }
    for (let i = 0; i < 8; i++)
      poly(
        palette[[2, 0, 0, 1, 1, 3, 3, 2][i]],
        x - w * 0.16,
        y + h * 0.26,
        ...ring[i],
        ...ring[(i + 1) % 8],
      )
  }
  function pine(x, y, h, p = ['#244d46', '#3a6650', '#56855a']) {
    box('#513f33', x - h * 0.025, y, h * 0.05, h * 0.68)
    for (let i = 0; i < 4; i++) {
      const v = y + h * (0.12 + i * 0.153),
        w = h * (0.217 - i * 0.032),
        tip = v + h * 0.415
      poly(p[0], x - w, v, x + w, v + h * 0.02, x, tip)
      poly(p[1], x - w, v, x + w * 0.16, v + h * 0.05, x, tip)
      poly(p[2], x - w, v, x - w * 0.46, v + h * 0.13, x, tip)
    }
  }
  function tree(x, y, h) {
    const p = farm
      ? pick([
          ['#c0c962', '#8fa849', '#648237', '#4c6b35'],
          ['#e8da71', '#b8bd48', '#8f9e36', '#61742b'],
        ])
      : pick([
          ['#ffb653', '#ed7435', '#cf4925', '#963825'],
          ['#ffc564', '#f19535', '#d26425', '#a74a29'],
          ['#ffe096', '#faba42', '#dc922d', '#ad5421'],
          ['#ff8a47', '#d64629', '#af3928', '#802f24'],
        ])
    poly('#5b4030', x - h * 0.044, y, x + h * 0.045, y, x, y + h * 0.9)
    for (const i of [-1, 1])
      line('#684232', 0.028 * h, x, y + h * 0.2, x + i * h * 0.196, y + h * 0.55)
    for (const [dx, dy, r] of [
      [0.04, 0.54, 0.34],
      [0.22, 0.53, 0.2],
      [-0.19, 0.57, 0.23],
      [0.06, 0.76, 0.24],
      [-0.1, 0.79, 0.18],
    ])
      rock(x + h * dx, y + h * dy, h * r, h * r * 0.98, p)
  }
  box(
    gradient(
      horizon,
      horizon + 16 * unit,
      mountain ? '#f3f5e5' : '#fff0c7',
      farm ? '#9ed9eb' : '#afdae8',
      '#6cb6d8',
    ),
    -500,
    -500,
    1000,
    1000,
  )
  for (let i = 0; i < 19; i++) {
    const x = random() * 140 - 70,
      y = horizon + unit * (random() * 16 + 5)
    poly(
      '#fffeef85',
      x - 4 * unit,
      y,
      x - 1.6 * unit,
      y + 0.31 * unit,
      x,
      y + 1.1 * unit,
      x + 1.4 * unit,
      y + 0.42 * unit,
      x + 3 * unit,
      y + 0.29 * unit,
      x + 5 * unit,
      y,
    )
  }
  for (let i = 0; i < 4; i++) {
    const top = horizon + (3 - i) * unit * 1.8
    const p = []
    for (let x = -180; x <= 181; x += 1.4 * unit)
      p.push(
        x,
        top +
          unit *
            (Math.sin((x * 0.22) / unit + i * 5) * 1.2 +
              Math.sin((x * 0.54) / unit) * 0.54 +
              random() * 0.47),
      )
    poly(
      (farm
        ? ['#c7d4b7', '#abbd97', '#92ac77', '#87a15d']
        : ['#bdcfd0', '#98b9ba', '#82a2a1', '#6d908b'])[i],
      -180,
      -100,
      ...p,
      180,
      -100,
    )
  }
  if (mountain) {
    for (const [x, y, w] of [
      [-49, 56, 29],
      [-26, 48, 24],
      [9, 53, 37],
      [33, 46, 20],
      [54, 55, 32],
    ]) {
      const base = 23
      poly('#83a0b6', x - w, base, x, y, x + w, base)
      for (let j = 0; j < 16; j++) {
        const a = x - w + (w * j) / 8,
          b = a + w / 8 + 0.12
        const side = j < 8
        const q = 0.14 + random() * 0.3
        poly(
          pick(side ? ['#b4cad5', '#9db8c7', '#acc2cf'] : ['#748fa8', '#8ba6bb', '#67849d']),
          a,
          base,
          b,
          base,
          x,
          y,
        )
        poly(
          side ? '#fffdf2' : '#d8e7ef',
          x,
          y,
          x + (a - x) * q,
          y - (y - base) * q,
          x + (b - x) * 0.24,
          y - (y - base) * 0.24,
        )
      }
    }
    box(gradient(22, 42, '#c5d9e2', '#c5d9e200'), -180, 22, 360, 20)
  }
  for (let i = 0; i < 3; i++) {
    const p = []
    for (let x = -150; x < 151; x += 0.63 * unit) {
      const y =
        horizon -
        (i + 1) * 1.9 * unit +
        unit * (Math.sin((x * 0.27) / unit + i) * 1.7 + random() * 0.4)
      p.push(x, y)
    }
    poly(
      (farm ? ['#bfc761', '#dfbf63', '#9cb655'] : ['#739692', '#517875', '#315955'])[i],
      -150,
      -100,
      ...p,
      151,
      -100,
    )
    for (let j = 0; j < p.length; j += 2) {
      const x = p[j],
        y = p[j + 1],
        h = unit * (0.8 + random() * 2.2)
      if (farm && random() > 0.18) continue
      if (!mountain && random() < 0.47) tree(x, y, h)
      else pine(x, y, h, ['#45685c', '#587867', '#819064'])
    }
    box(['#ffeedf6b', '#f8f1e545', '#fff6d927'][i], -180, -70, 360, horizon + 3 * unit)
  }
  if (farm) {
    box(gradient(-15, 6, '#70964a', '#aac252', '#ced873'), -180, -180, 360, 186)
    poly('#eaca8a', -22, -20, -8, -1, 7, 3, 10, 6, 11, 6, 9, 3, -3, -1, -14, -20)
    poly('#77bcb5', -23, -20, -32, -2, -13, 4, -7, 5, -9, 5, -18, 4, -39, -2, -31, -20)
    // Barn, gable and board-and-batten doors
    box('#ad4430', 8, 5, 5.2, 2.5)
    for (let i = 0; i < 30; i++) box('#833e2e', 8 + i * 0.17, 5, 0.034, 2.5)
    poly('#78382c', 13.2, 5, 15, 5.4, 15, 7.9, 14, 9.1, 13.2, 7.5)
    poly('#4a5553', 7.65, 7.38, 13.38, 7.38, 14.22, 9.2, 8.65, 9.2)
    line('#ffedc7', 0.12, 7.7, 7.4, 13.3, 7.4, 14.2, 9.2, 15.22, 7.7)
    box('#f8e0b5', 9.6, 5, 1.8, 2)
    box('#733627', 9.72, 5, 1.56, 1.88)
    for (let i = 0; i < 2; i++) line('#fff1ca', 0.1, 9.7 + i * 1.6, 5, 11.3 - i * 1.6, 6.9)
    poly('#f6dfac', -13, 6, -10, 6, -10.8, 12, -12.2, 12)
    poly('#ceb780', -13, 6, -12, 6, -11.5, 12, -12.2, 12)
    poly('#904631', -12.6, 11.8, -10.4, 11.8, -11.5, 13)
    box('#714b32', -11.9, 6, 0.8, 1.5)
    for (let i = 0; i < 90; i++) {
      const x = random() * 90 - 45,
        y = random() * 9 - 4
      if (Math.abs(x) < (y > 2 ? 16 : 18)) continue
      oval('#43602c5e', x + 0.52, y, 1.25, 0.25)
      tree(x, y, random() * 5 + 2)
    }
    for (let i = -33; i < 34; i++) {
      if (Math.abs(i) < 4) continue
      const x = i * 2
      box('#725032', x, 1, 0.16, 1.5)
      for (let j = 0; j < 2; j++) box('#a77a4a', x, 1.5 + 0.55 * j, 2.1, 0.14)
    }
    for (const x of [-16, 16]) tree(x, -0.8, 7)
    poly('#38502445', -5, 0, 5, 0, 13, -3.7, 6, -3.7)
    for (let j = 0; j < 4; j++) line('#38502446', 0.17, -4 + j * 2, 0, 7 + j, -3.7)
    oval('#62723960', 1, -0.25, 7, 1)
    for (let i = 0; i < 1000; i++)
      box(
        pick(['#fff4c489', '#4f67255a', '#f4b438']),
        random() * 78 - 39,
        -random() * 12,
        0.12,
        0.048,
      )
  } else {
    const water = mountain ? 3 : 0
    box(
      gradient(-19, horizon, '#348995', '#65b8bf', '#bfd6bd'),
      -160,
      -200,
      320,
      200 + horizon - 5 * unit,
    )
    for (let i = 0; i < 670; i++)
      box(
        pick(['#ffffff42', '#32654e30', '#ffd99440']),
        water + random() * 31 - 16,
        random() * 29 - 20,
        0.18 + random() * 1.4,
        0.015 + random() * 0.07,
      )
    // Terraces taper to the far river bend. Reflected colour sits below the bank.
    if (!mountain) {
      for (const side of [-1, 1]) {
        c.save()
        c.scale(side, 1)
        poly('#827253', 1.5, 9, 6, 7, 8, 4, 15, 2, 42, 2, 42, 11, 1.5, 11)
        poly('#afb05e', 2, 9, 6.5, 7, 8.5, 4.6, 15, 2.5, 42, 2, 42, 11, 2, 11)
        for (let i = 0; i < 100; i++) {
          const x = random() * 16 + 2,
            y = Math.max(2, 9.5 - x * 0.54)
          rock(x, y + 0.07, random() * 0.67, 0.36, ['#b7b779', '#ae8759', '#8a7553', '#675c47'])
          box('#8c5a3854', x, y - 0.56 - random() * 2, 0.64, 0.14)
          box('#ffdc9059', x - 0.6, y - random() * 3, 0.7, 0.043)
        }
        c.restore()
      }
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 125; i++) {
        const x = side * (5 * unit + random() * 69),
          y = random() * unit * 5 + unit * 3
        if (mountain) continue
        const bank = Math.max(2.6, 10 - Math.abs(x) * 0.5) + random() * 2
        if (random() < 0.23) pine(x, bank, 2 + random() * 6)
        else tree(x, bank, 2 + random() * 5)
      }
    }
    if (!mountain) box(gradient(0, 15, '#fff9db00', '#fff4cf5c', '#ffe2b351'), -150, 0, 300, 15)
    if (mountain) {
      poly('#597785', -65, -16, -60, 36, -33, 32, -18, 22, -6, 17, -2, -4)
      poly('#647b84', 65, -16, 60, 40, 28, 29, 12, 22, 5, 18, 4, -4)
      for (let j = 0; j < 60; j++) {
        const x = (j % 2 ? 1 : -1) * (8 + random() * 25)
        rock(x, 14 + (Math.abs(x) - 8) * 0.4 - random() * 8, 2, 3, [
          '#9fafaf',
          '#738993',
          '#586f78',
          '#415d68',
        ])
      }
      poly('#7e929d', -6, 17, 1, 18, 4, 12, 7, -6, -6, -6)
      poly('#a3bac1', -2.8, 17, 1, 18, -1, 1, -3, 0)
      for (let i = 0; i < 165; i++) {
        const x = (i % 2 ? 1 : -1) * (6 + random() * 50)
        const y = 16 + (Math.abs(x) - 6) * 0.4 + random() * 1.5
        pine(x, y, random() * 6 + 2)
      }
      box(gradient(0, 32, '#cbebeb55', '#dce5fb6b', '#e4f1ff22'), -150, 0, 300, 32)
      poly(gradient(-11, 1, '#33838d', '#6cc3c0'), -16, -25, -3, 1, 7, 1, 18, -25)
      for (let i = 0; i < 62; i++)
        box('#e5fbff77', random() * 10 - 3, 1 - random() * 8, random(), 0.05)
      oval('#eeffff98', -2.7, 1, 2, 0.34)
      for (let i = 0; i < 8; i++) box('#d9fcff65', -3.4 + i * 0.18, 1, 0.18, 16 + random() * 0.45)
    }
    const stone = mountain
      ? ['#b0b6b9', '#8c969e', '#727985', '#5b6473']
      : ['#a2a455', '#968373', '#796655', '#54533d']
    const terrain = level.terrain
    for (let i = 1; i < terrain.length; i++) {
      const [x, y] = terrain[i - 1],
        [u, v] = terrain[i]
      if (y < 0 && v < 0) continue
      const left = y >= 0 ? x : x + ((u - x) * y) / (y - v),
        right = v >= 0 ? u : u + ((x - u) * v) / (v - y)
      const a = Math.max(0, y),
        b = Math.max(0, v)
      if (left === right) continue
      const deep = mountain ? 22 : 7
      poly(
        gradient(-deep, Math.max(a, b), stone[3], stone[1]),
        left,
        a,
        right,
        b,
        right,
        -150,
        left,
        -150,
      )
      for (let j = 0; j < Math.max(6, ((right - left) / unit) * 5); j++) {
        const t = random(),
          px = left + (right - left) * t,
          py = a + (b - a) * t
        const w = unit * (0.35 + random()),
          h = unit * (0.25 + random() * (mountain ? 2 : 0.55))
        rock(px, py - h - random() * deep, w, h, stone)
      }
      line(mountain ? '#c1c0b2' : '#b6a761', unit * 0.17, left, a, right, b)
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 55; i++) {
        const x = side * ((mountain ? 44 : 17) + random() * 50)
        const y = mountain ? 36 : 8
        if (mountain || random() < 0.28) pine(x, y + 1, random() * 11 + 4)
        else tree(x, y + 1, random() * 7 + 3)
      }
      c.save()
      c.scale(side, 1)
      if (mountain) {
        box('#4f5961', 42, 35.6, 37, 0.62)
        for (let j = 0; j < 18; j++) box('#67492e', 42 + j * 0.76, 35.6, 0.44, 1.3)
        box('#c7bdab', 42, 36.4, 33, 0.18)
        // Projected tunnel entrance, beyond the fixed bearing.
        poly('#77828e', 47, 35.5, 47, 40, 51, 44, 58, 46, 76, 44, 76, 35.5)
        poly('#b5bab8', 47, 40, 51, 44, 58, 46, 52, 42)
        poly('#576271', 52, 42, 58, 46, 67, 41, 61, 39)
        box('#373f47', 47, 35.65, 2.5, 3.7)
        line('#bbb5a5', 0.57, 47, 39.35, 49.5, 39.35, 49.5, 35.65)
      } else {
        box('#dbbb83', 16, 7.58, 76, 0.92)
        for (let i = 0; i < 22; i++) box('#bd8856', 16 + i * 2, 7.9, 0.18, 1)
        box('#905c35', 16, 8.64, 46, 0.15)
      }
      c.restore()
    }
    if (mountain) {
      for (const side of [-1, 1]) {
        c.save()
        c.scale(side, 1)
        for (let i = 0; i < 50; i++) {
          const x = 20 + random() * 60,
            y = Math.min(27, (x - 20) * 0.65) - random() * 12 - 4
          pine(x, y, 4 + random() * 10, ['#173d3c', '#2f5b4c', '#487653'])
        }
        c.restore()
      }
    } else {
      for (const side of [-1, 1]) {
        c.save()
        c.scale(side, 1)
        for (let i = 0; i < 65; i++) {
          const x = 10 + random() * 12,
            y = -random() * 6.5
          rock(x, y, 0.35 + random(), 0.24 + random() * 0.5, [
            '#a4b462',
            '#828353',
            '#705a50',
            '#514739',
          ])
          box('#c1fcf975', x - 0.5, y - 0.6, 1, 0.05)
        }
        for (let i = 0; i < 25; i++) tree(16 + random() * 25, -random() * 9 - 3, 2 + random() * 5)
        c.restore()
      }
    }
    if (!mountain)
      for (let i = 0; i < 300; i++)
        box(pick(['#fdac36', '#e86f29', '#f5d77b']), random() * 42 - 21, -random() * 10, 0.1, 0.045)
  }
  for (const f of level.foundations) {
    const { x, y, width: w, height: h } = f,
      l = x - w / 2,
      top = y + h / 2
    const rows = Math.ceil(h / 0.5),
      dh = h / rows
    oval('#332e283f', x + 0.3, top - h, w, 0.42)
    box('#5c564e', l, top - h - 0.39, w, h)
    for (let i = 0; i < rows; i++) {
      const yy = top - 0.39 - (i + 1) * dh
      const split = w * (i % 2 ? 0.65 : 0.35)
      for (const [dx, dw] of [
        [0, split],
        [split, w - split],
      ]) {
        box(pick(['#bda88d', '#a79884', '#968677', '#af9c82']), l + dx, yy, dw - 0.03, dh - 0.024)
        box('#ffe5ba70', l + dx, yy + dh - 0.07, dw - 0.03, 0.045)
      }
    }
    box('#dfcbae', l - 0.09, top - 0.36, w + 0.18, 0.74)
    box('#897763', l - 0.09, top - 0.52, w + 0.18, 0.19)
  }
}
export function weather(c, level, t) {
  const { box, poly, oval } = paint(c)
  if (level.environment === 'farm') {
    c.save()
    c.translate(-11.5, 11.72)
    c.rotate(t * 0.42 + 0.45)
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      box('#634433', 0, 0, 3.66, 0.096)
      poly('#fff1cd', 0.77, 0.1, 3.64, 0.1, 3.64, 0.7, 0.77, 0.32)
      for (let j = 1; j < 4; j += 0.35) box('#65432088', j, 0.1, 0.036, j * 0.15)
    }
    oval('#70402d', 0, 0, 0.25, 0.25)
    c.restore()
  } else {
    const mountain = level.environment === 'alpine'
    for (let i = 0; i < 54; i++) {
      const x = Math.sin(i * 84.2) * (mountain ? 3 : 9) + (mountain ? 3 : 0)
      const y = 5 - ((i * 2.74 + t * 0.81) % 17)
      box('#efffff77', x, y, 0.4 + 0.17 * (i % 4), 0.048)
      if (mountain)
        box('#f6ffff70', -3.4 + (i % 8) * 0.18, 16 - ((t * 8 + i * 7.6) % 15), 0.12, 1.2)
      else if (i < 15)
        box('#f9a643bf', x * 2 + Math.sin(i + t), 15 - ((i * 3.7 + t) % 15), 0.15, 0.07)
    }
  }
}
export function trim(c, bodies, stress) {
  const { box, poly, oval, line } = paint(c)
  for (const b of bodies) {
    if (b.removed || !(b.roof || b.group === 'road' || b.ladder || b.reservoir)) continue
    c.save()
    c.translate(b.x, b.y)
    c.rotate(b.a)
    const x = b.length / 2
    if (stress && !b.reservoir) c.globalAlpha = 0.42
    if (b.ladder) {
      for (const d of [-0.53, -1.05]) box('#564329', -x, d, b.length, 0.1)
      for (let i = -x; i < x; i += 0.36) box('#b38b56', i, -1, 0.077, 0.53)
    } else if (b.roof) {
      box('#562d27', -x, 0.1, b.length, 1.92)
      box('#8e3f2d', -x, 0.16, b.length, 0.55)
      for (let i = -x; i < x; i += 0.19) box('#bc6340', i, 0.17, 0.14, 0.54)
      box('#4b4546', -x, 0.69, b.length, 1.34)
      for (let i = -x; i < x; i += 0.48) {
        box('#676260', i, 0.7, 0.44, 1.28)
        box('#b2a392', i, 0.7, 0.035, 1.31)
      }
      box('#dcb384', -x, 1.98, b.length, 0.09)
      box('#ffc985', -x, 0.66, b.length, 0.07)
    } else if (b.group === 'road') {
      for (let i = -x; i < x; i += 0.24) box('#b5824f', i, 0.03, 0.2, 0.41)
      for (let i = -x; i < x; i += 0.8) box('#78442b', i, 0.15, 0.1, 0.73)
      box('#955036', -x, 0.83, b.length, 0.11)
      box('#f2b876', -x, 0.93, b.length, 0.05)
    } else {
      box('#67462e', -3.6, -3.2, 7.2, 0.26)
      box('#bd874a', -3.6, -3.03, 7.2, 0.16)
      for (let j = 0; j < 32; j++) {
        const x1 = -3 * Math.cos((j * Math.PI) / 32),
          x2 = -3 * Math.cos(((j + 1) * Math.PI) / 32)
        const y = -2.53 - 0.48 * Math.sin((j * Math.PI) / 32)
        const wood = [
          '#90552d',
          '#c88542',
          '#ecad61',
          '#da9248',
          '#c07b3c',
          '#a56231',
          '#824027',
          '#67371f',
        ]
        box(wood[Math.floor(j / 4)], x1, y, x2 - x1 + 0.03, 2.95 - y)
        box('#572c1e80', x1, y, 0.026, 2.95 - y)
      }
      for (const h of [-2.35, -1.54, -0.42, 0.74, 1.76, 2.59]) {
        c.beginPath()
        c.ellipse(0, h, 3, 0.47, 0, Math.PI, 2 * Math.PI)
        c.strokeStyle = '#393d39'
        c.lineWidth = 0.16
        c.stroke()
        c.translate(0, 0.08)
        c.strokeStyle = '#fff5cc88'
        c.lineWidth = 0.036
        c.stroke()
        c.translate(0, -0.08)
      }
      oval('#432e23', 0, 2.98, 3.44, 0.65)
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 24,
          d = a + Math.PI / 24
        poly(
          ['#808e85', '#6a7977', '#55676a', '#3d5155', '#35454c', '#283e42'][Math.floor(i / 4)],
          0,
          4.66,
          -3.5 * Math.cos(a),
          3 - 0.6 * Math.sin(a),
          -3.5 * Math.cos(d),
          3 - 0.6 * Math.sin(d),
        )
        line('#bfcbb780', 0.028, 0, 4.66, -3.5 * Math.cos(a), 3 - 0.6 * Math.sin(a))
      }
      box('#384340', -0.1, 4.6, 0.2, 0.36)
      oval('#e4b468', 0, 4.98, 0.13, 0.12)
    }
    c.restore()
  }
}
