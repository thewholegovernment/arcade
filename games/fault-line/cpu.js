// for projected scenes. The two plates are
// renders of the same valley and masonry through the orthographic camera.
// All moving geometry still projects from the simulation every frame.
import * as places from './places.js'
import { drawBuilding } from './architecture.js'
import { landscape, trim, weather } from './landscape.js'
import { viewpoint, framing } from './camera.js'
import { drawTrestle } from './cpu-trestle.js'
import { tuning } from './materials.js'

function load(src) {
  const image = new Image()
  image.src = src
  return image
}
const cos = Math.cos(0.21),
  sin = Math.sin(0.21)
function atmosphere(c, t) {
  // Flow highlights confined to the central channel.
  c.lineCap = 'round'
  for (let i = 0; i < 113; i++) {
    const x = Math.sin(i * 3817) * 7.4
    const y = 3 - ((i * 2.731 + t * 0.53) % 18)
    const v = (Math.cos(i * 571 + t * 1.87) + 1) * 0.21
    c.fillStyle = 'rgba(217,253,255,' + v + ')'
    c.fillRect(x + (y > 0 ? y * 0.3 : 0), y, 0.25 + (i % 7) * 0.09, 0.04 + 0.064 * v)
  }
  for (let i = 0; i < 12; i++) {
    const x = -35 + ((t * 0.86 + i * 13.51) % 70)
    const y = 11 + Math.sin(i * 2341) * 8 + Math.sin(t * 0.45 + i) * 1.35
    c.fillStyle = 'rgba(239,200,92,' + (0.4 + 0.32 * Math.cos(t * 0.92 + i)) + ')'
    c.fillRect(x, y, 0.18, 0.06)
  }
}
function spray() {
  const pool = []
  let last = -10,
    power = 0
  function emit(e) {
    const t = e.tick * tuning.dt,
      wet = e.type === 'water',
      impact = e.type === 'hit' || e.type === 'ground'
    if (e.type === 'ground' && e.power > 1.7 && t - last > 0.35) {
      last = t
      power = e.power
    }
    if (pool.length >= 460) return
    let seed = e.id * 1381 + e.tick
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
    if (wet) pool.push({ type: 'ripple', x: e.x, y: e.y, t, size: e.power, life: 1.2 })
    for (let i = 0; i < (wet ? 2 : 1); i++)
      pool.push({
        type: 'dust',
        t,
        x: e.x + random() - 0.5,
        y: e.y - 0.28,
        life: 0.52 + 0.25 * random(),
        size: (impact ? 1.1 : 0.75) * e.power,
        color: wet ? '#f1ffff' : '#f9e1b8',
      })
    for (let i = 0; i < (wet ? 11 : 3) * e.power; i++) {
      pool.push({
        type: 'chip',
        t,
        x: e.x,
        y: e.y - 0.3,
        vx: (random() - 0.5) * e.power * 4,
        vy: (1 + random() * 4) * (wet ? 1.6 : 1),
        life: 0.23 + 0.72 * random(),
        size: (wet ? 0.17 : 0.38) * random() + 0.07,
        color: wet ? '#e8ffff' : e.material === 'steel' ? '#646975' : i % 2 ? '#a15d2e' : '#e29e53',
      })
    }
  }
  function draw(c, t) {
    c.save()
    for (let i = pool.length - 1; i >= 0; i--) {
      const p = pool[i],
        age = t - p.t,
        f = age / p.life
      if (f >= 1) {
        pool[i] = pool.at(-1)
        pool.pop()
        continue
      }
      c.globalAlpha = 1 - f
      if (p.type === 'ripple') {
        const r = 0.1 + p.size * Math.sqrt(f)
        c.strokeStyle = '#e6ffff'
        c.lineWidth = 0.087
        c.beginPath()
        c.ellipse(p.x, p.y, r, r * sin, 0, 0, Math.PI * 2)
        c.stroke()
      } else if (p.type === 'dust') {
        const r = (0.2 + f) * p.size
        c.globalAlpha *= 0.27
        c.fillStyle = p.color
        c.beginPath()
        c.arc(p.x, p.y + age, r, 0, Math.PI * 2)
        c.fill()
      } else {
        const x = p.x + age * p.vx,
          y = p.y + age * (p.vy - age * 9)
        c.lineWidth = 0.08
        c.strokeStyle = p.color
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + p.size * Math.cos(i + age * 32), y + p.size * Math.sin(i + age * 32))
        c.stroke()
      }
    }
    c.restore()
  }
  function clear() {
    pool.length = 0
    last = -10
  }
  function shake(t) {
    const age = t - last
    return 0.036 * power * Math.sin(age * 79) * Math.max(0, 1 - age * 6)
  }
  return { draw, emit, clear, shake }
}
export function cpuScene(canvas, level) {
  const building = !!level.camera.cutaway
  function structure(c, state, hover, scale) {
    if (building) drawBuilding(c, state, hover, scale)
    else drawTrestle(c, state.world.bodies, state.selected, hover, state.stress, scale)
  }
  const custom = level.environment !== 'pine'
  const view = viewpoint(canvas, framing(level)),
    effects = spray()
  const c = canvas.getContext('2d', { alpha: false }),
    cam = view.camera
  const panorama = custom ? {} : load('panorama.webp'),
    beyond = custom ? {} : load('beyond.webp')
  const layer = document.createElement('canvas')
  const bg = layer.getContext('2d', { alpha: false })
  let backdrop = ''
  // Reuse the terrain during hover, marking and small impact shakes.
  const terrain = custom ? document.createElement('canvas') : null
  let terrainKey = ''
  function plate(image, height, width) {
    if (!image.naturalWidth) return
    const top = -height / 2
    bg.drawImage(image, -55, top, 110, height)
    if (width <= 110) return
    // Extend only the outside banks on ultrawide screens. Keep the
    // bridge foundations in exact registration with the physical plane.
    const extra = (width - 110) * 0.5 + 0.1,
      edge = image.naturalWidth * 0.058
    bg.drawImage(image, 0, 0, edge, image.naturalHeight, -55 - extra, top, extra, height)
    bg.drawImage(
      image,
      image.naturalWidth - edge,
      0,
      edge,
      image.naturalHeight,
      55,
      top,
      extra,
      height,
    )
  }
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches
  let ambient = 0,
    dpr = 1,
    guideRight = 0
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    dpr = Math.min(devicePixelRatio, 2, Math.sqrt(2350000 / (w * h)))
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    backdrop = ''
    layer.width = canvas.width
    layer.height = canvas.height
    if (custom) {
      terrain.width = canvas.width
      terrain.height = canvas.height + 16
      terrainKey = ''
    }
    view.resize()
    if (building) guideRight = w - 8
  }
  resize()
  addEventListener('resize', resize)
  function draw(state, dt, hover, dirty) {
    const { world, selected, stress, time } = state
    if (!quiet) ambient += dt
    const shake = quiet ? 0 : effects.shake(time)
    const scale = dpr * view.update(dt, shake)
    const x = canvas.width / 2 - scale * cam.position.x
    const y = canvas.height / 2 + scale * cos * (cam.position.y - 250 * sin)
    const key = [
      x.toFixed(2),
      y.toFixed(2),
      scale.toFixed(5),
      panorama.naturalWidth,
      beyond.naturalWidth,
      state.mode,
    ].join(',')
    if (key !== backdrop || (dirty && state.mode === 'plan')) {
      backdrop = key
      if (custom) {
        const origin = y - scale * cos * shake
        const position = [scale.toFixed(5), x.toFixed(2), origin.toFixed(2)].join()
        if (terrainKey !== position) {
          terrainKey = position
          const context = terrain.getContext('2d', { alpha: false })
          context.setTransform(scale, 0, 0, -scale * cos, x, origin + 8)
          if (building) places.landscape(context, level)
          else landscape(context, level)
        }
        bg.resetTransform()
        bg.drawImage(terrain, 0, y - origin - 8)
      } else {
        bg.setTransform(scale, 0, 0, scale, x, y - 12 * cos * scale)
        const width = canvas.width / scale,
          height = canvas.height / scale
        if (height > 196 || !panorama.naturalWidth) {
          bg.fillStyle = '#a8dce6'
          bg.fillRect(-width, -height, 2 * width, 2 * height)
        }
        if (
          height / 2 + Math.abs((y - canvas.height / 2) / scale - 12 * cos) > 40 ||
          !panorama.naturalWidth
        )
          plate(beyond, 228, width)
        plate(panorama, 82, width)
      }
      bg.setTransform(scale, 0, 0, -scale * cos, x, y)
      if (
        custom &&
        !building &&
        state.mode === 'plan' &&
        (level.objective?.elevation != null || level.drop)
      ) {
        const elevation =
          level.objective?.elevation ?? level.members.find((b) => b.kind === 'deck')?.y - level.drop
        bg.save()
        bg.setLineDash([0.42, 0.31])
        bg.strokeStyle = '#fff8d8d9'
        bg.lineWidth = 1.7 / scale
        bg.beginPath()
        bg.moveTo(-level.camera.width * 0.39, elevation)
        bg.lineTo(level.camera.width * 0.39, elevation)
        bg.stroke()
        bg.restore()
      }
      if (state.mode === 'plan') structure(bg, state, hover, scale)
    }
    c.resetTransform()
    c.drawImage(layer, 0, 0)
    c.setTransform(scale, 0, 0, -scale * cos, x, y)
    if (building) places.weather(c, level, ambient)
    else if (custom) weather(c, level, ambient)
    else atmosphere(c, ambient)
    if (state.mode === 'sim') structure(c, state, hover, scale)
    if (building) {
      if (state.overlay) guides(c, state, scale, dpr, guideRight)
    } else if (custom) trim(c, world.bodies, stress)
    effects.draw(c, time)
  }
  return { view, draw, effects }
}

