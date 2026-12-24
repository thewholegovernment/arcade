// Static, orthographically projected plates for the inhabited districts.
// Each street, yard or garden crosses the collision plane at y=0. Distances
// in front of it project below that line. Only water highlights animate.
import { paint } from './landscape.js'

function palette(c) {
  const p = paint(c)
  let seed = 51943
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function pick(colors) {
    return colors[Math.floor(rand() * colors.length)]
  }
  return { ...p, rand, pick }
}

function sky(p, h, colors) {
  const { box, poly, gradient, rand } = p
  box(gradient(3, h, ...colors), -500, -500, 1000, 1000)
  for (let i = 0; i < 32; i++) {
    const x = rand() * 130 - 65 + (h - 23) * 0.87,
      y = h * (0.42 + rand() * 0.66),
      s = rand() * 1.15 + 0.3
    if (i % 3 === 2) continue
    poly(
      '#fff9e693',
      x - 4 * s,
      y,
      x - s,
      y + 0.27 * s,
      x,
      y + 0.94 * s,
      x + 0.87 * s,
      y + 0.65 * s,
      x + 1.4 * s,
      y + 0.31 * s,
      x + 5 * s,
      y,
    )
    poly('#fffaef5c', x - 5 * s, y - 0.11, x + s, y + 0.26 * s, x + 3 * s, y - 0.13)
  }
}

function crown(p, x, y, w, h, tints) {
  const { poly } = p
  const [light, mid, dark, shade] = tints
  poly(
    dark,
    x - w,
    y,
    x - 0.65 * w,
    y + 0.7 * h,
    x + 0.18 * w,
    y + h,
    x + 0.81 * w,
    y + 0.58 * h,
    x + w,
    y - 0.2 * h,
    x + 0.42 * w,
    y - 0.85 * h,
    x - 0.63 * w,
    y - 0.75 * h,
  )
  poly(
    mid,
    x - w,
    y,
    x - 0.65 * w,
    y + 0.7 * h,
    x + 0.18 * w,
    y + h,
    x + 0.81 * w,
    y + 0.58 * h,
    x + 0.12 * w,
    y - 0.26 * h,
  )
  poly(light, x - w, y, x - 0.65 * w, y + 0.7 * h, x + 0.18 * w, y + h, x - 0.28 * w, y + 0.21 * h)
  poly(
    shade,
    x + 0.1 * w,
    y - 0.26 * h,
    x + w,
    y - 0.2 * h,
    x + 0.42 * w,
    y - 0.85 * h,
    x - 0.63 * w,
    y - 0.75 * h,
  )
}

const leafColors = [
  ['#bbca57', '#88a848', '#5c873e', '#47693b'],
  ['#9db65b', '#649646', '#477144', '#34593c'],
  ['#d1cf68', '#9bb64d', '#679443', '#516f38'],
]

function tree(p, x, y, h) {
  const { poly, oval, line, pick } = p
  oval('#283b4436', x + 0.28 * h, y - 0.08 * h, 0.54 * h, 0.09 * h)
  poly(
    '#563e34',
    x - h * 0.06,
    y,
    x + 0.05 * h,
    y,
    x + 0.022 * h,
    y + 0.55 * h,
    x - 0.01 * h,
    y + 0.63 * h,
  )
  line('#886344', h * 0.023, x - 0.035 * h, y, x, y + 0.32 * h, x - 0.17 * h, y + 0.55 * h)
  line('#563e34', h * 0.03, x, y + 0.24 * h, x + 0.2 * h, y + 0.6 * h)
  for (const [a, b, r] of [
    [0.16, 0.54, 0.25],
    [-0.17, 0.54, 0.27],
    [0.22, 0.68, 0.2],
    [0.01, 0.79, 0.26],
    [-0.25, 0.7, 0.15],
    [-0.04, 0.56, 0.17],
  ])
    crown(p, x + a * h, y + b * h, h * r, h * r * 0.83, pick(leafColors))
}

