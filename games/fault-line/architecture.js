// Orthographic building cutaways. Each room skin belongs to a ceiling
// member, each item of loose furniture to its own simulated rigid body.
// The backing artwork uses local metres, positive Y up, like the solver.
import { Color } from './vendor/three.module.js'
import { frontZ, stressColor } from './trestle.js'

const pitch = Math.tan(0.21)
const stages = ['#e4472b', '#186cc5', '#8c47b5']
const ivory = '#fff0ca',
  ink = '#28363a',
  brass = '#e3ab56',
  oak = '#84452b'
const tau = Math.PI * 2

function pen(c) {
  function box(color, x, y, w, h) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function path(p) {
    c.beginPath()
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
  }
  function fill(color, ...p) {
    path(p)
    c.fillStyle = color
    c.fill()
  }
  function line(color, w, ...p) {
    path(p)
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke()
  }
  function disk(color, x, y, r, ry = r) {
    c.beginPath()
    c.ellipse(x, y, r, ry, 0, 0, tau)
    c.fillStyle = color
    c.fill()
  }
  function grad(lo, hi, ...colors) {
    const g = c.createLinearGradient(0, lo, 0, hi)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  function panel(color, x, y, w, h, lip = 0.055) {
    box(color, x, y, w, h)
    fill('#ffffff49', x, y + h, x + w, y + h, x + w - lip, y + h - lip, x + lip, y + h - lip)
    fill(
      '#261b2259',
      x + w,
      y,
      x + w,
      y + h,
      x + w - lip,
      y + h - lip,
      x + w - lip,
      y + lip,
      x + lip,
      y + lip,
      x,
      y,
    )
  }
  return { c, box, grad, fill, line, disk, panel }
}

function sign({ c }, text, x, y, size, color) {
  c.save()
  c.translate(x, y)
  c.scale(size / 100, -size / 100)
  c.fillStyle = color
  c.textAlign = 'center'
  c.font = 'bold 100px sans-serif'
  c.fillText(text, 0, 0)
  c.restore()
}

function windowPane(p, x, y, w, h, industrial = false) {
  const { panel, box, fill, grad, line } = p
  const frame = industrial ? '#38464a' : ivory
  panel(industrial ? ink : '#6a4937', x - 0.14, y - 0.16, w + 0.28, h + 0.29)
  box(frame, x - 0.09, y - 0.08, w + 0.18, h + 0.18)
  box(grad(y, y + h, '#4f8a86', '#b1d1c8', '#fff3cb'), x, y, w, h)
  fill('#ffffff5c', x, y + h * 0.12, x + w * 0.75, y + h, x + w, y + h, x + w * 0.2, y)
  fill('#ffffff41', x + w * 0.72, y, x + w, y + h * 0.32, x + w, y + h * 0.1, x + w * 0.9, y)
  const rows = industrial ? 4 : 2,
    cols = industrial ? 6 : 2
  for (let i = 1; i < rows; i++) box(frame, x, y + (i * h) / rows - 0.033, w, 0.066)
  for (let i = 1; i < cols; i++) box(frame, x + (i * w) / cols - 0.033, y, 0.066, h)
  line('#1d363942', 0.09, x + 0.045, y, x + 0.045, y + h - 0.045, x + w, y + h - 0.045)
  panel(frame, x - 0.2, y - 0.15, w + 0.4, 0.12, 0.025)
}

function brick({ box }, x, y, w, h, base) {
  const courses = Math.ceil(h / 0.28)
  box(base, x, y, w, h)
  const bw = 0.61,
    bh = h / courses
  for (let i = 0; i < courses; i++) {
    for (let j = 0; j <= w / bw + 0.5; j++) {
      const l = j * bw - (i % 2) * bw * 0.5
      const tint = (i * 7 + j * 11) % 9
      box(
        tint < 3 ? '#471d1947' : tint < 6 ? '#ffbd7c2a' : '#663a3223',
        x + Math.max(0, l),
        y + i * bh,
        Math.min(w, l + bw) - Math.max(0, l) - 0.018,
        bh - 0.025,
      )
    }
  }
}

// Unit-square silhouettes double as fitted details and as loose contents.
function item(p, type, x, y, w, h) {
  const { c, box, grad, fill, disk, line, panel } = p
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  const porcelain = grad(0.1, 0.9, '#aac0bb', '#fffdf1'),
    iron = '#3e5759',
    enamel = '#45857b',
    trim = '#ffcb6e'
  switch (type) {
    case 'plant':
      for (let j = 0; j < 7; j++) {
        const a = j * 0.73
        const x = 0.5 + 0.46 * Math.cos(a),
          y = 0.46 + 0.49 * Math.sin(a * 0.75)
        fill(j % 2 ? '#467543' : '#7c9b49', 0.5, 0.28, x - 0.12, y - 0.15, x, y, x + 0.1, y - 0.25)
      }
      fill('#a95d3d', 0.31, 0, 0.69, 0, 0.77, 0.34, 0.23, 0.34)
      panel('#df8956', 0.19, 0.27, 0.62, 0.1, 0.025)
      break
    case 'sofa':
      panel('#216466', 0.04, 0.18, 0.92, 0.8)
      for (let i = 0; i < 2; i++) {
        panel('#64a390', 0.08 + i * 0.42, 0.37, 0.415, 0.55)
        panel('#97bc98', 0.09 + i * 0.41, 0.29, 0.41, 0.17)
      }
      for (const i of [0, 0.87]) {
        box(oak, i + 0.035, 0, 0.05, 0.23)
        panel('#488d80', i, 0.11, 0.13, 0.54)
      }
      fill(brass, 0.2, 0.43, 0.15, 0.73, 0.28, 0.83, 0.33, 0.51)
      break
    case 'desk':
    case 'table':
      for (const i of [0.07, 0.87]) panel(oak, i, 0, 0.06, 0.85, 0.018)
      panel('#a55c32', 0, 0.75, 1, 0.22)
      box('#f4be72', 0, 0.96, 1, 0.04)
      if (type === 'desk')
        for (let i = 0; i < 2; i++) {
          panel('#99502d', 0.08, 0.17 + i * 0.32, 0.29, 0.32)
          box(brass, 0.18, 0.31 + i * 0.32, 0.09, 0.04)
        }
      break
    case 'bed':
      panel(oak, 0, 0, 0.066, 1, 0.02)
      panel(oak, 0.926, 0, 0.074, 0.55, 0.02)
      panel('#fff3ce', 0.035, 0.21, 0.92, 0.45)
      panel('#b94939', 0.34, 0.2, 0.6, 0.46)
      box('#ecab65', 0.39, 0.21, 0.035, 0.45)
      disk('#fff7df', 0.18, 0.73, 0.13, 0.115)
      panel('#ac6535', 0, 0.1, 1, 0.23)
      break
    case 'wardrobe':
    case 'cabinet':
      panel('#733f2b', 0, 0, 1, 1)
      for (const i of [0.08, 0.53]) {
        panel('#ac6c3f', i, 0.08, 0.39, 0.85)
        panel('#965937', i + 0.05, 0.16, 0.29, 0.68, 0.02)
      }
      panel('#c58c55', -0.02, 0.94, 1.04, 0.07, 0.022)
      for (const i of [0.43, 0.57]) disk(brass, i, 0.52, 0.026)
      break
    case 'washer':
    case 'fridge':
      panel(porcelain, 0, 0, 1, 1)
      box('#758481', 0, 0.72, 1, 0.04)
      if (type === 'washer') {
        disk(iron, 0.5, 0.39, 0.295)
        disk('#a9dbd5', 0.5, 0.39, 0.19)
        disk(ink, 0.79, 0.88, 0.054)
      } else for (const i of [0.49, 0.8]) box(ink, 0.1, i, 0.047, 0.14)
      break
    case 'bath':
      for (const i of [0.17, 0.8]) box(brass, i, 0, 0.05, 0.25)
      fill(porcelain, 0, 0.8, 0.13, 0.23, 0.25, 0.14, 0.79, 0.14, 0.9, 0.25, 1, 0.8)
      panel('#fffbea', -0.01, 0.73, 1.02, 0.13, 0.03)
      line('#a2723a', 0.035, 0.89, 0.85, 0.89, 1, 0.8, 1, 0.8, 0.93)
      break
    case 'press':
      panel(iron, 0, 0, 1, 0.16)
      for (const i of [0.06, 0.8]) {
        panel(enamel, i, 0.1, 0.14, 0.81, 0.034)
        box('#93ada5', i + 0.055, 0.24, 0.038, 0.42)
      }
      panel(enamel, 0.03, 0.68, 0.94, 0.28)
      panel(iron, 0.35, 0.94, 0.3, 0.06, 0.02)
      panel('#98adac', 0.39, 0.5, 0.22, 0.18)
      panel(iron, 0.29, 0.43, 0.42, 0.1, 0.022)
      panel(brass, 0.19, 0.2, 0.62, 0.1, 0.022)
      for (let i = 0; i < 7; i++)
        fill(
          ink,
          0.22 + i * 0.08,
          0.2,
          0.26 + i * 0.08,
          0.2,
          0.29 + i * 0.08,
          0.3,
          0.25 + i * 0.08,
          0.3,
        )
      disk('#e6d7aa', 0.71, 0.82, 0.08)
      disk(ink, 0.71, 0.82, 0.046)
      sign(p, '01', 0.29, 0.765, 0.17, ivory)
      break
    case 'lathe':
      for (const i of [0.05, 0.76]) panel(enamel, i, 0, 0.18, 0.41)
      panel(iron, 0.01, 0.32, 0.98, 0.15, 0.027)
      panel('#bcc8bc', 0.31, 0.58, 0.47, 0.12, 0.018)
      panel('#327269', 0.03, 0.43, 0.24, 0.57)
      panel('#458b82', 0.75, 0.44, 0.18, 0.42)
      panel(iron, 0.26, 0.46, 0.08, 0.42, 0.018)
      panel('#d79739', 0.48, 0.38, 0.18, 0.26, 0.025)
      disk(ink, 0.57, 0.36, 0.057, 0.12)
      disk('#a1bcb7', 0.57, 0.36, 0.033, 0.072)
      sign(p, '02', 0.15, 0.62, 0.175, ivory)
      break
    case 'generator':
      panel(iron, 0.02, 0, 0.96, 0.22)
      panel(enamel, 0.07, 0.2, 0.61, 0.7)
      disk('#255750', 0.11, 0.55, 0.11, 0.355)
      disk('#9ebbb4', 0.11, 0.55, 0.07, 0.21)
      for (let i = 0; i < 7; i++) box(iron, 0.26 + 0.05 * i, 0.24, 0.023, 0.59)
      panel('#c28132', 0.64, 0.2, 0.33, 0.8)
      sign(p, '03', 0.8, 0.6, 0.19, ivory)
      box(iron, 0.72, 0.31, 0.18, 0.11)
      break
    case 'hoist':
      panel(iron, 0.07, 0.12, 0.86, 0.81)
      panel(brass, 0.13, 0.29, 0.74, 0.49)
      for (const i of [0.25, 0.72]) {
        disk(ink, i, 0.52, 0.16, 0.32)
        disk(trim, i, 0.52, 0.064, 0.13)
      }
      break
    case 'tank':
      box('#844c37', 0.03, 0.1, 0.94, 0.76)
      for (let j = 0; j < 19; j++)
        box(j < 7 ? '#d7935a' : j < 14 ? '#b16c43' : '#915638', 0.034 + j * 0.05, 0.1, 0.044, 0.76)
      for (const i of [0.13, 0.46, 0.78]) box(iron, 0.01, i, 0.98, 0.04)
      fill(ink, 0, 0.84, 0.5, 1, 1, 0.84)
      fill('#638080', 0, 0.84, 0.5, 1, 0.35, 0.84)
      for (const i of [0.19, 0.74]) box(ink, i, -0.15, 0.08, 0.26)
      break
    default:
      panel('#b77642', 0, 0, 1, 1)
      panel('#8c572e', 0.08, 0.08, 0.84, 0.84)
      for (const i of [0, 1]) line('#dfac67', 0.09, 0.1, 0.1 + 0.8 * i, 0.9, 0.9 - 0.8 * i)
  }
  c.restore()
}

function stairs({ box, line }, w, h) {
  for (let i = 0; i < 11; i++) {
    const x = (w * i) / 11,
      y = (h * i) / 11
    box('#674438', x, y - 0.11, w * 0.12, 0.13)
    box('#e8b978', x + w * 0.091, y, 0.07, h / 11)
    line('#4c3636', 0.045, x, y, x, y + 0.81)
  }
  line(oak, 0.087, 0, 0.79, w, h + 0.79)
  line('#623e2f', 0.18, 0, -0.17, w, h - 0.17)
}

function greenhouse(p, w, h) {
  const { box, fill, line, panel, grad } = p
  box(grad(0, h, '#1c766280', '#bdfbfb7a'), 0, 0, w, h)
  for (let i = 0; i < 3; i++) {
    const x = (w * i) / 3
    fill('#fffde788', x, 0.7, x + w / 3, h * 0.84, x + w / 3, h, x, h * 0.38)
    line('#428575', 0.081, x, 0, x, h)
    item(p, 'plant', x + 0.16, 0.38, w / 3 - 0.2, [1.42, 2.29, 1.92][i])
  }
  for (const y of [0.16, 0.65, h - 0.79]) panel('#347e72', 0, y, w, 0.105, 0.03)
  for (let j = 0; j < 12; j++) box(j % 2 ? '#43806e' : ivory, (w * j) / 12, 0.27, w / 12, 0.16)
}

function workshop(p, b, w, h) {
  const { panel, box, grad, disk, fill, line } = p
  brick(p, 0, 0, w, h, '#a65b41')
  box(grad(0, h, '#502f28ad', '#712e1500', '#34191666'), 0, 0, w, h)
  panel('#797f7b', 0, 0, w, 0.58)
  windowPane(p, 0.52, h * 0.42, w - 1.04, h * 0.37, true)
  fill('#ffe6a124', 0.53, h * 0.42, w - 0.53, h * 0.42, w, 0, w * 0.56, 0)
  for (let i = 0; i < 2; i++) {
    panel(i ? '#486361' : '#b38246', 0, h - 0.85 + i * 0.28, w, 0.21)
    for (let j = 1; j <= 2; j++) panel('#3b4b4d', (w * j) / 3, h - 0.92 + i * 0.28, 0.13, 0.35)
  }
  if (b.x0 === -3 || b.x0 === 9) {
    panel('#4a352c', 0.85, 0.38, 4.3, 1.93)
    for (let i = 0; i < 3; i++) {
      panel('#728482', 0.91 + 1.4 * i, 0.45, 1.36, 1.76)
      box('#ddba6e', 1 + 1.4 * i, 1.13, 0.12, 0.31)
      for (let j = 0; j < 4; j++) box('#354444', 1.32 + 1.4 * i, 1.51 + j * 0.115, 0.56, 0.048)
    }
  }
  if (Math.abs(b.x0) > 10) {
    panel(ink, 0.6, 0.23, w - 1.2, 3.16)
    for (let i = 0; i < 13; i++) panel('#708684', 0.79, 0.34 + i * 0.22, w - 1.58, 0.21, 0.04)
    panel('#f5ce75', 1.5, 2.1, w - 3, 0.75)
    sign(p, b.x0 < 0 ? 'BAY   A' : 'BAY   B', w * 0.5, 2.27, 0.49, ink)
  } else {
    line(ink, 0.34, 0.54, 0.1, 0.54, 2.9, 0.85, 3.16, w, 3.16)
    line('#80908a', 0.18, 0.55, 0.1, 0.55, 2.9, 0.8, 3.21, w, 3.21)
    for (let j = 0; j < 4; j++) panel('#92573c', 1 + j, 2.93, 0.12, 0.52, 0.018)
  }
  const x = w * 0.5
  line(ink, 0.053, x, h, x, h - 1.29)
  fill(ink, x - 0.52, h - 1.67, x - 0.23, h - 1.24, x + 0.23, h - 1.24, x + 0.52, h - 1.67)
  disk('#ffffb9', x, h - 1.67, 0.41, 0.085)
  fill('#ffd86c26', x - 0.41, h - 1.69, x + 0.41, h - 1.69, w, h * 0.46, 0, h * 0.46)
}

function shop(p, w, h, name) {
  const { box, panel, fill } = p
  const color = { shop: '#aa4132', cafe: '#1c6c67', lobby: '#3c5054' }[name]
  panel('#89593b', 0, 0, w, h)
  panel('#1c3f47', 0.23, 0.14, w - 0.46, h - 0.42)
  for (let i = 0; i < 4; i++) {
    const x = 0.28 + ((w - 0.56) * i) / 4
    box('#497478', x, 0.39, (w - 0.56) / 4 - 0.07, h - 1.56)
    fill('#d6fcf82a', x, 0.79, x + 0.93, 1.92, x + 0.93, 2.26, x, 1.18)
    if (name !== 'lobby') box('#edb977', x + 0.11, 0.65, 0.76, 0.07)
  }
  panel(color, 0, h - 1, w, 0.91)
  sign(
    p,
    { shop: 'M A R K E T', cafe: 'C A F É', lobby: 'M E R I D I A N' }[name],
    w / 2,
    h - 0.79,
    0.43,
    ivory,
  )
  if (name !== 'lobby')
    for (let i = 0; i < 12; i++) {
      box(i % 2 ? ivory : color, (w * i) / 12, h - 1.44, w / 12, 0.48)
      box('#35192640', (w * i) / 12, h - 1.44, w / 12, 0.17)
    }
  else for (const x of [1.94, 2.14]) box(brass, x, 0.86, 0.05, 0.42)
}

const plaster = {
  kitchen: '#9faf91',
  dining: '#b97e54',
  entry: '#efd09a',
  library: '#4e8176',
  drawing: '#ad6759',
  bath: '#8fc8bd',
  bedroom: '#d3a793',
  study: '#77979b',
  living: '#e3c581',
  office: '#788982',
  stairs: '#d2b991',
}
function room(p, b) {
  const { c, box, panel, disk, fill, line, grad } = p
  const { name, height: h } = b.room,
    w = b.length
  c.translate(-w / 2, -h)
  c.beginPath()
  c.rect(0, 0, w, h)
  c.clip()
  if (name === 'conservatory') return greenhouse(p, w, h)
  if (name === 'factory') return workshop(p, b, w, h)
  if (name === 'facade') {
    brick(p, 0, 0, w, h, b.x0 < 0 ? '#bb7952' : '#d4af83')
    for (let i = 0; i < 3; i++) windowPane(p, i * 2 + 0.42, 1, 1.16, h - 1.8)
    return
  }
  if (['shop', 'cafe', 'lobby'].includes(name)) return shop(p, w, h, name)
  const manor = b.group === 'house'
  box(
    grad(0, h, '#75412c', plaster[name] || '#c4a06b', plaster[name] || '#c4a06b', '#493127'),
    0,
    0,
    w,
    h,
  )
  for (let i = 0; i < w; i += 0.28) box('#fffbe41c', i, 0.3, 0.038, h - 0.6)
  if (name === 'bath' || name === 'kitchen')
    for (let j = 0.3; j < 2.1; j += 0.28) box('#a3e3e152', 0, j, w, 0.24)
  if (manor) {
    for (let i = 0.1; i < w - 0.48; i += 0.67) panel('#8e5741', i, 0.3, 0.64, 0.76)
    panel(oak, 0, 1.02, w, 0.105, 0.022)
    panel('#f6cf98', 0, h - 0.37, w, 0.176, 0.035)
  }
  fill('#6545323f', w - 0.39, 0.4, w, 0.07, w, h, w - 0.39, h - 0.22)
  fill('#ffefd040', 0, 0, 0.37, 0.4, 0.37, h - 0.22, 0, h)
  box('#46202030', 0, h - 0.52, w, 0.53)
  box('#f1b26b', 0, 0.1, w, 0.28)
  for (let i = 0; i < w; i += 0.29) line('#95542f73', 0.026, i, 0.1, i + 0.2, 0.38)
  if (name === 'entry') {
    panel('#674531', 0.78, 0.25, w - 1.56, 2.81)
    for (const x of [1, 2.51]) {
      panel('#306861', x, 0.33, 1.48, 2.56)
      windowPane(p, x + 0.34, 1.68, 0.8, 0.9)
      disk(brass, x + 0.73, 1.25, 0.083)
    }
    fill('#9c412b', 0.33, 2.9, w / 2, 3.92, w - 0.33, 2.9)
    line(ivory, 0.1, 0.35, 2.89, w / 2, 3.89, w - 0.35, 2.89)
    for (const x of [0.52, w - 0.84]) {
      panel('#fae8b2', x, 0.14, 0.32, 2.78)
      panel('#ceb984', x - 0.09, 2.7, 0.5, 0.32)
    }
    for (let i = 0; i < 3; i++)
      box(
        i % 2 ? '#937858' : '#f2d597',
        0.13 + i * 0.14,
        0.05 + i * 0.12,
        w - 0.26 - i * 0.28,
        0.13,
      )
    return
  }
  const centered = ['stairs', 'dining', 'drawing', 'living'].includes(name)
  const pane = centered ? 1.66 : 1.4,
    x = centered ? (w - pane) / 2 : w - 2.18
  windowPane(p, x, 1.23, pane, h - 1.98)
  if (manor) {
    for (const i of [0, 1]) {
      const edge = x + pane * i
      fill(
        '#843e35',
        edge - 0.2,
        h - 0.62,
        edge + 0.2,
        h - 0.62,
        edge + (0.5 - i) * 0.24,
        1.86,
        edge + 0.17,
        1.04,
        edge - 0.2,
        1.04,
        edge - (0.5 - i) * 0.3,
        1.86,
      )
    }
    line(brass, 0.08, x - 0.36, h - 0.61, x + pane + 0.36, h - 0.61)
  }
  fill('#fffac42d', x, 1.21, x + pane, 1.21, w, 0.36, x + 0.5, 0.36)
  if (name === 'stairs') return stairs(p, w, h)
  if (name === 'library' || name === 'study' || name === 'office') {
    panel('#663c28', 0.36, 0.31, 1.83, 2.88)
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 9; j++)
        box(
          ['#cb7941', '#ceaf7a', '#7b9b88', '#ba4034', '#7d812e'][(i * 3 + j * 7) % 5],
          0.52 + 0.166 * j,
          0.47 + 0.52 * i,
          0.126,
          0.41 - ((i + j) % 3) * 0.056,
        )
      box('#bd8243', 0.41, 0.41 + 0.52 * i, 1.74, 0.073)
    }
  } else if (name === 'kitchen') {
    for (let i = 0; i < 3; i++) {
      panel('#efd09a', 0.29 + i * 0.66, 2.1, 0.63, 0.82)
      box(oak, 0.71 + i * 0.66, 2.26, 0.09, 0.047)
      panel('#368174', 0.27 + i * 0.67, 0.35, 0.66, 0.76)
    }
    panel(ivory, 0.21, 1.13, 2.16, 0.13, 0.02)
  } else if (name === 'bath') {
    panel(ivory, 0.42, 1.31, 1.15, 1.44)
    box('#8daead', 0.52, 1.42, 0.95, 1.21)
    item(p, 'plant', 3.96, 0.34, 0.66, 1.14)
  } else if (name === 'storage') item(p, 'crate', 0.4, 0.35, 1.2, 1.1)
  else {
    const left = centered ? 0.38 : 0.57
    panel('#6d402b', left, 1.75, 1.07, 0.99)
    box('#a3c1b0', left + 0.099, 1.86, 0.87, 0.78)
    fill('#567d64', left + 0.1, 1.86, left + 0.6, 2.35, left + 0.96, 1.86)
    disk('#f8d78c', left + 0.35, 2.4, 0.13)
    item(p, 'plant', 3.87, 0.34, 0.77, 0.99)
  }
  if (name === 'dining' || name === 'drawing' || name === 'living') {
    line(ink, 0.046, w / 2, h, w / 2, h - 1.02)
    disk('#fff0b9', w / 2, h - 1.03, 0.28, 0.17)
    fill(
      '#be6a35',
      w / 2 - 0.46,
      h - 0.97,
      w / 2 - 0.26,
      h - 0.51,
      w / 2 + 0.26,
      h - 0.51,
      w / 2 + 0.46,
      h - 0.97,
    )
  }
  if (name === 'bedroom' && manor && b.y0 < 10) item(p, 'bed', 0.56, 0.32, 2.69, 1.08)
  if (name === 'bedroom' && !manor) item(p, 'cabinet', 0.34, 0.34, 1.39, 2.47)
  if (name === 'drawing') item(p, 'sofa', 0.9, 0.34, 2.65, 1.11)
  if (name === 'living' && b.y0 > 12) item(p, 'sofa', 0.89, 0.34, 2.5, 1.1)
  if (name === 'office' && !manor) item(p, 'desk', 1.77, 0.34, 2.12, 1.02)
  if (name === 'kitchen') item(p, 'fridge', 3.55, 0.34, 1.08, 2.21)
  if (name === 'bath' && !manor && b.x0 < 0) item(p, 'bath', 1.22, 0.32, 2.5, 1.08)
  if (name === 'dining')
    for (const x of [0.72, 3.56]) {
      panel(oak, x, 0.36, 0.74, 0.73)
      box('#512f21', x, 0.4, 0.13, 1.37)
    }
}

