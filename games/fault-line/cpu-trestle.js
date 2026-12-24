// The software renderer uses exactly the same local geometry, depth
// layers, diagnostics and selection markers as the WebGL path. The small
// details are baked in the rest pose, then carried by each moving member.
import { Color } from './vendor/three.module.js'
import { detail, frontZ, markShift, fastener, marker, hatched, stressColor } from './trestle.js'

const pitch = Math.tan(0.21)
const resolution = 52
const meshes = { wood: 1, metal: 2, bolt: 3 }
const cache = []
const layers = [[], [], [], []]
let nut, stamp, stripes

// Match WebGL’s lighting in the sun, shadowing the ends under the plates.
function face(p, amount) {
  return p.color
    .clone()
    .multiplyScalar(p.lum * amount)
    .getStyle()
}

function polygon(c, x, y, w, h, dx, dy, color) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x + dx, y + dy)
  c.lineTo(x + w + dx, y + h + dy)
  c.lineTo(x + w, y + h)
  c.fill()
}

function decorate(c, b, p, ref, primary) {
  const angle = b.a0 ?? b.a
  const u = Math.sin(angle) * pitch,
    v = Math.cos(angle) * pitch
  const w = Math.abs(p.width),
    h = Math.abs(p.height)
  const isBolt = p.mesh === meshes.bolt,
    z = p.z - ref + (isBolt ? 0 : p.depth * 0.5)
  const x = p.x - w * 0.5 - z * u,
    y = p.y - h * 0.5 - z * v
  if (isBolt) {
    c.drawImage(nut, x, y, w, h)
    return
  }
  // Top and end facets, including the ties that span both bents.
  if (p.mesh === meshes.wood) {
    polygon(c, x, y + (v > 0 ? h : 0), w, 0, u * p.depth, v * p.depth, face(p, 1.16))
    polygon(c, x + (u > 0 ? w : 0), y, 0, h, u * p.depth, v * p.depth, face(p, 0.69))
  }
  if (!primary) {
    c.fillStyle = p.active && w === b.length ? '#30180352' : face(p, 0.78)
    c.fillRect(x, y, w, h)
  }
  if (p.mesh === meshes.wood) {
    if (w > 1.1 && primary) {
      // Paint a few fibres, checks and darkened edges over the live tint.
      const g = c.createLinearGradient(x, 0, x + w, 0)
      g.addColorStop(0, '#3112007a')
      g.addColorStop(0.2, '#31120008')
      g.addColorStop(0.8, '#31120008')
      g.addColorStop(1, '#3112007a')
      c.fillStyle = g
      c.fillRect(x, y, w, h)
      for (let i = 0; i < 19; i++) {
        const t = (i * 0.415 + b.id * 0.173) % 1,
          r = (i * 0.317 + b.id * 0.589) % 1
        c.fillStyle = i % 3 ? '#30130524' : '#ffdea932'
        c.fillRect(x + t * w, y + 0.93 * r * h, (1 - t) * w * (0.04 + 0.28 * r), 0.014)
      }
      c.fillStyle = '#4010004d'
      c.beginPath()
      c.ellipse(
        x + w * (0.16 + ((b.id * 0.317) % 0.66)),
        y + h * 0.51,
        0.077,
        h * 0.043,
        0.05,
        0,
        2 * Math.PI,
      )
      c.fill()
    }
    c.fillStyle = '#ffe5ae55'
    c.fillRect(x, y + h * 0.92, w, h * 0.08)
    c.fillStyle = '#35120970'
    c.fillRect(x, y, w, h * 0.107)
  } else {
    c.fillStyle = '#e8ebef56'
    c.fillRect(x, y + h * 0.85, w, 0.15 * h)
  }
}

// The centre of the main face stays transparent. Fill underneath it with
// the live stress colour rather than rebuilding a texture every frame.
function bake(b) {
  const z = frontZ(b)
  const { parts } = detail(b, meshes)
  const main = parts.find((p) => p.z > 0 && p.active && p.y === 0)
  const len = b.length + 0.5
  const top = b.kind === 'deck' ? 1.39 : b.kind === 'sill' ? 1.08 : 0.51
  const bottom = b.kind === 'rail' ? 0.68 : 0.47
  const image = document.createElement('canvas')
  image.width = Math.ceil(len * resolution)
  image.height = Math.ceil((top + bottom) * resolution)
  const c = image.getContext('2d', { willReadFrequently: true })
  c.setTransform(resolution, 0, 0, resolution, len * 0.5 * resolution, bottom * resolution)
  for (const p of parts) {
    if (p.z >= 0) decorate(c, b, p, z, p === main)
  }
  const layer = b.kind === 'rail' ? 3 : z > 1.6 || b.kind === 'sill' ? 2 : z < 1.35 ? 0 : 1
  return {
    image,
    z,
    layer,
    len,
    bottom,
    top,
    side: b.breakSide,
    base: face(main, 0.667),
    dark: face(main, 0.295),
    ink: '',
  }
}

const palette = new Map()
const scratch = new Color()
function diagnostic(b) {
  const key = Math.round(Math.min(1, b.memberUtil) * 100) + 101 * Math.sign(b.memberAxial)
  if (!palette.has(key)) {
    stressColor(b, scratch)
    palette.set(key, scratch.getStyle())
  }
  return palette.get(key)
}