function hedge(p, x, y, w, h) {
  const { box, poly } = p
  box('#476e36', x, y, w, h)
  box('#324e35', x, y, w, 0.12)
  poly('#88ac44', x, y + h, x + 0.32, y + h + 0.24, x + w + 0.32, y + h + 0.24, x + w, y + h)
  poly('#334f32', x + w, y, x + w + 0.32, y + 0.24, x + w + 0.32, y + h + 0.24, x + w, y + h)
  for (let j = 0.25; j < w; j += 0.58) box('#90a83b', x + j, y + h - 0.08, 0.19, 0.09)
}

const pondX = 18.5,
  pondY = -2
function manor(p) {
  const { box, gradient, poly, oval, rand, pick, line } = p
  sky(p, 23, ['#ffe5a9', '#ffebce', '#8ed4de', '#5ab0d6'])
  // A patchwork of fields and winding chalk lanes behind the park.
  for (let j = 0; j < 4; j++) {
    const strip = []
    for (let x = -80; x <= 80; x += 2)
      strip.push(
        x,
        13 - j * 1.9 + 1.22 * Math.sin(0.26 * x + j) + 0.48 * Math.cos(0.74 * x) + rand() * 0.32,
      )
    poly(['#a2bdb0', '#91afa0', '#90b079', '#b9c65d'][j], -80, 0, ...strip, 80, 0)
  }
  poly('#eddb82', -32, 6, -22, 8.3, -16, 8, -7, 9, -1, 8, -16, 4)
  poly('#f1deaa', -22, 3, -26, 5, -21, 7, -24, 8, -20, 7, -25, 5, -20, 3)
  for (let i = 0; i < 108; i++) {
    const x = rand() * 90 - 45
    crown(p, x, 6 + 0.84 * Math.cos(0.25 * x), 0.84 + rand(), 0.7 + rand(), [
      '#a7be60',
      '#8fa755',
      '#869e4f',
      '#778e47',
    ])
  }
  box(gradient(-12, 6, '#60893c', '#93b94c', '#bdcf68'), -500, -500, 1000, 506)
  for (let i = 0; i < 15; i++) box('#ffed8d17', -100, 5 - i * 0.93, 200, 0.45)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) tree(p, side * (22 + rand() * 28), 3.5 + rand(), 3 + rand() * 4)
    tree(p, side * 20, 2, side < 0 ? 10.6 : 9)
    tree(p, side * 26, 1, side < 0 ? 7 : 12)
  }
  // Coping, dressed wall, rusticated gateposts and carved ball finials.
  box('#867b5d', -80, 1.05, 160, 1.03)
  box('#e1d5a5', -80, 2.06, 160, 0.16)
  box('#6b714a', -80, 1.05, 160, 0.13)
  for (let x = -49; x <= 49; x += 7) {
    box('#b8a57d', x, 1, 0.72, 1.58)
    box('#867453', x + 0.5, 1, 0.22, 1.58)
    box('#f6dfae', x - 0.12, 2.5, 0.96, 0.16)
    oval('#d7c490', x + 0.36, 2.89, 0.26, 0.26)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = side * (18.5 + i * 2.4)
      box('#81734d', x, 0.22, 0.22, 2.6)
      crown(p, x, 2.65, 0.95, 1.78, ['#99af45', '#688939', '#516e36', '#335834'])
    }
  }
  // Paths meet the hall entrance. Keep the planting clear of the physical sill.
  poly('#efe0bc', -24, -19, -6, 0.45, -3, 0.45, -13, -19)
  poly('#c1ae8d', -24, -19, -6, 0.45, -5.8, 0.45, -23, -19)
  for (let i = 1; i <= 10; i++) line('#d3c3a1', 0.044, -5.7 - i, -i, -3 - 0.5 * i, -i)
  box('#dcca9b', -85, -0.93, 170, 0.5)
  for (let x = -51; x < 46; x += 1.2) box('#a89c755c', x, -0.92, 0.038, 0.45)
  for (const x of [-33, 25]) {
    hedge(p, x, 0, 13, 0.72)
  }
  for (const x of [-31, -17, 3, 23]) {
    hedge(p, x, -2.65, 8, 0.68)
    oval('#6c7435', x + 4, -2.8, 4.2, 0.46)
    for (let i = 0; i < 47; i++) {
      const a = x + rand() * 8,
        b = -2.86 + rand() * 0.47
      oval('#496c33', a, b, 0.26, 0.16)
      oval(pick(['#fff6cf', '#ee6c70', '#c3435f', '#dfb2ed']), a, b + 0.09, 0.105, 0.108)
    }
  }
  for (const [size, color] of [
    [1.1, '#777d4f'],
    [1.06, '#e9daae'],
    [1, '#527d65'],
    [0.92, '#489694'],
    [0.83, '#71bbb1'],
  ])
    oval(color, pondX, pondY, 3.55 * size, 1.13 * size)
  for (let i = 0; i < 22; i++) {
    const a = rand() * Math.PI * 2
    const x = pondX + 2.72 * Math.cos(a),
      y = pondY + 0.72 * Math.sin(a)
    oval('#668c42', x, y, 0.16, 0.066)
    if (i % 4 === 0) oval('#fff4de', x, y + 0.04, 0.096, 0.055)
  }
  for (const x of [-25, -20, 23, 29]) tree(p, x, -4.5, 4.7 + rand() * 2)
  for (const x of [-17.6, -7.7, 2.4, 11.7]) {
    box('#847347', x - 0.32, -2.94, 0.64, 0.37)
    poly('#d6c495', x - 0.2, -2.6, x - 0.44, -2.04, x + 0.44, -2.04, x + 0.2, -2.6)
    crown(p, x, -1.82, 0.49, 0.5, ['#adbb51', '#6d9232', '#527338', '#395d35'])
  }
}