function gable(p, b) {
  const { line, box, fill, panel, disk } = p
  const w = Math.abs(b.length * Math.cos(b.a0)),
    h = Math.abs(b.length * Math.sin(b.a0))
  const glass = b.group === 'glass',
    works = b.group === 'roof'
  const dir = Math.sign(b.a0)
  p.c.translate((-dir * w) / 2, -h / 2)
  p.c.scale(dir, 1)
  fill(glass ? '#ace7d29e' : works ? '#34464a' : '#39494f', 0, 0, w, h, w, 0)
  if (glass || works) {
    for (let i = 1; i < 6; i++) {
      const x = (w * i) / 6
      line(glass ? '#448377' : '#7f9190', 0.076, x, 0, x, (h * i) / 6)
      if (!glass)
        fill(
          '#cce3dc',
          x + 0.05,
          0.18,
          x + 0.05,
          (h * i) / 6 - 0.18,
          x + w / 6 - 0.07,
          (h * (i + 1)) / 6 - 0.18,
          x + w / 6 - 0.07,
          0.18,
        )
    }
    line(glass ? '#b1f0cf' : '#516b72', 0.31, 0, 0.078, w, h + 0.078)
    return
  }
  if (dir === 1) {
    const x = w * 0.38,
      y = h * 0.38
    brick(p, x - 0.34, y, 0.69, 2.63, '#bd6340')
    panel('#ecd6a1', x - 0.48, y + 2.52, 0.96, 0.21)
    for (const dx of [-0.29, 0.08]) panel('#874935', x + dx, y + 2.72, 0.21, 0.4)
  }
  for (let y = 0.2; y < h; y += 0.29) {
    const x = (y * w) / h
    line('#7e8d8c', 0.037, x, y, w, y)
    for (let x0 = x + 0.32; x0 < w; x0 += 0.56) line('#657c80', 0.025, x0, y, x0, y + 0.25)
  }
  line('#343a44', 0.58, -0.29, -0.21, w, h + 0.18)
  line('#8d9c9c', 0.09, -0.33, 0.09, w, h + 0.45)
  if (w < 3) {
    disk(ivory, w, 0.95, 0.56)
    disk('#4a6768', w, 0.95, 0.43)
    return
  }
  const x = w * 0.62
  box('#833823', x - 0.8, 0.09, 1.6, 1.64)
  windowPane(p, x - 0.45, 0.43, 0.9, 1.15)
  fill('#d4a575', x - 0.99, 1.74, x, 2.52, x + 0.99, 1.74)
  line(ivory, 0.145, x - 1.03, 1.73, x, 2.58, x + 1.03, 1.73)
  disk(ink, x, 2.01, 0.138)
}

