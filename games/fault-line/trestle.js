// A member is a matched pair of timbers across the two bents, or a pair
// of rails. All hardware moves with its parent, including after fracture.
import * as T from './vendor/three.module.js'

const paint = {
  post: 0xc5814a,
  brace: 0xd79659,
  sill: 0xb4703e,
  girder: 0xa56339,
  deck: 0xa96839,
  tie: 0xcd8c4e,
  rail: 0x596274,
}
const colors = new Map()
function tint(hex) {
  if (!colors.has(hex)) colors.set(hex, new T.Color(hex))
  return colors.get(hex)
}
function rng(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

// All dimensions in metres. Pick the forward face of each matched pair.
// Both diagonals in an X sit on opposite sides of a timber upright.
export function frontZ(b) {
  if (b.kind === 'rail') return 0.85
  if (b.kind === 'tie' && Math.abs(Math.cos(b.a0 ?? b.a)) > 0.45) return 1.14
  if (b.kind === 'brace') return Math.sin(2 * (b.a0 ?? b.a)) > 0 ? 1.79 : 1.03
  return 1.4
}

function texture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// A small, reusable texture for cut timber. Grain wanders around knots,
// with occasional checks and light streaks. A separate end-grain region
// keeps the growth rings aligned even on square transverse ties.
function grain() {
  const random = rng(256)
  return texture(1024, 256, (c, w, h) => {
    c.fillStyle = '#faefe6'
    c.fillRect(0, 0, w, h)
    const knots = [
      [174, 42],
      [550, 118],
      [685, 51],
    ]
    for (let i = 0; i < 110; i++) {
      const y0 = random() * 142 - 7
      const x0 = random() * 960 - 200,
        x1 = x0 + 120 + random() * 270
      c.beginPath()
      for (let x = x0; x < x1; x += 4) {
        let y = y0 + 1.8 * Math.sin(x * 0.017 + y0 * 0.15) + 1.4 * Math.cos(x * 0.035)
        for (const [kx, ky] of knots) {
          const d = y0 - ky
          y += d * 1.6 * Math.exp(-((x - kx) ** 2 * 0.00028 + d * d * 0.0028))
        }
        c.lineTo(x, y + random() * 0.6)
      }
      c.strokeStyle = i % 9 ? 'rgba(45,7,0,' + (0.035 + random() * 0.15) + ')' : '#fffbdebf'
      c.lineWidth = random() * 3.5 + 0.65
      c.stroke()
    }
    for (const [x, y] of knots) {
      c.fillStyle = '#60140061'
      c.beginPath()
      c.ellipse(x, y, 17, 6, 0.08, 0, 2 * Math.PI)
      c.fill()
      c.strokeStyle = '#7726006e'
      c.beginPath()
      c.ellipse(x, y, 27, 9, 0.08, 0, 2 * Math.PI)
      c.stroke()
    }
    for (let i = 0; i < 330; i++) {
      c.fillStyle = i % 3 ? '#4b160019' : '#fffee276'
      c.fillRect(random() * w, random() * 128, 1 + random() ** 4 * 70, random() * 2 + 0.5)
    }
    for (const [x0, x1] of [
      [0, 180],
      [w, w - 180],
    ]) {
      const g = c.createLinearGradient(x0, 0, x1, 0)
      g.addColorStop(0, '#210c0077')
      g.addColorStop(0.3, '#25050026')
      g.addColorStop(1, '#15080000')
      c.fillStyle = g
      c.fillRect(Math.min(x0, x1), 0, 180, 132)
    }
    c.fillStyle = '#f8e9ce'
    c.fillRect(0, 132, 128, 124)
    for (let r = 7; r <= 92; r += 3 + random() * 9) {
      c.strokeStyle = '#562d1743'
      c.beginPath()
      c.ellipse(50 + random() * 4, 204, r, r * 1.14, 0.35, 0, 2 * Math.PI)
      c.stroke()
    }
  })
}

// Hex nuts all face the fixed camera. Stamp their bevel and dark washer
// into one alpha-tested texture, saving 34,000 subpixel triangles.
export function fastener() {
  return texture(64, 64, (c) => {
    c.fillStyle = '#19171a'
    c.beginPath()
    c.arc(32, 32, 31, 0, 2 * Math.PI)
    c.fill()
    for (const [radius, y, color] of [
      [25, 33, '#262321'],
      [21, 32, '#726253'],
      [19, 30, '#dbc6a4'],
      [16, 31, '#b2a893'],
    ]) {
      c.beginPath()
      for (let i = 0; i < 6; i++)
        c.lineTo(
          32 + radius * Math.cos((i * Math.PI) / 3),
          y + radius * Math.sin((i * Math.PI) / 3),
        )
      c.fillStyle = color
      c.fill()
    }
  })
}
export function marker() {
  return texture(96, 96, (c) => {
    c.strokeStyle = '#fdfaf1'
    c.lineWidth = 7
    c.fillStyle = '#e33520'
    c.beginPath()
    c.arc(48, 48, 43, 0, Math.PI * 2)
    c.fill()
    c.stroke()
    c.lineCap = 'round'
    c.lineWidth = 9
    c.beginPath()
    c.moveTo(32, 32)
    c.lineTo(64, 64)
    c.moveTo(64, 32)
    c.lineTo(32, 64)
    c.stroke()
  })
}

// Extrude a chamfered octagon to give the exposed arrises a narrow glint
// and preserve the silhouette of each beam when the view is zoomed in.
function beam() {
  const corners = [
    [-0.5, -0.41],
    [-0.41, -0.5],
    [0.41, -0.5],
    [0.5, -0.41],
    [0.5, 0.41],
    [0.41, 0.5],
    [-0.41, 0.5],
    [-0.5, 0.41],
  ]
  const xyz = [],
    uv = [],
    indices = []
  for (let i = 0; i < 8; i++) {
    const [y, z] = corners[i],
      [u, v] = corners[(i + 1) % 8],
      n = xyz.length / 3
    xyz.push(-0.5, y, z, -0.5, u, v, 0.5, u, v, 0.5, y, z)
    uv.push(0, 0.52, 0, 0.99, 1, 0.99, 1, 0.52)
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  for (const sign of [-1, 1]) {
    const n = xyz.length / 3
    for (const [y, z] of corners) {
      xyz.push(sign * 0.5, y, z)
      uv.push(0.0625 + 0.11 * y, 0.25 + 0.43 * z)
    }
    for (let i = 1; i < 7; i++)
      indices.push(n, n + i + (sign < 0 ? 1 : 0), n + i + (sign > 0 ? 1 : 0))
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function stressColor(b, color) {
  const u = Math.min(1, b.memberUtil || 0)
  color
    .copy(tint(0xe1e6d4))
    .lerp(tint(b.memberAxial > 0 ? 0x0871df : 0xef6905), Math.min(1, u / 0.82) ** 0.67)
  if (u > 0.82) color.lerp(tint(0xe31f21), (u - 0.82) / 0.18)
}

// Stream combined world transforms directly into a few instance buffers.
// One draw per shared geometry/material, regardless of simulated count.
function batch(scene, g, material, capacity, cast = true) {
  const mesh = new T.InstancedMesh(g, material, capacity)
  mesh.frustumCulled = false
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.castShadow = cast
  mesh.receiveShadow = true
  mesh.count = 0
  scene.add(mesh)
  return mesh
}
function instance(mesh, x, y, z, sx, sy, sz, c, s, shade, lum) {
  const n = mesh.count++
  const a = mesh.instanceMatrix.array,
    i = 16 * n
  a[i] = c * sx
  a[i + 1] = s * sx
  a[i + 4] = -s * sy
  a[i + 5] = c * sy
  a[i + 10] = sz
  a[i + 12] = x
  a[i + 13] = y
  a[i + 14] = z
  mesh.instanceColor.setXYZ(n, shade.r * lum, shade.g * lum, shade.b * lum)
}
function commit(mesh) {
  if (!mesh.count) return
  mesh.instanceMatrix.clearUpdateRanges()
  mesh.instanceMatrix.addUpdateRange(0, 16 * mesh.count)
  mesh.instanceMatrix.needsUpdate = true
  mesh.instanceColor.clearUpdateRanges()
  mesh.instanceColor.addUpdateRange(0, 3 * mesh.count)
  mesh.instanceColor.needsUpdate = true
}

// Dressed stone plinths follow the physical foundation rectangles. A
// recessed mortar core fills the joints between their staggered courses.
function ashlar() {
  const corners = [
    [-0.5, -0.42],
    [-0.455, -0.5],
    [0.455, -0.5],
    [0.5, -0.42],
    [0.5, 0.42],
    [0.455, 0.5],
    [-0.455, 0.5],
    [-0.5, 0.42],
  ]
  const xyz = [],
    indices = [],
    uv = []
  function vertex(i, inset, z) {
    const [x, y] = corners[i % 8]
    const a = x * (1 - 0.054 * inset),
      b = y * (1 - 0.113 * inset)
    xyz.push(a, b, z)
    uv.push(0.5 + a, 0.5 + b)
  }
  for (let k = 0; k < 8; k++) {
    const n = xyz.length / 3
    vertex(k, 0, -0.5)
    vertex(k + 1, 0, -0.5)
    vertex(k + 1, 0, 0.491)
    vertex(k, 0, 0.491)
    vertex(k, 0, 0.491)
    vertex(k + 1, 0, 0.491)
    vertex(k + 1, 1, 0.5)
    vertex(k, 1, 0.5)
    for (const i of [n, n + 4]) indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  const n = xyz.length / 3
  for (let i = 0; i < 8; i++) vertex(i, 1, 0.5)
  for (let i = 1; i < 7; i++) indices.push(n, n + i, n + i + 1)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
function stone() {
  const random = rng(2824)
  return texture(128, 64, (c, w, h) => {
    c.fillStyle = '#fffef8'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 325; i++) {
      const x = random() * w,
        y = random() * h,
        size = random() ** 6 * 20 + 1
      c.fillStyle = i % 3 ? '#51210311' : '#502c0b17'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + size, y - random() * size * 0.5)
      c.lineTo(x + size * 0.43, y + size * 0.45)
      c.fill()
    }
  })
}
function railwayGuard() {
  return texture(48, 128, (c, w, h) => {
    c.fillStyle = '#2a3437'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#ffc14b'
    c.transform(1, -0.54, 0, 1, 0, 0)
    for (let i = 0; i < h + 32; i += 34) c.fillRect(0, i, w, 17)
  })
}
function masonry(scene, level, prism) {
  const random = rng(982)
  const { foundations } = level
  const wall = batch(
    scene,
    ashlar(),
    new T.MeshLambertMaterial({ map: stone() }),
    foundationCapacity(foundations),
  )
  const basePlate = batch(scene, prism, new T.MeshLambertMaterial(), foundations.length * 8)
  const guards = batch(
    scene,
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({ map: railwayGuard() }),
    foundations.length,
  )
  for (const f of foundations) {
    const { x, y, width: w, height: h } = f
    const base = y - h * 0.5
    const course = Math.max(1, Math.round(h / 0.55)),
      dh = h / course
    const z = 4.35
    instance(basePlate, x, y, 0, w - 0.081, h - 0.035, z - 0.095, 1, 0, tint(0x706964), 1)
    const top = base + h
    if (Math.abs(x) > level.span * 0.49) {
      instance(basePlate, x, top + 0.31, 2.08, 0.13, 1.21, 0.155, 1, 0, tint(0x564637), 1)
      instance(basePlate, x, top + 1.02, 2.08, 0.54, 1.31, 0.153, 1, 0, tint(0x322828), 1)
      instance(guards, x, top + 1.02, 2.16, 0.44, 1.23, 1, 1, 0, tint(0xffffff), 1)
    } else {
      instance(basePlate, x, top + 0.03, 0, 1.03, 0.14, 4, 1, 0, tint(0x363836), 1)
      for (const side of [-1, 1]) {
        instance(
          basePlate,
          x + side * 0.384,
          top + 0.129,
          1.72,
          0.12,
          0.105,
          0.132,
          1,
          0,
          tint(0x687178),
          1,
        )
        instance(
          basePlate,
          x + side * 0.384,
          top + 0.129,
          -1.72,
          0.12,
          0.105,
          0.132,
          1,
          0,
          tint(0x687178),
          1,
        )
      }
    }
    for (let i = 0; i < course; i++) {
      const cap = i === course - 1
      const n = Math.max(1, Math.round(w / (cap ? 2.6 : i % 2 ? 1.45 : 1)))
      let left = x - w * 0.5
      for (let j = 0; j < n; j++) {
        const end =
          j === n - 1
            ? x + w * 0.5
            : x - w * 0.5 + ((j + 1 + (i % 2 ? 0.23 : -0.23) + 0.16 * (random() - 0.5)) * w) / n
        const offset = cap ? 0.1 : 0.027 * (random() - 0.5)
        const width = end - left - 0.018 + offset
        const shade = base + dh * i < 0.12 ? 0x827e70 : cap ? 0xddc9aa : 0xb6aa99
        const ao = 0.79 + 0.33 * random()
        instance(
          wall,
          (left + end) / 2,
          base + (i + 0.5) * dh,
          0,
          width,
          dh - 0.019,
          z + random() * 0.045 + (cap ? 0.18 : 0),
          1,
          0,
          tint(shade),
          ao,
        )
        left = end
      }
    }
  }
  commit(wall)
  commit(basePlate)
  commit(guards)
}
function foundationCapacity(foundations) {
  return foundations.reduce(
    (n, { width, height }) => n + 1 + Math.ceil(height / 0.55) * Math.ceil(width),
    0,
  )
}

// Structural members, cross ties and hardware share a local coordinate
// frame. Precompute their offsets, material variation and finish once.
export function detail(b, groups) {
  const { wood, metal, bolt } = groups
  const parts = []
  const { kind, length: L, width: h } = b
  const a = L / 2,
    z = frontZ(b)
  const grain = rng((b.id + 5) * 1161)
  const woodTone = paint[kind] || paint.girder
  const light = 0.82 + 0.31 * grain()
  const d = kind === 'post' ? 0.52 : kind === 'brace' ? 0.21 : kind === 'tie' ? 0.24 : 0.39
  const steel = 0x414851,
    bright = 0xc7bfaf
  const front = z + d * 0.5
  function part(mesh, x, y, z, width, height, depth, hex, lum = 1, active = false) {
    const reverse = mesh === wood && grain() < 0.5 ? -1 : 1
    parts.push({
      mesh,
      x,
      y,
      z,
      width: reverse * width,
      height: reverse * height,
      depth,
      color: tint(hex),
      lum,
      active,
    })
  }
  function stud(x, y, z, r = 0.1) {
    part(bolt, x, y, z + 0.036, r * 1.5, r * 1.5, 1, 0xffffff)
  }
  if (kind === 'rail') {
    for (const plane of [-z, z]) {
      const lit = plane > 0 ? 1 : 0.66
      part(metal, 0, -h * 0.4, plane, L, h * 0.22, 0.21, steel, lit, true)
      part(metal, 0, 0, plane, L, h, 0.087, paint.rail, lit, true)
      part(metal, 0, h * 0.39, plane, L, h * 0.28, 0.15, bright, lit, true)
    }
    // The rail's simulated anchors sit on the centre line of the deck.
    // Keep the angle clip on the rail if the sleeper beneath it disappears.
    for (const side of [-1, 1]) {
      if (b.broken && (!b.breakSide || b.breakSide === side)) continue
      const x = side * (a - 0.094)
      part(metal, x, 0, z + 0.065, 0.174, 0.113, 0.04, 0x333837)
      stud(x, 0, z + 0.09, 0.055)
      part(metal, x, -0.29, z, 0.13, 0.47, 0.112, steel)
      part(metal, x, -0.55, z, 0.18, 0.082, 1.33, steel)
    }
  } else {
    for (const plane of [-z, z]) {
      part(wood, 0, 0, plane, L, h, d, woodTone, light * (plane > 0 ? 1 : 0.43), true)
    }
    if (kind === 'deck') {
      const ties = Math.max(1, Math.round(L / 0.63)),
        stride = L / ties
      for (let i = 0; i < ties; i++) {
        const x = (i + 0.5) * stride - a
        part(wood, x, 0.36, 0, 0.28, 0.2, 3.65, 0xc18c5b, 0.78 + 0.37 * grain(), true)
        part(metal, x, 0.454, 0.85, 0.18, 0.04, 0.39, steel)
        part(metal, x, 0.454, -0.85, 0.18, 0.04, 0.39, steel)
      }
      part(metal, 0, 0.245, 1.4, L, 0.065, 0.49, 0x664439)
      part(wood, 0, -0.128, front, L, 0.19, 0.05, 0x8c4d32, 1, true)
    }
    for (const side of [-1, 1]) {
      if (b.broken && (!b.breakSide || b.breakSide === side)) continue
      const x = side * (a - 0.26)
      if (kind === 'sill') {
        // Transverse joint caps bind the two sides at each tower floor.
        part(wood, x, 0, 0, 0.53, 0.47, 3.84, 0x985939, 0.93, true)
        part(metal, x, 0, 1.92, 0.36, 0.32, 0.06, steel)
        stud(x, 0, 1.97, 0.134)
      } else if (kind === 'post') {
        part(metal, x, 0, z, 0.38, h + 0.075, d + 0.052, steel)
        part(metal, x - side * 0.22, 0, z, 0.052, h + 0.077, d + 0.068, 0x736357)
        stud(x, 0, front + 0.05, 0.135)
      } else if (kind === 'deck' || kind === 'girder') {
        const lip = kind === 'deck' ? 0.08 : 0.025
        part(metal, x, 0, front + lip, 0.46, h * 0.81, 0.074, steel)
        for (const i of [-1, 1])
          for (const j of [-1, 1]) {
            stud(x + i * 0.125, j * h * 0.206, front + lip + 0.041, 0.074)
          }
      } else {
        const p = side * (a - (kind === 'tie' ? 0.52 : 0.42))
        part(metal, p, 0, front, 0.42, h * 0.83, 0.044, steel)
        stud(p - side * 0.104, 0, front + 0.03, 0.085)
        stud(p + side * 0.104, 0, front + 0.03, 0.085)
      }
    }
    // Torn fibres stay with the timber. Their small splinters don't
    // extend the physical collision hull.
    if (b.broken)
      for (const side of [-1, 1]) {
        if (b.breakSide && b.breakSide !== side) continue
        for (let k = 0; k < 6; k++) {
          const len = 0.07 + 0.28 * grain()
          part(
            wood,
            side * a,
            ((k - 2.5) * h) / 6,
            z,
            len,
            h / 6,
            d * (0.7 + 0.26 * grain()),
            0xe1ad71,
            0.71 + 0.4 * grain(),
          )
        }
      }
  }
  return {
    parts,
    L,
    broken: b.broken,
    breakSide: b.breakSide,
    z: kind === 'rail' ? z + 0.111 : front + 0.025,
  }
}

export const markShift = { brace: 0.165, rail: -0.15, deck: 0.15 }
export function hatched() {
  return texture(512, 32, (c, w, h) => {
    c.fillStyle = '#e62e1a'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#ffecd3'
    c.fillRect(0, 0, w, 2)
    c.fillRect(0, h - 2, w, 2)
    c.transform(1, 0, -0.55, 1, 0, 0)
    for (let i = 0; i <= w + 32; i += 32) c.fillRect(i, 0, 6, h)
  })
}
export function createTrestle(scene, level) {
  const count = level.members.length
  const prism = beam()
  const cube = new T.BoxGeometry()
  const plane = new T.PlaneGeometry()
  const iron = new T.MeshLambertMaterial()
  const groups = {
    wood: batch(scene, prism, new T.MeshLambertMaterial({ map: grain() }), count * 18),
    metal: batch(scene, cube, iron, count * 20, false),
    bolt: batch(
      scene,
      plane,
      new T.MeshLambertMaterial({ map: fastener(), alphaTest: 0.5 }),
      count * 8,
      false,
    ),
  }
  const hatch = batch(scene, plane, new T.MeshBasicMaterial({ map: hatched() }), count, false)
  const badge = batch(
    scene,
    plane,
    new T.MeshBasicMaterial({ map: marker(), alphaTest: 0.4, depthTest: false }),
    count,
    false,
  )
  badge.renderOrder = 2
  const warning = batch(
    scene,
    new T.RingGeometry(0.27, 0.45, 20),
    new T.MeshBasicMaterial({ depthTest: false }),
    count * 2,
    false,
  )
  warning.renderOrder = 3
  const batches = [...Object.values(groups), hatch, badge, warning]
  masonry(scene, level, prism)
  const cache = []
  const diagnostic = new T.Color()
  // Still frames only redraw the existing GPU buffers during camera moves
  // and ambient animation. The live simulation always uses current poses.
  const last = new Float64Array(count * 5).fill(NaN)
  return function update(bodies, selected, hover, stress) {
    let dirty = false
    for (const b of bodies) {
      const i = b.id * 5,
        mode =
          +b.removed +
          2 * selected.has(b.id) +
          4 * (b.id === hover) +
          8 * !!b.broken +
          16 * (b.breakSide || 0)
      const load = stress ? (b.memberAxial > 0 ? 1 : -1) * (1 + b.memberUtil + b.connection) : 0
      if (
        last[i] === b.x &&
        last[i + 1] === b.y &&
        last[i + 2] === b.a &&
        last[i + 3] === mode &&
        last[i + 4] === load
      )
        continue
      dirty = true
      last[i] = b.x
      last[i + 1] = b.y
      last[i + 2] = b.a
      last[i + 3] = mode
      last[i + 4] = load
    }
    if (!dirty) return
    for (const batch of batches) batch.count = 0
    for (const b of bodies) {
      if (b.removed) continue
      const id = b.id
      let record = cache[id]
      if (
        !record ||
        record.L !== b.length ||
        record.broken !== b.broken ||
        record.breakSide !== b.breakSide
      )
        record = cache[id] = detail(b, groups)
      const c = Math.cos(b.a),
        s = Math.sin(b.a)
      const cut = selected.has(id),
        hot = hover === id
      let override = null
      if (cut) override = tint(hot ? 0xff8654 : 0xfb3421)
      else if (hot) override = tint(0xffdc59)
      else if (stress) {
        stressColor(b, diagnostic)
        override = diagnostic
      }
      if (stress)
        for (const e of b.ends)
          if (e.connection >= 0.8)
            instance(
              warning,
              b.x + c * e.x - s * e.y,
              b.y + s * e.x + c * e.y,
              record.z + 0.1,
              1,
              1,
              1,
              1,
              0,
              tint(e.connection >= 1 ? 0xd60039 : 0xf43685),
              1,
            )
      const offset = (id % 19) * 0.00065
      for (const p of record.parts) {
        const lit = p.active && override
        instance(
          p.mesh,
          b.x + c * p.x - s * p.y,
          b.y + s * p.x + c * p.y,
          p.z + offset,
          p.width,
          p.height,
          p.depth,
          c,
          s,
          lit || p.color,
          lit ? p.lum * 1.48 : p.lum,
        )
      }
      if (cut) {
        instance(
          hatch,
          b.x,
          b.y,
          record.z + offset,
          b.length,
          b.width + 0.066,
          1,
          c,
          s,
          tint(0xffffff),
          1,
        )
        // Back and front cuts remain distinguishable even at X junctions.
        const move = b.length * (markShift[b.kind] || 0)
        instance(
          badge,
          b.x + c * move,
          b.y + s * move,
          record.z + 0.12,
          0.92,
          0.94,
          1,
          1,
          0,
          tint(hot ? 0xffef76 : 0xffffff),
          1,
        )
      }
    }
    for (const mesh of batches) commit(mesh)
  }
}