function stack(p, x, y, h, w, shade) {
  const { poly, box } = p
  poly(shade, x - w, y, x + w, y, x + w * 0.61, y + h, x - 0.61 * w, y + h)
  poly('#572f393d', x, y, x + w, y, x + w * 0.61, y + h, x + 0.12 * w, y + h)
  box(shade, x - 0.8 * w, y + h - 0.21, 1.6 * w, 0.34)
  for (let j = 0; j < 5; j++) box('#46293644', x - 0.87 * w, y + h - j * 1.44 - 1, 1.74 * w, 0.11)
  for (const j of [0.75, 1.35]) box('#fbdcbc8c', x - 0.67 * w, y + h - j, 1.34 * w, 0.24)
}

function works(p) {
  const { box, poly, line, gradient, oval, rand, pick } = p
  sky(p, 20, ['#efd6b8', '#febd89', '#c6bdaf', '#859cad'])
  for (let i = 0; i < 24; i++) {
    const x = rand() * 100 - 50
    stack(p, x, 5, 4 + rand() * 6, 0.65, '#a49891')
  }
  for (let x = -70; x <= 70; x += 8) {
    const y = 6 + rand() * 2
    box('#857f80', x, 4, 8, y - 4)
    poly('#666b77', x - 0.16, y, x + 4, y + 2, x + 8.16, y)
    for (let j = 0; j < 8; j++) box('#ad9d90', x + 0.34 + j, y - 1.36, 0.59, 1.15)
  }
  stack(p, -20.8, 4, 12, 0.71, '#956354')
  stack(p, -23.5, 4, 9.5, 0.71, '#9a6e5d')
  stack(p, 23.2, 4, 11, 0.77, '#865349')
  // Elevated pipes lead to a framed gasometer across the cut.
  const iron = '#675961'
  for (const x of [15.8, 17.6, 19.4, 21.2]) box(iron, x, 6, 0.15, 6.65)
  for (const y of [9.3, 11.1, 12.57]) box(iron, 15.7, y, 5.75, 0.12)
  for (let i = 0; i < 3; i++) {
    const x = 15.8 + i * 1.8
    for (const y of [9.3, 11.1]) {
      line(iron, 0.052, x, y, x + 1.8, y + 1.5)
      line(iron, 0.052, x + 1.8, y, x, y + 1.5)
    }
  }
  for (let i = 0; i < 10; i++) box(pick(['#655d65', '#7e7171']), 16 + i * 0.52, 6, 0.52, 4.62)
  oval('#978375', 18.6, 10.62, 2.61, 0.26)
  line('#65535c', 0.36, -26, 7, -26, 10.22, -18, 10.22, -18, 7)
  line('#cc9064', 0.08, -26, 10.31, -18, 10.31)
  // Coal sheds and loading doors across the canal.
  for (let x = -70; x < 70; x += 10) {
    const y = 7.3 + rand()
    box(x % 30 === 0 ? '#a6715f' : '#995e4f', x, 4.1, 10, y - 4)
    box('#623e40', x, y - 0.34, 10, 0.3)
    for (let i = 0; i < 4; i++) {
      const a = x + i * 2.5
      poly('#505a60', a, y, a + 2.5, y, a + 2.5, y + 1.3)
      box('#774d47', a, 4.36, 0.22, y - 4.44)
      box('#344656', a + 0.42, 4.48, 1.7, 1.41)
      if (i % 2 === 0)
        for (let j = 0; j < 6; j++) box('#785e54', a + 0.47, 5.76 - j * 0.19, 1.61, 0.15)
      box('#b08267', a + 0.34, 5.9, 1.87, 0.17)
      for (let j = 0; j < 3; j++) box('#9eabb1', a + 0.4 + j * 0.6, y - 0.97, 0.52, 0.53)
    }
  }
  box('#433f47', -100, 3.85, 200, 0.52)
  box(gradient(4.37, 18, '#ffd7c550', '#ffd7b900'), -100, 4.37, 200, 14)
  box(gradient(1, 3.85, '#37717a', '#638991', '#839c9d'), -200, 1, 400, 2.85)
  for (let i = 0; i < 340; i++)
    box(
      pick(['#f9ddb967', '#7294a5', '#a783716b']),
      rand() * 80 - 40,
      rand() * 2.4 + 1.44,
      rand() * 1.4 + 0.22,
      0.055,
    )
  for (let x = -44; x < 44; x += 2.5) {
    box('#542f3e29', x, 2.64, 1.2, 1.19)
    box('#ffb27755', x + 1.3, 2.35, 0.39, 1.47)
    line('#efc49a60', 0.055, x + 1.1, 2.47, x + 2.8, 2.47)
  }
  box(gradient(-10, 1.25, '#685956', '#80726b', '#a18b75'), -500, -500, 1000, 501.25)
  box('#e1b988', -100, 1.22, 200, 0.12)
  for (let x = -55; x <= 55; x += 4) {
    box('#4a4141', x, 1.22, 0.37, 0.42)
    box('#413a38', x - 0.12, 1.64, 0.61, 0.17)
  }
  // Buried sleepers, polished rail tops and paving joints.
  for (let x = -70; x < 70; x += 4) line('#64555380', 0.05, x, -0.5, x + 1, -4)
  for (let x = -17.5; x < 18; x += 6) {
    box('#d9ae69', x, -1.47, 5, 0.065)
    for (let i = 0; i < 15; i++)
      line('#ebc47b', 0.087, x + 0.32 * i, -1.48, x + 0.32 * i + 0.2, -1.72)
  }
  box('#504747', -80, -3.1, 160, 1.16)
  for (let x = -64; x < 64; x += 0.75) box('#795441', x, -3, 0.39, 0.95)
  for (const y of [-2.95, -2.19]) {
    box('#382f30', -80, y, 160, 0.23)
    box('#b6ae9e', -80, y + 0.19, 160, 0.08)
  }
  for (let i = 0; i < 12; i++) {
    const x = (i % 2 ? 19 : -22) + (i % 2 ? 1 : -1) * Math.floor(i * 0.5) * 3.21,
      y = -0.9 + rand() * 0.08
    const paint = pick(['#a95034', '#b98540', '#456375'])
    box('#3c35356b', x + 0.4, y - 0.22, 3.5, 0.3)
    box(paint, x, y, 3, 1.92)
    for (let j = 0; j < 9; j++) box('#402d2f42', x + 0.23 + j * 0.3, y + 0.09, 0.12, 1.74)
    box('#ead0a789', x, y + 1.86, 3, 0.075)
  }
  for (const [x, y] of [
    [-22, -1.46],
    [-20.4, -1.46],
    [-21.2, -0.15],
    [20.3, -4.3],
    [21.95, -4.3],
    [21.1, -3],
  ]) {
    oval('#322e325b', x + 0.47, y, 1.13, 0.18)
    for (const [r, color] of [
      [0.81, '#464955'],
      [0.73, '#a6aaab'],
      [0.65, '#6f777e'],
      [0.43, '#94969c'],
      [0.36, '#40404a'],
    ])
      oval(color, x, y + 0.8, r, r)
    line('#423f46', 0.06, x - 0.78, y + 0.78, x - 0.34, y + 0.78)
  }
}