function fittings(p, b) {
  const { line, box, panel } = p,
    w = b.length
  if (b.room) {
    p.c.save()
    room(p, b)
    p.c.restore()
    p.c.translate(-w / 2, -b.room.height)
    if (b.group === 'block' && b.y0 > 21) {
      panel('#5a4836', 0, 3.62, w, 0.14)
      panel('#d6b886', 0, 3.75, w, 0.19)
      if (b.x0 < 0) {
        panel('#886854', 0.16, b.room.height, 4.68, 0.45)
        if (b.x0 < -5) {
          panel('#606f70', 1, b.room.height + 0.43, 2.05, 1.23)
          for (let i = 0; i < 8; i++) box(ink, 1.22 + i * 0.21, b.room.height + 0.65, 0.136, 0.82)
        } else {
          panel('#b17446', 0, b.room.height + 0.16, 4.7, 1.56)
          panel(ink, 0.04, b.room.height + 1.53, 4.98, 0.22)
          windowPane(p, 1.07, b.room.height + 0.45, 1.86, 0.83)
        }
      } else if (b.x0 > 5)
        line(
          '#555d5b',
          0.22,
          1,
          b.room.height,
          1,
          b.room.height + 0.9,
          4,
          b.room.height + 0.9,
          4,
          b.room.height,
        )
    }
  } else if (b.roof) gable(p, b)
  else if (b.balcony || b.platform) {
    panel(b.balcony ? ivory : brass, -w / 2, 1.07, w, 0.11)
    for (let i = 0.1; i < w; i += b.balcony ? 0.32 : 0.9) box(ink, i - w / 2, 0, 0.055, 1.1)
    if (b.balcony) item(p, 'plant', -0.47, 0.07, 0.89, 0.9)
    else
      for (let i = 0; i < w; i += 0.55)
        line('#c6a25d', 0.08, i - w / 2, -0.15, i - w / 2 + 0.31, 0.15)
  } else if (
    b.group === 'house' &&
    b.kind === 'post' &&
    (b.x0 < -16 || b.x0 > 7 || (b.x0 > 2 && b.y0 > 10))
  ) {
    const side = b.x0 < 0 ? -1 : 1
    p.c.scale(side, 1)
    brick(p, 0, -w / 2, 0.68, w, '#b46b4a')
    panel(ivory, -0.06, w / 2 - 0.35, 0.94, 0.34)
    if (b.x0 < -16 || b.x0 > 7) {
      panel('#a95f3b', 0.41, -1.94, 0.91, 3.56)
      windowPane(p, 0.54, -1.04, 0.64, 2.06)
      panel(ivory, 0.26, -1.38, 1.32, 0.21)
      panel('#40575f', 0.3, 1.56, 1.3, 0.29)
    }
  }
}