function guides(c, state, scale, dpr, guideRight) {
  const level = state.world.level
  c.save()
  // Project into CSS pixels so strokes and type stay legible at every zoom.
  const matrix = c.getTransform()
  const X = (x) => (matrix.e + x * scale) / dpr
  const Y = (y) => (matrix.f + y * matrix.d) / dpr
  const width = c.canvas.width / dpr
  const height = c.canvas.height / dpr
  const small = height < 550 || width < 850
  const amber = '#ffbf35',
    red = '#ff5247'
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.font = 'bold ' + (small ? 10 : 12) + 'px system-ui'
  c.textBaseline = 'middle'
  function guide(x, y, u, v, color, failed = false) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.setLineDash(failed ? [] : [7, 5])
    c.lineWidth = failed ? 5 : 3.5
    c.strokeStyle = '#271a1399'
    c.stroke()
    c.lineWidth -= 1.8
    c.strokeStyle = color
    c.stroke()
  }
  function label(text, x, y, color, alignRight = false) {
    const w = Math.ceil(c.measureText(text).width) + 15
    const h = small ? 18 : 22
    x = Math.max(4, Math.min(width - w - 4, x - (alignRight ? w : 0)))
    c.fillStyle = '#182823ed'
    c.beginPath()
    c.roundRect(x, y, w, h, 4)
    c.fill()
    c.fillStyle = color
    c.fillRect(x + (alignRight ? w - 3 : 0), y + 2, 3, h - 4)
    c.fillStyle = '#fffdf0'
    c.fillText(text, x + (alignRight ? 5 : 9), y + h / 2)
  }
  for (const [i, rule] of level.conditions.entries()) {
    if (rule.elevation != null) {
      const y = Y(rule.elevation)
      const right = Math.min(guideRight, X(level.camera.width * 0.5))
      guide(Math.max(8, X(-level.camera.width * 0.5)), y, right, y, amber)
      const text =
        rule.type === 'height'
          ? 'Max ' + rule.elevation + ' m'
          : rule.percent + '% below ' + rule.elevation + ' m'
      label(text, right, y + 3, amber, true)
    }
    if (rule.type === 'contain') {
      for (const [edge, side] of [
        [rule.left, 'west'],
        [rule.right, 'east'],
      ]) {
        const x = X(edge)
        if (x < 0 || x > width) continue
        const failed = state.checks[i]?.side === side
        const top = Math.max(small ? 65 : 100, Y(level.camera.height))
        if (Y(0) < top) continue
        guide(x, Y(0), x, top, red, failed)
        label(
          failed ? 'Breach' : 'Lot line',
          x + (side === 'west' ? -3 : 3),
          top,
          red,
          side === 'west',
        )
      }
    }
  }
  c.restore()
}