function car(p, x, y, color) {
  const { poly, box, oval } = p
  poly('#38313c55', x - 2.2, y + 0.1, x + 2.1, y + 0.1, x + 4.2, y - 0.66, x - 0.14, y - 0.66)
  oval('#2533354b', x + 0.27, y - 0.07, 2.64, 0.24)
  box(color, x - 2.26, y + 0.21, 4.52, 0.7)
  box('#fcedce99', x - 2.26, y + 0.82, 4.52, 0.09)
  poly(color, x - 1.76, y + 0.83, x - 1.21, y + 1.6, x + 0.63, y + 1.6, x + 1.39, y + 0.83)
  poly('#395362', x - 1.54, y + 0.95, x - 1.13, y + 1.5, x + 0.57, y + 1.5, x + 1.16, y + 0.95)
  box(color, x - 0.29, y + 0.91, 0.1, 0.69)
  box('#fceac5', x + 2, y + 0.53, 0.27, 0.19)
  box('#b54228', x - 2.26, y + 0.53, 0.15, 0.21)
  for (const dx of [-1.43, 1.43]) {
    oval('#343338', x + dx, y + 0.33, 0.39, 0.39)
    oval('#a5a09c', x + dx, y + 0.33, 0.2, 0.2)
  }
}

function city(p) {
  const { box, line, gradient, rand, pick, oval, poly } = p
  sky(p, 34, ['#ffcc9d', '#ffd9ae', '#a4c6d7', '#74b1d3'])
  for (let j = 0; j < 2; j++) {
    for (let x = -65; x < 65;) {
      const h = 8 + rand() * 12 + 5 * (1 - j),
        w = 3 + rand() * 5
      const color = pick(j ? ['#aa9391', '#c0a598', '#bc9a8b'] : ['#aeafb6', '#afa8ac', '#cca998'])
      box(color, x, 0, w, h)
      box(color, x + 0.36 * w, h - 1, w * 0.4, 1 + rand() * 1.75)
      box('#31465b36', x + w * 0.7, 0, w * 0.3, h)
      for (let i = 1; i < h - 1; i += 1.65) {
        if (rand() > 0.23) box('#fae4c54f', x + 0.27, i, w * 0.58, 0.44)
        box('#4950672a', x + w * 0.76, i, w * 0.18, 0.44)
      }
      x += w + 0.11
    }
    box(gradient(4, 29 - j * 5, '#ffe8d076', '#ffe6c900'), -80, 0, 160, 29 - j * 5)
  }
  // Receding apartment blocks facing the site.
  for (let x = -63; x < 63; x += 9) {
    const h = 6 + Math.floor(rand() * 5) * 2
    box(pick(['#b48369', '#a06d5a', '#bc9880']), x, 1, 9, h)
    box('#43424c40', x + 6.9, 1, 2.1, h)
    box('#f1c594', x - 0.15, h + 0.9, 9.3, 0.26)
    box('#ae8f7a', x + 1, h + 1, 3, 1.2)
    line('#7d6461', 0.08, x + 5, h + 1, x + 5, h + 3)
    for (let j = 0; j < 4; j++)
      for (let i = 2; i < h; i += 2) {
        box('#5f5f6a', x + 0.64 + j * 2.05, i, 1.11, 1.32)
        box('#dfb799', x + 0.62 + j * 2.05, i - 0.1, 1.2, 0.16)
        box('#8d8990', x + 0.73 + j * 2.05, i + 0.7, 0.92, 0.47)
      }
  }
  box(gradient(0, 19, '#ffddb991', '#ffdec044', '#fcdeb900'), -90, 0, 180, 19)
  for (const side of [-1, 1]) for (let x = 24; x < 68; x += 4) tree(p, x * side, 1, 5 + rand() * 5)
  box('#b7a592', -500, -500, 1000, 501)
  for (let x = -80; x < 80; x += 1.42) line('#977e70', 0.037, x, -1.66, x - 0.32, 1)
  box('#85756b', -100, -1.77, 200, 0.17)
  box('#e3cdb5', -100, -1.62, 200, 0.11)
  box(gradient(-11, -1.77, '#505360', '#6f6768'), -500, -500, 1000, 498.23)
  for (let x = -79; x < 80; x += 4.32) box('#bfb4a4', x, -4.7, 2.72, 0.13)
  for (let x = -60; x < 60; x += 10) {
    box('#463c3b', x, -2.03, 0.76, 0.16)
    for (let i = 0; i < 5; i++) box('#8f8380', x + 0.06 + i * 0.14, -2.03, 0.04, 0.16)
  }
  for (const x of [-32, -22, 22, 32]) {
    poly('#34364344', x - 0.32, -1, x + 4.2, -2.46, x + 4.58, -2.46, x + 0.36, -1)
    box('#404247', x - 0.09, -1, 0.18, 5.75)
    box('#32353e', x - 0.24, -1, 0.48, 0.95)
    line('#394346', 0.16, x, 4.7, x + 0.61, 5.18, x + 1.47, 5.18)
    oval('#fff6cb', x + 1.35, 5.02, 0.42, 0.21)
    box('#353f4a', x + 0.89, 5.13, 0.93, 0.14)
  }
  for (let x = -43; x < 43; x += 6) line('#f4dfc45c', 0.064, x, -1.84, x, -3.72, x + 0.35, -3.72)
  for (const [x, color] of [
    [-26, '#43535c'],
    [-17, '#b24b35'],
    [18, '#dfb456'],
    [30, '#679694'],
  ])
    car(p, x, -3.27, color)
}