// Rasterize each unlit interior once. Large wall panels shed their opaque
// backing as the supporting ceiling distorts, leaving the true frame exposed.
function stamp(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(w * 45)
  canvas.height = Math.ceil(h * 45)
  const ctx = canvas.getContext('2d')
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, canvas.width / 2, canvas.height / 2)
  draw(pen(ctx))
  return { canvas, w, h }
}
function bake(b, bodies) {
  if (b.prop) {
    const base = b.machinePart ? bodies[b.id - 1] : b,
      cap = base.protected ? bodies[base.id + 1] : null
    const h = base.width + (cap?.machinePart ? cap.width : 0)
    const w = b.length
    return stamp(w, b.width + 0.86, (p) => {
      const { c } = p
      if (b.protected) {
        c.beginPath()
        c.rect(-w / 2, -b.width / 2, w, b.width)
        c.clip()
      }
      item(p, b.prop, -w / 2, -b.width / 2 - (b.machinePart ? base.width : 0), w, h)
    })
  }
  if (b.room || b.roof || b.balcony || b.platform || (b.kind === 'post' && b.group === 'house')) {
    const w = b.kind === 'post' ? 3.25 : b.length + 1.3
    const h = b.room ? b.room.height * 2 : b.roof ? 8 : b.kind === 'post' ? b.length : 3
    const skin = stamp(w, h, (p) => fittings(p, b))
    if (b.room) {
      const below = bodies.find(
        (m) => m.room && Math.abs(m.y0 - b.y0 + b.room.height) < 0.01 && m.x0 === b.x0,
      )
      skin.floor = below?.id
    }
    return skin
  }
}
const cache = new WeakMap()
// Inspect the relative pose, not absolute distance. A complete room
// falling as one piece should retain its windows. A sheared room tears
// from the sill toward the lintel. Only the hanging strip stays visible.
function tear(c, b, lower) {
  const h = b.room.height,
    w = b.length
  const x = b.x + h * Math.sin(b.a),
    y = b.y - h * Math.cos(b.a)
  const rest = lower && !lower.removed
  const displacement = Math.hypot(x - (rest ? lower.x : b.x0), y - (rest ? lower.y : b.y0 - h))
  const twist = Math.abs(Math.sin((b.a - (rest ? lower.a : 0)) / 2)) * w
  const damage = Math.min(1, (displacement + twist) / (0.52 * h))
  if (damage < 0.05) return
  c.beginPath()
  c.moveTo(-w, 2)
  c.lineTo(w, 2)
  for (let i = 0; i <= 14; i++) {
    const shard = 0.35 + (0.74 * ((3 * i + 5 * b.id) % 13)) / 13
    c.lineTo(w / 2 - (w * i) / 14, -h * (1 - damage) - damage * shard)
  }
  c.clip()
  c.globalAlpha *= 1 - 0.22 * damage
}
function place(c, b, skin, bodies) {
  if (!skin) return
  c.save()
  c.translate(b.x, b.y)
  c.rotate(b.a - b.a0)
  if (b.room) tear(c, b, bodies[skin.floor])
  c.drawImage(skin.canvas, -skin.w / 2, -skin.h / 2, skin.w, skin.h)
  c.restore()
}