// Clip each wet member at the surface in its own local coordinates so
// beams passing in front of submerged wreckage retain their dry finish.
function water(ctx, b, skin, stress, front) {
  const deck = front && b.kind === 'deck'
  if (b.y > Math.abs(skin.s) * b.length * 0.5 + (deck ? skin.top : b.width * 0.5)) return
  ctx.save()
  ctx.beginPath()
  ctx.rect(-b.length * 0.5, -b.width * 0.5 - 0.04, b.length, b.width + 0.04)
  if (deck) {
    const n = Math.max(1, Math.round(b.length / 0.63))
    for (let i = 0; i < n; i++)
      ctx.rect(((i + 0.5) * b.length) / n - b.length * 0.5 - 0.14, 0.17, 0.28, 0.99)
  }
  ctx.clip()
  ctx.rotate(-b.a)
  ctx.fillStyle = stress ? '#21899267' : '#208998c7'
  ctx.fillRect(-b.length, -b.y - 80, b.length * 2, 80)
  ctx.fillStyle = '#adfff57c'
  ctx.fillRect(-b.length, -b.y - 0.05, b.length * 2, 0.067)
  ctx.restore()
}

// Bake translation, rotation and the camera projection into one transform
// on each pass. Depth sits in camera coordinates, outside the rotation.
function pose(ctx, t, b, skin, sign) {
  ctx.setTransform(
    t.a * skin.c,
    t.d * skin.s,
    -t.a * skin.s,
    t.d * skin.c,
    t.e + t.a * b.x,
    t.f + t.d * (b.y - sign * pitch * skin.z),
  )
}

export function drawTrestle(ctx, bodies, selected, hover, stress, scale) {
  if (!nut) {
    nut = fastener().image
    stamp = marker().image
    stripes = hatched().image
  }
  for (const layer of layers) layer.length = 0
  const t = ctx.getTransform()
  const width = ctx.canvas.width,
    height = ctx.canvas.height
  ctx.save()
  for (const b of bodies) {
    if (b.removed || b.reservoir) continue
    const id = b.id
    const pad = scale * (b.length * 0.5 + 1.5)
    const x = t.e + b.x * t.a,
      y = t.f + b.y * t.d
    if (x < -pad || x > width + pad || y < -pad || y > height + pad) continue
    const slot = (cache[id] ??= {})
    if (!b.broken && !slot.whole) slot.whole = bake(b)
    if (b.broken && (!slot.broken || slot.broken.side !== b.breakSide)) slot.broken = bake(b)
    const skin = (slot.current = b.broken ? slot.broken : slot.whole)
    skin.ink = selected.has(id)
      ? '#ff3924'
      : hover === id
        ? '#ffdb54'
        : stress
          ? diagnostic(b)
          : null
    skin.c = Math.cos(b.a)
    skin.s = Math.sin(b.a)
    layers[skin.layer].push(b)
    // The rear truss reads through openings in the front truss.
    pose(ctx, t, b, skin, -1)
    ctx.fillStyle = skin.ink || skin.dark
    ctx.fillRect(-b.length * 0.5, -b.width * 0.54, b.length, b.width * 1.1)
    ctx.fillStyle = skin.ink ? '#2b10003d' : '#00000023'
    ctx.fillRect(-b.length * 0.5, -b.width * 0.54, b.length, b.width * 0.95)
    if (b.wet) water(ctx, b, skin, stress)
  }
  for (const layer of layers)
    for (const b of layer) {
      const skin = cache[b.id].current
      pose(ctx, t, b, skin, 1)
      ctx.fillStyle = skin.ink || skin.base
      ctx.fillRect(-b.length * 0.5, -b.width * 0.5 - 0.04, b.length, b.width + 0.04)
      ctx.drawImage(skin.image, -skin.len * 0.5, -skin.bottom, skin.len, skin.top + skin.bottom)
      if (b.wet) water(ctx, b, skin, stress, true)
      if (selected.has(b.id)) {
        const h = b.width + 0.066
        ctx.drawImage(stripes, -b.length * 0.5, -h * 0.5, b.length, h)
      }
    }
  ctx.setTransform(t)
  if (stress)
    for (const b of bodies)
      if (!b.removed)
        for (const e of b.ends)
          if (e.connection >= 0.8) {
            ctx.strokeStyle = e.connection >= 1 ? '#d60039' : '#f43685'
            ctx.lineWidth = Math.max(1.5 / scale, 0.18)
            ctx.beginPath()
            ctx.arc(
              b.x + b.c * e.x - b.s * e.y,
              b.y + b.s * e.x + b.c * e.y - pitch * frontZ(b),
              Math.max(3 / scale, 0.36),
              0,
              Math.PI * 2,
            )
            ctx.stroke()
          }
  for (const layer of layers)
    for (const b of layer)
      if (selected.has(b.id)) {
        const skin = cache[b.id].current
        const move = b.length * (markShift[b.kind] || 0)
        ctx.drawImage(
          stamp,
          b.x + skin.c * move - 0.46,
          b.y - pitch * skin.z + skin.s * move - 0.47,
          0.92,
          0.94,
        )
      }
  ctx.restore()
}