export function landscape(c, level) {
  const p = palette(c)
  const places = { manor, works, city }
  places[level.environment](p)
  const { box, poly } = p
  // A low contact shadow follows the permanent footing line, never
  // the roof silhouette, so it still reads correctly after demolition.
  for (const { x, y, width: w, height: h } of level.foundations) {
    const l = x - w / 2,
      r = x + w / 2,
      t = y + h / 2
    poly('#3328384d', l, -0.05, r, 0.05, r + 1.25, -0.53, l + 0.5, -0.53)
    box('#776c61', l, -0.19, w, t + 0.19)
    box('#b9ac95', l, -0.1, w - 0.06, t + 0.08)
    box('#e2cbb0', l - 0.04, t - 0.07, w + 0.08, 0.16)
  }
}

export function weather(c, level, t) {
  const canal = level.environment === 'works'
  if (!canal && level.environment !== 'manor') return
  c.fillStyle = '#fffce697'
  for (let j = 0; j < (canal ? 42 : 12); j++) {
    const x = canal ? (j % 2 ? 1 : -1) * (19 + ((j * 1.37) % 15)) : pondX + Math.cos(6.77 * j) * 2.1
    const y = canal ? 1.51 + ((j * 1.06) % 2.1) : pondY + Math.sin(j * 1.76) * 0.62
    c.fillRect(x + 0.46 * Math.sin(t + j), y, 0.24 + 0.22 * Math.cos(t * 2 + j), 0.044)
  }
}