const diagnostic = new Color()
function beam(c, b, architecture, stress, scale) {
  const half = b.length / 2,
    thick = b.width
  const steel = b.material === 'steel',
    depth = pitch * frontZ(b)
  const glass = b.group === 'glass'
  const color = glass
    ? '#287866'
    : steel
      ? '#36505a'
      : architecture
        ? b.group === 'block'
          ? '#965c3b'
          : '#763e2a'
        : '#c78448'
  c.save()
  c.translate(b.x, b.y - depth)
  c.rotate(b.a)
  c.fillStyle = steel ? '#1b3035' : '#382523'
  c.fillRect(-half, -thick * 0.64, b.length, thick * 1.25)
  if (stress) stressColor(b, diagnostic)
  c.fillStyle = stress ? diagnostic.getStyle() : color
  c.fillRect(-half, -thick * 0.48, b.length, thick)
  c.fillStyle = stress ? '#ffffff40' : glass ? '#d8ffff' : steel ? '#95acac' : '#f2b379'
  c.fillRect(-half, thick * 0.22, b.length, thick * 0.22)
  c.fillStyle = '#15111e56'
  c.fillRect(-half, -thick * 0.47, b.length, thick * 0.22)
  if (!architecture || b.broken || steel) {
    for (const e of b.ends) {
      const x = e.side * half,
        r = thick * 0.42
      c.fillStyle = e.alive ? ink : '#e2a46d'
      c.fillRect(x - r, -r, 2 * r, 2 * r)
      c.fillStyle = e.alive ? '#c6bdae' : oak
      c.beginPath()
      c.arc(x, 0, r * 0.58, 0, tau)
      c.fill()
      if (stress && e.connection >= 0.8) {
        c.strokeStyle = e.connection > 1 ? '#d60039' : '#f43685'
        c.lineWidth = Math.max(0.08, 1.6 / scale)
        c.beginPath()
        c.arc(x, 0, Math.max(0.19, 3.4 / scale), 0, tau)
        c.stroke()
      }
    }
  }
  c.restore()
}

function badge(p, x, y, s, locked, damaged) {
  const { c, disk, fill, line, box } = p
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  disk('#231c2040', 0.08, -0.13, 1.1)
  const color = damaged ? '#a62317' : locked ? '#945217' : '#087364'
  disk(damaged ? '#ffe1cc' : locked ? '#f8e8c9' : '#d8fae6', 0, 0, 1)
  if (locked) {
    line(color, 0.18, -0.32, 0.07, -0.32, 0.4, 0, 0.59, 0.32, 0.4, 0.32, 0.07)
    box(color, -0.51, -0.51, 1.02, 0.67)
  } else {
    fill(color, -0.67, 0.48, 0, 0.7, 0.67, 0.48, 0.56, -0.18, 0, -0.73, -0.56, -0.18)
    if (damaged) {
      line(ivory, 0.13, -0.24, -0.21, 0.24, 0.27)
      line(ivory, 0.13, 0.24, -0.21, -0.24, 0.27)
    } else line(ivory, 0.16, -0.33, 0.05, -0.09, -0.19, 0.31, 0.24)
  }
  c.restore()
}
function highlight(p, b, color, stage, size) {
  const { c, box, disk } = p
  c.save()
  c.translate(b.x, b.y - (b.prop ? 0 : pitch * frontZ(b)))
  c.rotate(b.a)
  box(color, -b.length / 2, -b.width * 0.59, b.length, b.width * 1.18)
  c.rotate(-b.a)
  if (stage != null) {
    disk(ivory, 0, 0, size * 1.15)
    disk(color, 0, 0, size)
    sign(p, String(stage + 1), 0, -size * 0.5, size * 1.36, ivory)
  }
  c.restore()
}
export function drawBuilding(c, state, hover, scale) {
  const { world, selected, view } = state
  const { bodies, level } = world
  const architecture = view !== 'structure' && view !== 'stress'
  const p = pen(c)
  let skins = cache.get(level)
  if (!skins) {
    skins = bodies.map((b) => bake(b, bodies))
    cache.set(level, skins)
  }
  c.save()
  if (!architecture) {
    // Suppress distant architecture so it cannot be confused with the cut plane.
    c.save()
    c.resetTransform()
    c.fillStyle = view === 'stress' ? '#102c34aa' : '#fcf5dc99'
    c.fillRect(0, 0, c.canvas.width, c.canvas.height)
    c.restore()
  }
  if (architecture) {
    for (const b of bodies) if (!b.removed && b.room) place(c, b, skins[b.id], bodies)
    for (const b of bodies) if (!b.removed && !b.room && !b.prop) place(c, b, skins[b.id], bodies)
  }
  for (const b of bodies)
    if (!b.removed && !b.prop) beam(c, b, architecture, view === 'stress', scale)
  for (const b of bodies)
    if (!b.removed && b.prop) {
      c.globalAlpha = architecture || b.protected ? 1 : 0.32
      place(c, b, skins[b.id], bodies)
    }
  c.globalAlpha = 1
  const breach = state.overlay ? state.checks.find((check) => check.side)?.culprit : null
  const size = Math.max(0.33, 8 / scale)
  for (const b of bodies) {
    if (b.removed) continue
    if (b.id === breach) {
      highlight(p, b, '#d63320', null, size)
      badge(p, b.x, b.y, size, false, true)
    }
    const stage = state.stages?.get(b.id) ?? 0
    if (selected.has(b.id) || (b.id === hover && !b.locked))
      highlight(
        p,
        b,
        selected.has(b.id) ? stages[stage] : '#ffdb54',
        selected.has(b.id) ? stage : null,
        size,
      )
    if (b.protected && !b.machinePart && (b.prop || b.room) && state.overlay) {
      badge(p, b.x + (b.prop ? 1.33 : 0), b.y + (b.prop ? 0.03 : -0.74), size, false, b.damaged)
    } else if (b.locked && !b.prop && !b.protected && state.mode === 'plan' && b.a0 > 0)
      badge(p, b.x, b.y, size * 0.9, true)
  }
  c.restore()
}
